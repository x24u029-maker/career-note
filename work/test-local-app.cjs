const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
class Element {
  constructor(tag) { this.tag=tag; this.children=[]; this.value=''; this.style={}; this.dataset={}; }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children=[...nodes]; }
  setAttribute(k,v) { this[k]=v; }
  showModal() { this.open=true; }
  close() { this.open=false; }
}
const elements = Object.fromEntries(['status','view','editor','heading','fields','form','formTitle','cancel'].map(k=>[k,new Element(k)]));
const nav = ['home','companies','events','notes','backup'].map(page=>{const n=new Element('button');n.dataset.page=page;return n});
const saved = new Map();
const context = vm.createContext({
  document:{getElementById:k=>elements[k],createElement:t=>new Element(t),querySelectorAll:()=>nav},
  localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},
  console, Date, Math, JSON, Set, Object, Error
});
const html=fs.readFileSync('就活ノート.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(script,context);
function run(code) { return vm.runInContext(code,context); }
function fillAndSubmit(values) {
  for (const label of elements.fields.children) {
    const input=label.children[0];
    if (Object.hasOwn(values,label.textContent)) input.value=values[label.textContent];
  }
  elements.form.onsubmit({preventDefault(){}});
}
run("edit('companies')");
fillAndSubmit({'企業名':'テスト企業','選考段階':'一次面接'});
assert.equal(run('data.companies.length'),1);
run("edit('events')");
fillAndSubmit({'タイトル':'一次面接','日付':'2026-12-25','種類':'面接'});
assert.equal(run('data.events[0].companyId === data.companies[0].id'),true);
run("edit('notes')");
fillAndSubmit({'タイトル':'面接メモ','内容':'質問を記録'});
assert.equal(run('data.notes.length'),1);
assert.equal(JSON.parse(saved.get('shukatsu-note-local-v1')).events.length,1);
run("go('companies')");
assert.equal(elements.heading.textContent,'企業一覧');
run("edit('companies', data.companies[0])");
fillAndSubmit({'企業名':'更新した企業','選考段階':'二次面接'});
assert.equal(run('data.companies[0].name'),'更新した企業');
assert.equal(JSON.parse(saved.get('shukatsu-note-local-v1')).companies[0].stage,'二次面接');
run("edit('events', data.events[0])");
fillAndSubmit({'結果':'実施済み','次の対応':'結果確認','対応期限':'1900-01-01'});
assert.equal(run('data.events[0].result'),'実施済み');
assert.equal(run('data.events.length'),1);
assert.equal(run('pendingActions().length'),1);
assert.equal(run("dueLabel('1900-01-01')"),'期限超過 · 1900-01-01');
run("data.events[0].actionStatus='完了'");
assert.equal(run('pendingActions().length'),0);
run("data.companies[0].stage='結果待ち'");
run("go('home')");
assert.equal(elements.heading.textContent,'ダッシュボード');
console.log('企業・予定・メモの追加、保存、画面切り替えのテスト成功');
