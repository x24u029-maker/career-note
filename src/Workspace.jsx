import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Logo, CompanyBadge, Tag, SectionTitle } from './ui.jsx';
import { isExcluded, filterCompanies, stages, eventTypes, colors, isClosed, localDate, displayDate, relativeDay, loadWorkspace, saveWorkspace, upcomingEvents, actionStatuses } from './data.js';
import { MailImport, ReviewEditor } from './ReviewFlow.jsx';
import { analyzeMail } from './analyzeMail.js';
import { applyAnalysisResult } from './applyAnalysis.js';
import { gmailReference } from './mailDraft.js';
import { canUpdateStage } from './mailDraft.js';
import { cloudConfigured, getMailGenerator, getCloudRepository, saveCloudChanges, getUserEmail, signIn, signOut } from './cloudStore.js';
import LoginForm from './LoginForm.jsx';
import FollowUps, { dueLabel } from './FollowUps.jsx';

const navigation = [
  ['dashboard', 'grid', 'ダッシュボード'], ['companies', 'building', '企業一覧'],
  ['calendar', 'calendar', '予定・イベント'], ['reviews', 'inbox', '確認待ち'], ['settings', 'settings', '設定'],
];
const descriptions = {
  dashboard: '選考状況とこれからの予定をまとめて確認できます。',
  companies: '企業の登録、選考段階の更新、メモの管理ができます。',
  calendar: '予定と過去のイベントを記録できます。',
  reviews: 'AI解析で確認が必要になった内容を表示する画面です。',
  settings: '保存先と連携状況を確認できます。',
};
const palette = ['#4f8066', '#79a38a', '#d8ad66', '#8e9fc2', '#b9c4b1', '#bb8e75', '#a998c2', '#839ca5'];
const id = () => crypto.randomUUID();
const eventLabel = (e) => displayDate(e.date) + (e.time ? ' ' + e.time : '');

function readMode() {
  try {
    const saved = localStorage.getItem('career-note-mode');
    return saved === 'cloud' && cloudConfigured ? 'cloud' : saved === 'personal' ? 'personal' : 'demo';
  }
  catch { return 'demo'; }
}
function readData(mode) {
  try { return { data: loadWorkspace(localStorage, mode === 'cloud' ? 'cloud-extra' : mode), error: '' }; }
  catch { return { data: { companies: [], events: [] }, error: '保存データを読み込めません。既存データ保護のため、この画面では保存を停止しています。' }; }
}
function badgeInfo(company, index = 0) {
  return { ...company, short: company.short || company.name.replace(/株式会社|有限会社/g, '').trim().slice(0, 1) || '企', color: company.color || colors[index % colors.length] };
}
function Primary({ children, onClick, type = 'button' }) {
  return <button className="primary-button" type={type} onClick={onClick}>{children}</button>;
}
function Empty({ children }) { return <div className="empty-state">{children}</div>; }
function EventRow({ event, company, onClick }) {
  const parts = event.date.split('-');
  return <button className="event-row" onClick={onClick}>
    <span className="date-block"><small>{Number(parts[1])}月</small><strong>{Number(parts[2])}</strong></span>
    <span className="event-info"><strong>{company?.name || '企業未設定'}</strong><span>{event.title} · {eventLabel(event)}</span><span className="relative-day">{relativeDay(event.date)}</span></span>
    <Icon name="chevron" size={17}/>
  </button>;
}
function Dashboard({ data, mode, navigate, openCompany, openEvent, switchMode, completeAction, busy }) {
  const active = data.companies.filter(c => !isClosed(c.stage) && !isExcluded(c));
  const upcoming = upcomingEvents(data.events).filter(e => active.some(c => c.id === e.companyId));
  const waiting = active.filter(c => c.stage === '結果待ち').length;
  const pending = (data.reviews || []).filter(r => r.status === 'pending' && !data.companies.some(c => c.id === r.companyId && isExcluded(c)));
  const groups = stages.map((stage, i) => ({ stage, count: active.filter(c => c.stage === stage).length, color: palette[i % palette.length] })).filter(g => g.count);
  let cursor = 0;
  const gradient = groups.map(g => {
    const start = cursor;
    cursor += g.count / active.length * 100;
    return `${g.color} ${start}% ${cursor}%`;
  }).join(', ');
  const stats = [
    ['選考中の企業', active.length, '社', 'building', 'mint', 'companies'],
    ['今後の予定', upcoming.length, '件', 'calendar', 'blue', 'calendar'],
    ['結果待ち', waiting, '社', 'clock', 'gold', 'companies'],
    ['確認待ち', pending.length, '件', 'inbox', 'peach', 'reviews'],
  ];
  const companyFor = (e) => data.companies.find(c => c.id === e.companyId);
  return <>
    {mode === 'demo' && <div className="mode-banner"><span>サンプルワークスペースを表示中です。</span><button onClick={() => switchMode('personal')}>自分のデータで始める <Icon name="arrow" size={15}/></button></div>}
    <div className="stats-grid">{stats.map(([label, value, unit, icon, color, target]) =>
      <button className="stat-card" key={label} onClick={() => navigate(target, label === '結果待ち' ? '結果待ち' : '')}>
        <span className={`stat-icon ${color}`}><Icon name={icon} size={23}/></span>
        <span className="stat-label">{label}</span><span className="stat-value">{value}<small>{unit}</small></span>
      </button>)}</div>
    <FollowUps companies={filterCompanies(data.companies)} events={data.events.filter(e => !data.companies.some(c => c.id === e.companyId && isExcluded(c)))} busy={busy} onComplete={completeAction} onOpenEvent={openEvent} onOpenCompany={openCompany}/>
    <div className="dashboard-grid">
      <section className="panel upcoming"><SectionTitle icon="calendar" title="直近の予定" action="予定をすべて見る" onAction={() => navigate('calendar')}/>
        {upcoming.length ? <div className="event-list">{upcoming.slice(0, 3).map(e => <EventRow key={e.id} event={e} company={companyFor(e)} onClick={() => openEvent(e)}/>)}</div> : <Empty>今後の予定はありません。</Empty>}
      </section>
      <section className="panel distribution"><SectionTitle icon="grid" title="選考段階の内訳"/>
        {active.length ? <><div className="donut-area"><div className="donut" style={{ background: `conic-gradient(${gradient})` }}><div><strong>{active.length}</strong><small>企業</small></div></div></div>
          <div className="legend">{groups.map(g => <button key={g.stage} onClick={() => navigate('companies', g.stage)}><span className="dot" style={{ background: g.color }}/><span>{g.stage}</span><strong>{g.count} 社</strong></button>)}</div></> : <Empty>企業を登録すると内訳が表示されます。</Empty>}
      </section>
      <section className="panel attention"><SectionTitle icon="inbox" title="メールの確認事項" action="確認待ちを見る" onAction={() => navigate('reviews')}/>
        {pending.slice(0, 3).map(r => <button className="notice action-notice" key={r.id} onClick={() => navigate('reviews')}><span className="notice-icon"><Icon name="mail"/></span><span><strong>{r.title}</strong><small>{companyFor(r)?.name || '企業未選択'} · 確認待ち</small></span><Icon name="chevron" size={17}/></button>)}
        {!pending.length && <Empty>確認待ちのメールはありません。</Empty>}
      </section>
    </div>
  </>;
}

function Editor({ editor, data, close, save, createCompany, error }) {
  const isCompany = editor.kind === 'company';
  const isNote = editor.kind === 'note';
  const original = editor.item;
  const [form, setForm] = useState(() => original ? (editor.kind === 'event' ? { actionDue: '', actionStatus: '未対応', ...original } : { ...original }) : isCompany
    ? { name: '', industry: '', stage: '応募前', website: '', memo: '' }
    : isNote ? { companyId: editor.companyId, title: '', date: localDate(), body: '' }
    : { companyId: editor.companyId || data.companies[0]?.id || '', type: '面接', title: '', date: localDate(), time: '', result: '', action: '', actionDue: '', actionStatus: '未対応', memo: '', source: '手動入力' });
  const change = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  useEffect(() => {
    const handle = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [close]);
  const field = (label, key, opts = {}) => <label className="form-field"><span>{label}{opts.required && <em>必須</em>}</span>
    {opts.multiline ? <textarea required={opts.required} value={form[key] || ''} onChange={e => change(key, e.target.value)} rows={3}/>
      : <input autoFocus={opts.focus} required={opts.required} type={opts.type || 'text'} value={form[key] || ''} placeholder={opts.placeholder || ''} onChange={e => change(key, e.target.value)}/>}
  </label>;
  const select = (label, key, options) => <label className="form-field"><span>{label}</span><select value={form[key] || ''} onChange={e => change(key, e.target.value)}>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
  const submit = (e) => {
    e.preventDefault();
    const clean = Object.fromEntries(Object.entries(form).map(([k,v]) => [k, typeof v === 'string' ? v.trim() : v]));
    if (isCompany && !clean.name) return;
    if (isNote && (!clean.title || !clean.date || !clean.body)) return;
    if (!isCompany && !isNote && (!clean.title || !clean.companyId || !clean.date)) return;
    save(clean);
  };
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
      <div className="modal-header"><h2 id="editor-title">{isCompany ? '企業' : isNote ? 'メモ' : 'イベント'}を{original ? '編集' : '登録'}</h2><button className="icon-button" aria-label="閉じる" onClick={close}><Icon name="close"/></button></div>
      {error && <div className="status-message" role="alert">{error}</div>}
      {!isCompany && !isNote && !data.companies.length ? <><Empty>先に企業を登録してください。</Empty><Primary onClick={createCompany}>企業を登録</Primary></>
      : <form onSubmit={submit}>
        {isCompany ? <>
          {field('企業名', 'name', { required: true, focus: true, placeholder: '例：株式会社アトラス' })}
          {field('業界・事業', 'industry', { placeholder: '例：IT・ソフトウェア' })}
          {select('現在の選考段階', 'stage', stages.map(s => [s,s]))}
          {field('Webサイト', 'website', { type: 'url', placeholder: 'https://example.com' })}
          {field('採用サイト・マイページのURL', 'recruitingUrl', { type: 'url', placeholder: 'https://example.com/recruit' })}
          {field('企業研究メモ', 'memo', { multiline: true })}
        </> : isNote ? <>
          {field('メモのタイトル', 'title', { required: true, focus: true, placeholder: '例：面接で聞いたこと' })}
          {field('日付', 'date', { type: 'date', required: true })}
          {field('メモの内容', 'body', { multiline: true, required: true })}
        </> : <>
          {select('企業', 'companyId', data.companies.map(c => [c.id,c.name]))}
          {select('種類', 'type', eventTypes.map(s => [s,s]))}
          {field('イベント名', 'title', { required: true, focus: true, placeholder: '例：一次面接' })}
          <div className="form-columns">{field('日付', 'date', { type: 'date', required: true })}{field('時刻', 'time', { type: 'time' })}</div>
          {field('結果', 'result', { placeholder: '例：通過、結果待ち' })}
          {field('次の対応', 'action', { placeholder: '例：提出書類を準備する' })}
          <div className="form-columns">{field('対応期限', 'actionDue', { type: 'date' })}{select('対応状況', 'actionStatus', actionStatuses.map(s => [s,s]))}</div>
          {field('メモ', 'memo', { multiline: true })}
        </>}
        <div className="form-actions"><button type="button" className="secondary-button" onClick={close}>キャンセル</button><Primary type="submit">保存する</Primary></div>
      </form>}
    </section>
  </div>;
}

export default function Workspace() {
  const [mode, setMode] = useState(readMode);
  const [initial] = useState(() => readData(mode));
  const [data, setData] = useState(initial.data);
  const [loadError, setLoadError] = useState(initial.error);
  const [page, setPage] = useState('dashboard');
  const [selectedId, setSelectedId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('');
  const [companyScope, setCompanyScope] = useState('regular');
  const [menu, setMenu] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const operation = useRef(false);
  const initialMode = useRef(mode);
  const selected = data.companies.find(c => c.id === selectedId);
  const byId = (key) => data.companies.find(c => c.id === key);
  const future = useMemo(() => upcomingEvents(data.events).filter(e => !data.companies.some(c => c.id === e.companyId && isExcluded(c))), [data.events, data.companies]);
  const navigate = (p, stage = '') => { setPage(p); setSelectedId(null); setMenu(false); setQuery(''); setStageFilter(stage); setMessage(''); window.scrollTo(0,0); };
  const switchMode = (next) => {
    if (operation.current) return;
    const result = readData(next);
    try { localStorage.setItem('career-note-mode', next); } catch { setMessage('保存領域を利用できません。'); return; }
    setMode(next); setData(result.data); setLoadError(result.error); setEditor(null); navigate('dashboard');
  };
  const switchToLocal = () => {
    const result = readData('personal');
    try { localStorage.setItem('career-note-mode', 'personal'); } catch { /* 表示の切り替えは続ける */ }
    setMode('personal'); setData(result.data); setLoadError(result.error); setEditor(null); setSelectedId(null);
  };
  const login = async (email, password) => {
    if (operation.current) return;
    setBusy(true); setMessage('');
    try { await signIn(email, password); }
    catch { setMessage('ログインできませんでした。メールアドレスとパスワードを確認してください。'); setBusy(false); return; }
    setBusy(false);
    await switchCloud();
  };
  const logout = async () => {
    if (operation.current) return;
    try { await signOut(); } catch { setMessage('ログアウトできませんでした。'); return; }
    setUserEmail(''); switchToLocal(); setMessage('ログアウトしました。');
  };
  const switchCloud = async () => {
    if (operation.current) return;
    operation.current = true; setBusy(true); setMessage('');
    try {
      const email = await getUserEmail();
      setUserEmail(email);
      if (!email) {
        if (mode === 'cloud') { setLoadError(''); switchToLocal(); }
        setPage('settings'); setMessage('クラウドを使うにはログインしてください。');
        return;
      }
      const extra = readData('cloud');
      if (extra.error) throw new Error(extra.error);
      const remote = await getCloudRepository().load();
      localStorage.setItem('career-note-mode', 'cloud');
      setData({ ...extra.data, ...remote }); setMode('cloud'); setLoadError('');
      navigate('dashboard'); setMessage('Supabaseから読み込みました。');
    } catch (cause) {
      const denied = /permission denied|401|403/i.test(cause?.message || '');
      const error = denied
        ? 'Supabaseへのアクセスが拒否されました。ローカルの記録は変更していません。'
        : 'Supabaseから読み込めませんでした。ローカルの記録は変更していません。';
      setMessage(error);
      if (mode === 'cloud') setLoadError(error);
    } finally { operation.current = false; setBusy(false); }
  };
  useEffect(() => {
    if (initialMode.current === 'cloud') void switchCloud();
    else if (cloudConfigured) getUserEmail().then(setUserEmail).catch(() => {});
  }, []);
  const openCompany = (c) => { setSelectedId(c.id); setMessage(''); window.scrollTo(0,0); };
  const openEvent = (item) => setEditor({ kind: 'event', item });
  const newCompany = () => setEditor({ kind: 'company' });
  const newEvent = (companyId) => setEditor({ kind: 'event', companyId });
  const commit = async (next, success) => {
    if (loadError || operation.current) { if (loadError) setMessage(loadError); return false; }
    operation.current = true; setBusy(true);
    try {
      if (mode === 'cloud') {
        await saveCloudChanges(getCloudRepository(), data, next);
        saveWorkspace(localStorage, 'cloud-extra', { companies: [], events: [], notes: next.notes || [], reviews: next.reviews || [] });
      } else saveWorkspace(localStorage, mode, next);
      setData(next); setEditor(null); setMessage(success); return true;
    } catch {
      setMessage(mode === 'cloud'
        ? '保存できませんでした。Supabaseの記録を再読み込みして確認してください。'
        : '保存できませんでした。ブラウザーの保存領域を確認してください。');
      return false;
    } finally { operation.current = false; setBusy(false); }
  };
  const copyPersonalToCloud = async () => {
    if (mode !== 'cloud' || operation.current) return;
    if (!window.confirm('個人ワークスペースの企業とイベントを Supabase にコピーします。既存の同じIDの記録は上書きしません。続けますか？')) return;
    try {
      const personal = loadWorkspace(localStorage, 'personal');
      const companyIds = new Set(data.companies.map(c => c.id));
      const eventIds = new Set(data.events.map(e => e.id));
      const companies = [...data.companies, ...personal.companies.filter(c => !companyIds.has(c.id))];
      const validCompanyIds = new Set(companies.map(c => c.id));
      const events = [...data.events, ...personal.events.filter(e => !eventIds.has(e.id) && validCompanyIds.has(e.companyId))];
      await commit({ ...data, companies, events }, '企業とイベントをSupabaseにコピーしました。');
    } catch { setMessage('個人データを読み込めませんでした。'); }
  };
  const reviews = data.reviews || [];
  const pendingReviews = reviews.filter(r => r.status === 'pending');
  const addReview = draft => commit({ ...data, reviews: [...reviews, { ...draft, id: id() }] }, '確認待ちに追加しました。');
  // Runs only after the user confirms in the import dialog; the mail text is sent to Gemini via Supabase.
  const analyzeAndAdd = async form => {
    if (mode !== 'cloud' || !userEmail) throw new Error('AI解析にはクラウドワークスペースへのログインが必要です。');
    const ref = gmailReference(form.url);
    const result = await analyzeMail({ subject: form.subject, body: form.body, companies: data.companies, events: data.events, reviews, messageId: ref.messageId, mailUrl: ref.url }, getMailGenerator());
    const draft = { subject: form.subject, title: form.subject.trim().slice(0, 120), type: 'その他', date: '', time: '', result: '', action: '', actionDue: '', memo: '', source: 'Gmail', messageId: ref.messageId, mailUrl: ref.url, companyId: '' };
    const outcome = applyAnalysisResult(result, { data, draft, makeId: id });
    if (!outcome.changed) { setMessage(outcome.message); return outcome.message; }
    return (await commit(outcome.data, outcome.message)) ? '' : '保存できませんでした。';
  };
  const updateReview = (record, status = 'pending') => {
    const next = reviews.map(r => r.id === record.id ? { ...r, ...record, status } : r);
    return commit({ ...data, reviews: next }, status === 'dismissed' ? '見送りとして記録しました。' : '候補を保存しました。');
  };
  const approveReview = (record, stage) => {
    const company = data.companies.find(c => c.id === record.companyId);
    if (!company || !record.date || !record.title || !pendingReviews.some(r => r.id === record.id)) return;
    const allowed = canUpdateStage(record.date, data.events.filter(e => e.companyId === company.id));
    const event = { id: id(), companyId: company.id, type: record.type, title: record.title, date: record.date,
      time: record.time || '', result: record.result || '', action: record.action || '', actionDue: record.actionDue || '', actionStatus: '未対応', memo: record.memo || '',
      source: 'メール手動取り込み', mailUrl: record.mailUrl || '', messageId: record.messageId || '' };
    const next = { ...data,
      companies: stage && allowed ? data.companies.map(c => c.id === company.id ? { ...c, stage } : c) : data.companies,
      events: [...data.events, event],
      reviews: reviews.map(r => r.id === record.id ? { ...record, status: 'approved' } : r),
    };
    commit(next, 'イベントを登録しました。');
  };
  const dismissReview = reviewId => {
    const review = reviews.find(r => r.id === reviewId);
    if (review) updateReview(review, 'dismissed');
  };
  const completeAction = (event) => {
    const events = data.events.map(e => e.id === event.id ? { ...e, actionStatus: '完了' } : e);
    commit({ ...data, events }, '対応を完了にしました。戻すときはイベントの対応状況を変更してください。');
  };
  const save = (form) => {
    if (loadError) { setMessage(loadError); return; }
    const key = editor.kind === 'company' ? 'companies' : editor.kind === 'note' ? 'notes' : 'events';
    const record = { ...form, id: editor.item?.id || id() };
    if (key === 'companies' && !record.color) record.color = colors[data.companies.length % colors.length];
    if (key === 'events') record.source = editor.item?.source || '手動入力';
    const list = editor.item ? (data[key] || []).map(v => v.id === record.id ? record : v) : [...(data[key] || []), record];
    const next = { ...data, [key]: list };
    commit(next, '保存しました。');
  };
  const title = selected ? '企業詳細' : navigation.find(n => n[0] === page)[2];
  const close = () => setEditor(null);
  const companyEvents = selected ? data.events.filter(e => e.companyId === selected.id).sort((a,b) => (b.date + b.time).localeCompare(a.date + a.time)) : [];
  const companyNotes = selected ? (data.notes || []).filter(n => n.companyId === selected.id).sort((a,b) => b.date.localeCompare(a.date)) : [];
  const visibleCompanies = filterCompanies(data.companies, companyScope).filter(c => c.name.includes(query) && (!stageFilter || c.stage === stageFilter));
  return <div className="app-shell">
    <aside className={`sidebar ${menu ? 'is-open' : ''}`}><Logo/><div className="nav-label">メニュー</div>
      <nav>{navigation.map(([key, icon, label]) => <button key={key} className={page === key ? 'active' : ''} onClick={() => navigate(key)}><Icon name={icon}/><span>{label}</span>{key === 'reviews' && pendingReviews.length > 0 && <b className="nav-count">{pendingReviews.length}</b>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="workspace-icon"><Icon name="brief"/></div><div><strong>{mode === 'demo' ? 'サンプル' : mode === 'cloud' ? 'クラウド' : '個人'}ワークスペース</strong><small>{mode === 'cloud' ? '企業・イベントはSupabase' : 'このブラウザーに保存'}</small></div></div>
    </aside>
    {menu && <button className="scrim" aria-label="メニューを閉じる" onClick={() => setMenu(false)}/>}
    <main><div className="topbar"><button className="menu-button" aria-label="メニューを開く" onClick={() => setMenu(true)}><Icon name="menu"/></button><span className="breadcrumb">就活ノート <Icon name="chevron" size={14}/> <b>{title}</b></span><span className="preview-pill"><i/> {busy ? '処理中' : mode === 'cloud' ? 'Supabase' : 'ローカル保存'}</span></div>
      <div className="content"><header className="page-header"><div><div className="eyebrow">{page === 'dashboard' && !selected ? 'CAREER DASHBOARD' : 'CAREER NOTE'}</div><h1>{title}</h1><p>{selected ? selected.industry || '企業情報' : descriptions[page]}</p></div>
        {page === 'dashboard' && !selected && <div className="today"><Icon name="calendar" size={17}/>{displayDate(localDate(), { year: 'numeric' })}</div>}
        {page === 'companies' && !selected && <Primary onClick={newCompany}><Icon name="plus" size={17}/>企業を登録</Primary>}
        {page === 'calendar' && !selected && <Primary onClick={() => newEvent()}><Icon name="plus" size={17}/>イベントを登録</Primary>}
        {page === 'reviews' && !selected && <Primary onClick={() => setEditor({ kind: 'import' })}><Icon name="plus" size={17}/>メール文面を取り込む</Primary>}
      </header>
      {(message || loadError) && <div className="status-message" role="status">{loadError || message}</div>}
      {selected ? <section className="panel detail">
        <button className="text-link" onClick={() => { setSelectedId(null); setPage('companies'); }}>← 企業一覧へ</button>
        <div className="detail-head"><CompanyBadge company={badgeInfo(selected)}/><h2>{selected.name}</h2><Tag>{selected.stage}</Tag>{isExcluded(selected) && <Tag>選考外</Tag>}</div>
        <div className="button-group"><button className="secondary-button" disabled={busy} onClick={() => void commit({ ...data, companies: data.companies.map(c => c.id === selected.id ? { ...c, isExcluded: !isExcluded(c) } : c) }, isExcluded(selected) ? '選考外を解除しました。' : '選考外にしました。履歴は保持されます。')}>{isExcluded(selected) ? '選考外を解除' : '選考外にする'}</button><button className="secondary-button" onClick={() => setEditor({ kind: 'company', item: selected })}>企業情報を編集</button><Primary onClick={() => newEvent(selected.id)}><Icon name="plus" size={16}/>イベントを登録</Primary></div>
        <h3>企業研究メモ</h3><p className="preserve-lines">{selected.memo || 'メモはありません。'}</p>
        {selected.website && <><h3>Webサイト</h3><p>{selected.website}</p></>}
        {selected.recruitingUrl && <><h3>採用サイト・マイページ</h3><p><a className="mail-link" href={selected.recruitingUrl} target="_blank" rel="noreferrer">採用サイトを開く ↗</a></p></>}
        <div className="subsection-heading"><h3>記録メモ</h3><button className="secondary-button" onClick={() => setEditor({ kind: 'note', companyId: selected.id })}><Icon name="plus" size={15}/>メモを追加</button></div>
        {companyNotes.length ? companyNotes.map(n => <button className="history-row" key={n.id} onClick={() => setEditor({ kind: 'note', item: n, companyId: selected.id })}><span><strong>{n.title}</strong><small>{displayDate(n.date, { year: 'numeric' })}</small><small className="preserve-lines">{n.body}</small></span><Icon name="chevron" size={17}/></button>) : <Empty>面接の内容や企業研究の記録を追加できます。</Empty>}
        <h3>選考履歴・予定</h3>
        {companyEvents.length ? companyEvents.map(e => <React.Fragment key={e.id}><button className="history-row" onClick={() => openEvent(e)}><span><strong>{e.title}</strong><small>{eventLabel(e)} · {e.type} · {e.source}</small>{e.result && <small>結果 · {e.result}</small>}{(e.action || e.actionDue) && <small>次の対応 · {e.action || '未入力'}（{e.actionStatus === '完了' ? '完了' : dueLabel(e.actionDue)}）</small>}{e.memo && <small className="preserve-lines">メモ · {e.memo}</small>}</span><Icon name="chevron" size={17}/></button>{e.mailUrl && <a className="mail-link" href={e.mailUrl} target="_blank" rel="noreferrer">元メールを開く</a>}</React.Fragment>) : <Empty>イベントはまだありません。</Empty>}
      </section> : page === 'dashboard' ? <Dashboard data={data} mode={mode} navigate={navigate} openCompany={openCompany} openEvent={openEvent} switchMode={switchMode} completeAction={completeAction} busy={busy}/>
      : page === 'companies' ? <section className="panel list-panel"><div className="list-filters"><div className="search-box"><Icon name="search" size={18}/><input placeholder="企業名で検索" value={query} onChange={e => setQuery(e.target.value)}/></div>
        <select aria-label="選考外の表示" value={companyScope} onChange={e => setCompanyScope(e.target.value)}><option value="regular">通常の企業</option><option value="excluded">選考外の企業</option><option value="all">すべての企業</option></select>
        <select aria-label="選考段階で絞り込み" value={stageFilter} onChange={e => setStageFilter(e.target.value)}><option value="">すべての段階</option>{stages.map(s => <option key={s}>{s}</option>)}</select></div>
        {visibleCompanies.map((c,i) => <button className="company-row" key={c.id} onClick={() => openCompany(c)}><CompanyBadge company={badgeInfo(c,i)}/><span><strong>{c.name}</strong><small>{c.industry || '業界未入力'}</small></span><Tag>{isExcluded(c) ? '選考外' : c.stage}</Tag><Icon name="chevron" size={17}/></button>)}
        {!visibleCompanies.length && <Empty>{query || stageFilter ? '該当する企業はありません。' : '企業を登録して始めましょう。'}</Empty>}
      </section> : page === 'calendar' ? <section className="panel"><SectionTitle icon="calendar" title="今後の予定"/>
        {future.length ? future.map(e => <EventRow key={e.id} event={e} company={byId(e.companyId)} onClick={() => openEvent(e)}/>) : <Empty>今後の予定はありません。</Empty>}
        <h3 className="subheading">過去のイベント</h3>
        {data.events.filter(e => e.date < localDate()).sort((a,b) => b.date.localeCompare(a.date)).map(e => <EventRow key={e.id} event={e} company={byId(e.companyId)} onClick={() => openEvent(e)}/>)}
        {!data.events.some(e => e.date < localDate()) && <Empty>過去のイベントはありません。</Empty>}
      </section> : page === 'reviews' ? <section className="panel"><SectionTitle icon="inbox" title="確認待ちメール"/>
        {pendingReviews.length ? pendingReviews.map(r => <button className="history-row" key={r.id} onClick={() => setEditor({ kind: 'review', item: r })}><span><strong>{r.title}</strong><small>{byId(r.companyId)?.name || '企業未選択'} · {r.date ? displayDate(r.date) : '日付未確定'}</small></span><Icon name="chevron" size={17}/></button>) : <Empty>確認待ちはありません。</Empty>}
        <h3 className="subheading">処理済み</h3>
        {reviews.filter(r => r.status !== 'pending').map(r => <div className="setting-row" key={r.id}><span><strong>{r.title}</strong><small>{r.status === 'approved' ? '登録済み' : '見送り'}</small></span>{r.status === 'dismissed' && <button className="secondary-button" onClick={() => updateReview(r)}>確認待ちに戻す</button>}</div>)}
        {!reviews.some(r => r.status !== 'pending') && <Empty>処理済みの項目はありません。</Empty>}
      </section> : <section className="panel"><SectionTitle icon="settings" title="保存・連携状況"/>
        <div className="setting-row"><Icon name="brief"/><span><strong>ワークスペース</strong><small>{mode === 'demo' ? 'サンプル' : mode === 'cloud' ? 'クラウド' : '個人'}データを表示中</small></span>
          <button className="secondary-button" disabled={busy} onClick={() => switchMode('personal')}>個人データへ</button>
          <button className="secondary-button" disabled={busy} onClick={() => switchMode('demo')}>サンプルへ</button></div>
        <div className="setting-row"><Icon name="building"/><span><strong>Supabase</strong><small>{mode === 'cloud' ? '企業・イベントをSupabaseから読み込み中' : cloudConfigured ? '接続設定あり' : '接続設定がありません'}</small></span>
          <button className="secondary-button" disabled={busy || !cloudConfigured} onClick={() => void switchCloud()}>{mode === 'cloud' ? '再読み込み' : 'Supabaseから読み込む'}</button></div>
        {mode === 'cloud' && <div className="setting-row"><Icon name="file"/><span><strong>個人データのコピー</strong><small>企業・イベントのみ。メモと確認待ちはこのブラウザーに保存します。</small></span>
          <button className="secondary-button" disabled={busy} onClick={() => void copyPersonalToCloud()}>コピーする</button></div>}
        {cloudConfigured && <div className="setting-row"><Icon name="brief"/><span><strong>アカウント</strong><small>{userEmail ? `${userEmail} でログイン中` : 'クラウド保存にはログインが必要です。'}</small></span>
          {userEmail && <button className="secondary-button" disabled={busy} onClick={() => void logout()}>ログアウト</button>}</div>}
        {cloudConfigured && !userEmail && <LoginForm busy={busy} onLogin={login}/>}
        {[['Gmail','第4段階で連携予定'],['AI解析','第5段階で導入予定']].map(([name, desc]) => <div className="setting-row" key={name}><Icon name={name === 'Gmail' ? 'mail' : 'spark'}/><span><strong>{name}</strong><small>{desc}</small></span><Tag>未連携</Tag></div>)}
      </section>}
      <footer>{mode === 'demo' ? 'サンプルデータは個人データと分けて保存されます。' : mode === 'cloud' ? '企業・イベントはSupabaseに保存します。記録メモと確認待ちはこのブラウザーに保存します。' : 'データはこのブラウザーに保存されます。別の端末とは同期されません。'}</footer>
      </div>
    </main>
    {editor?.kind === 'import' ? <MailImport close={close} analyze={mode === 'cloud' && userEmail ? analyzeAndAdd : null} create={{ companies: data.companies, save: addReview }} reviews={reviews} events={data.events} error={loadError || (message.startsWith('保存できません') ? message : '')}/>
      : editor?.kind === 'review' ? <ReviewEditor key={editor.item.id} review={editor.item} data={data} close={close} save={updateReview} approve={approveReview} dismiss={dismissReview} error={loadError || (message.startsWith('保存できません') ? message : '')}/>
      : editor && <Editor key={editor.kind + (editor.item?.id || 'new')} editor={editor} data={data} close={close} save={save} createCompany={newCompany} error={loadError || (message.startsWith('保存できません') ? message : '')}/>}
  </div>;
}
