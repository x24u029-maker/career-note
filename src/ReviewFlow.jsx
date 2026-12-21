import React, { useEffect, useState } from 'react';
import { Icon } from './ui.jsx';
import { stages, eventTypes } from './data.js';
import { parseMailDraft, hasProcessedMail, canUpdateStage } from './mailDraft.js';

function Dialog({ title, close, error, children }) {
  useEffect(() => {
    const handler = e => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [close]);
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <section className="editor-modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="閉じる"><Icon name="close"/></button></div>
      {error && <div className="status-message" role="alert">{error}</div>}
      {children}
    </section>
  </div>;
}
function TextField({ label, value, change, type = 'text', required = false, multiline = false, placeholder = '' }) {
  return <label className="form-field"><span>{label}{required && <em>必須</em>}</span>
    {multiline ? <textarea required={required} rows={6} value={value} onChange={e => change(e.target.value)} placeholder={placeholder}/>
      : <input required={required} type={type} value={value} onChange={e => change(e.target.value)} placeholder={placeholder}/>}
  </label>;
}
export function MailImport({ close, create, reviews, events = [], error, analyze }) {
  const [form, setForm] = useState({ subject: '', body: '', url: '' });
  const [problem, setProblem] = useState('');
  const change = key => value => setForm(f => ({ ...f, [key]: value }));
  const [running, setRunning] = useState(false);
  const runAnalysis = async () => {
    if (!form.subject.trim() || !form.body.trim()) { setProblem('件名と本文を入力してください。'); return; }
    if (!window.confirm('件名と本文を Gemini（Supabase経由）に送信して解析します。本文は保存されません。実行しますか？')) return;
    setRunning(true); setProblem('');
    try { const failure = await analyze(form); if (failure) setProblem(failure); }
    catch (err) { setProblem(err.message); }
    finally { setRunning(false); }
  };
  const submit = e => {
    e.preventDefault();
    try {
      const draft = parseMailDraft(form, create.companies);
      if (hasProcessedMail(reviews, events, draft.messageId)) { setProblem('このメールリンクは登録済みです。企業の履歴または確認待ち・処理済みの一覧を確認してください。'); return; }
      create.save(draft);
    } catch (err) { setProblem(err.message); }
  };
  return <Dialog title="メール文面から候補を作成" close={close} error={problem || error}>
    <p className="form-help">文面はこの画面内で処理します。本文全体は保存しません。抽出は簡易ルールによるため、候補を確認してください。</p>
    <form onSubmit={submit}>
      <TextField label="件名" value={form.subject} change={change('subject')} required/>
      <TextField label="本文" value={form.body} change={change('body')} multiline required/>
      <TextField label="Gmailの元メールリンク（任意）" value={form.url} change={change('url')} placeholder="https://mail.google.com/mail/..."/>
      <div className="form-actions"><button type="button" className="secondary-button" onClick={close}>キャンセル</button>{analyze && <button type="button" className="secondary-button" disabled={running} onClick={runAnalysis}>{running ? '解析中…' : 'AIで解析して登録'}</button>}<button className="primary-button" disabled={running}>候補を作成</button></div>
    </form>
  </Dialog>;
}
export function ReviewEditor({ review, data, close, save, approve, dismiss, error }) {
  const [form, setForm] = useState({ ...review });
  const [stage, setStage] = useState('');
  const change = key => value => setForm(f => ({ ...f, [key]: value }));
  const allowed = canUpdateStage(form.date, data.events.filter(e => e.companyId === form.companyId));
  const submit = e => {
    e.preventDefault();
    if (!form.companyId || !form.title.trim() || !form.date) return;
    approve({ ...form, title: form.title.trim() }, allowed ? stage : '');
  };
  return <Dialog title="メール候補を確認" close={close} error={error}>
    {review.reasons?.length > 0 && <ul className="form-help" aria-label="確認が必要な点">{review.reasons.map(r => <li key={r}>{r}</li>)}</ul>}
    <form onSubmit={submit}>
      <label className="form-field"><span>企業</span><select required value={form.companyId || ''} onChange={e => change('companyId')(e.target.value)}>
        <option value="">企業を選択</option>{data.companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      {!data.companies.length && <p className="form-help">企業一覧から先に企業を登録してください。</p>}
      <TextField label="イベント名" value={form.title || ''} change={change('title')} required/>
      <label className="form-field"><span>種類</span><select value={form.type} onChange={e => change('type')(e.target.value)}>{eventTypes.map(t => <option key={t}>{t}</option>)}</select></label>
      <div className="form-columns"><TextField label="日付" type="date" value={form.date || ''} change={change('date')} required/><TextField label="時刻" type="time" value={form.time || ''} change={change('time')}/></div>
      <TextField label="結果" value={form.result || ''} change={change('result')}/>
      <TextField label="次の対応" value={form.action || ''} change={change('action')}/>
      <TextField label="対応期限" type="date" value={form.actionDue || ''} change={change('actionDue')}/>
      <label className="form-field"><span>現在の選考段階を更新する場合</span><select value={allowed ? stage : ''} disabled={!allowed} onChange={e => setStage(e.target.value)}>
        <option value="">更新しない</option>{stages.map(s => <option key={s}>{s}</option>)}
      </select></label>
      {!allowed && <p className="form-help">過去のイベントや、より新しい履歴がある場合は段階を更新できません。</p>}
      <div className="form-actions"><button type="button" className="secondary-button" onClick={() => dismiss(review.id)}>見送り</button>
        <button type="button" className="secondary-button" onClick={() => save(form)}>候補を保存</button><button className="primary-button" type="submit">承認して登録</button></div>
    </form>
  </Dialog>;
}
