import { canUpdateStage } from './mailDraft.js';

// Turns an analyzeMail result into the next workspace data. Pure: it never
// writes anything. Returns { data, message, changed }.
export function applyAnalysisResult(result, { data, draft, makeId, today }) {
  const reviews = data.reviews || [];
  if (!result || result.status === 'duplicate') {
    return { data, changed: false, message: 'このメールは登録済みです。再登録しませんでした。' };
  }
  if (result.status === 'confirmed') {
    const c = result.candidate;
    const company = data.companies.find(x => x.id === c.companyId);
    // Defensive: a candidate for an unknown company or without a date is not registered.
    if (!company || !c.date || !c.title) return pending(result, { data, draft, makeId, reviews });
    const event = {
      id: makeId(), companyId: company.id, type: c.type, title: c.title, date: c.date, time: c.time || '',
      result: c.result || '', action: c.action || '', actionDue: c.actionDue || '', actionStatus: '未対応',
      memo: '', source: 'AI', mailUrl: c.mailUrl || '', messageId: c.messageId,
    };
    // A past or superseded event must never roll back the current stage.
    const stageOk = result.stage && canUpdateStage(c.date, data.events.filter(e => e.companyId === company.id), today);
    return {
      changed: true, message: 'AI解析で確定したイベントを登録しました。',
      data: { ...data,
        companies: stageOk ? data.companies.map(x => x.id === company.id ? { ...x, stage: result.stage } : x) : data.companies,
        events: [...data.events, event],
        reviews: [...reviews, { ...c, id: makeId(), status: 'approved', reasons: [] }],
      },
    };
  }
  return pending(result, { data, draft, makeId, reviews });
}
function pending(result, { data, draft, makeId, reviews }) {
  const base = result.candidate || draft;
  const reasons = result.candidate?.reasons || (result.reason ? [result.reason] : []);
  if (!base) return { data, changed: false, message: result.reason || '解析を完了できませんでした。' };
  return {
    changed: true, message: '確認が必要なため確認待ちに追加しました。',
    data: { ...data, reviews: [...reviews, { ...draft, ...base, reasons: result.reason ? [result.reason] : reasons, id: makeId(), status: 'pending' }] },
  };
}
