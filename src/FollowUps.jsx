import React from 'react';
import { SectionTitle, Tag } from './ui.jsx';
import { pendingActions, waitingCompanies, dueState, displayDate, localDate } from './data.js';

export function dueLabel(due, today = localDate()) {
  const state = dueState(due, today);
  if (state === 'none') return '期限未設定';
  if (state === 'today') return '今日が期限';
  const date = displayDate(due, { year: 'numeric' });
  return state === 'overdue' ? `期限超過 ${date}` : `期限 ${date}`;
}

export default function FollowUps({ companies, events, today = localDate(), busy, onComplete, onOpenEvent, onOpenCompany }) {
  const actions = pendingActions(events);
  const waiting = waitingCompanies(companies);
  return <div className="follow-grid">
    <section className="panel"><SectionTitle icon="file" title="未対応の事項"/>
      {actions.map(e => <div className="follow-row" key={e.id}>
        <button className="follow-main" onClick={() => onOpenEvent(e)}>
          <strong>{e.action || '次の対応は未入力'}</strong>
          <small>{companies.find(c => c.id === e.companyId)?.name || '企業未設定'}（{e.title}）</small>
          <small className={`due due-${dueState(e.actionDue, today)}`}>{dueLabel(e.actionDue, today)}</small>
        </button>
        <button className="secondary-button" disabled={busy} aria-label={`${e.action || e.title}を対応完了にする`} onClick={() => onComplete(e)}>対応完了</button>
      </div>)}
      {!actions.length && <div className="empty-state">未対応の事項はありません。</div>}
    </section>
    <section className="panel"><SectionTitle icon="clock" title="結果待ちの企業"/>
      {waiting.map(c => <button className="history-row" key={c.id} onClick={() => onOpenCompany(c)}><strong>{c.name}</strong><Tag>{c.stage}</Tag></button>)}
      {!waiting.length && <div className="empty-state">結果待ちの企業はありません。</div>}
    </section>
  </div>;
}
