import { eventTypes, stages, localDate } from './data.js';
import { canUpdateStage, parseMailDraft, hasProcessedMail, findDates } from './mailDraft.js';

// Evaluate a structured analysis locally. The original text is never returned.
export function planAnalysis({ analysis, text = '', companies, events = [], reviews = [], messageId, mailUrl = '', today = localDate() }) {
  if (!messageId) return { status: 'pending', reason: 'メール識別子がありません。' };
  if (hasProcessedMail(reviews, events, messageId, { retryFailed: true })) return { status: 'duplicate' };
  const a = analysis || {};
  const company = companies.find(c => c.id === a.companyId);
  const evidence = a.evidence || {};
  const quoted = value => typeof value === 'string' && value.length > 0 && text.includes(value);
  const dateEvidence = quoted(evidence.date) ? parseMailDraft({ body: evidence.date }).date : '';
  const timeEvidence = quoted(evidence.time) ? parseMailDraft({ body: evidence.time }).time : '';
  const dueEvidence = quoted(evidence.actionDue) ? parseMailDraft({ body: evidence.actionDue }).date : '';
  const actionDue = a.actionDue && a.actionDue === dueEvidence ? a.actionDue : '';
  // Any other date in the mail means a person has to choose.
  const otherDates = findDates(text).filter(d => d !== a.date && d !== actionDue);
  const typeWords = { '説明会': /説明会/, '書類提出': /書類|提出/, '面接': /面接/, '選考結果': /選考結果|合否|内定|不合格/, 'その他': /$^/ };
  // A submission mail with only a deadline is registered on the deadline day.
  const deadlineOnly = a.type === '書類提出' && !a.date && !a.time && Boolean(actionDue);
  // Tests and questionnaires with a clear deadline are tasks, not appointments.
  const taskOnly = a.type === 'その他' && !a.date && !a.time && Boolean(actionDue)
    && quoted(a.action) && quoted(evidence.type) && /SPI|適性検査|性格診断|アンケート|受検|受験/i.test(evidence.type);
  // Hedged or unclear results must be checked by a person.
  const clearResult = a.type !== '選考結果'
    || (quoted(a.result) && /合格|内定|通過|見送/.test(a.result) && !/場合|可能性|予定|追って|次第/.test(a.result));
  // Invitations asking whether the recipient will attend need a human decision.
  const participationDecision = a.type === '説明会' && /参加の可否|参加可否|出欠(?:の|を|について)|参加するか|参加いただけるか|参加をご希望/.test(text);
  const confirmed = company && clearResult && !participationDecision && a.uncertain === false && a.needsDecision === false
    && eventTypes.includes(a.type) && (a.type !== 'その他' || taskOnly) && typeof a.title === 'string' && a.title.trim()
    && quoted(evidence.company) && evidence.company.includes(company.name)
    && quoted(evidence.type) && (taskOnly || typeWords[a.type].test(evidence.type))
    && (deadlineOnly || taskOnly || (a.date && a.date === dateEvidence)) && (!a.time || a.time === timeEvidence)
    && (!a.actionDue || actionDue) && !otherDates.length
    && (!a.result || quoted(a.result)) && (!a.action || quoted(a.action));
  const candidate = {
    companyId: company?.id || '', type: eventTypes.includes(a.type) ? a.type : 'その他',
    title: typeof a.title === 'string' ? a.title.trim().slice(0, 120) : '',
    date: (deadlineOnly || taskOnly) ? actionDue : a.date === dateEvidence ? a.date || '' : '', time: a.time === timeEvidence ? a.time || '' : '',
    result: quoted(a.result) ? a.result.slice(0, 200) : '',
    action: quoted(a.action) ? a.action.slice(0, 300) : '',
    actionDue, memo: '', source: 'Gmail', messageId, mailUrl,
  };
  if (!confirmed) return { status: 'pending', candidate, reason: '内容の確認が必要です。' };
  const stage = !taskOnly && stages.includes(a.stage) && quoted(evidence.stage) && evidence.stage.includes(a.stage)
    && canUpdateStage(candidate.date, events.filter(e => e.companyId === company.id), today) ? a.stage : '';
  return { status: 'confirmed', candidate, stage };
}
