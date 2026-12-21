import { eventTypes, localDate } from './data.js';

export function gmailReference(value = '') {
  if (!value.trim()) return { url: '', messageId: '' };
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.hostname !== 'mail.google.com' || !url.pathname.startsWith('/mail/')) throw new Error();
    const messageId = url.hash.split('/').at(-1);
    if (!/^[a-zA-Z0-9_-]{8,}$/.test(messageId || '')) throw new Error();
    return { url: url.href, messageId };
  } catch { throw new Error('Gmailのメールリンクを確認してください。'); }
}

// A deadline is taken only when lines that mention one contain a single full date.
function findDeadline(text) {
  const lines = text.split(/[\n。]/).filter(line => /期限|締切|締め切り|〆切|まで(?:に)?/.test(line));
  const found = [...new Set(lines.flatMap(findDates))];
  return found.length === 1 ? found[0] : '';
}
export function findDates(text) {
  const keys = [...text.matchAll(/(\d{4})[年/-](\d{1,2})[月/-](\d{1,2})日?/g)]
    .map(m => [m[1], m[2].padStart(2, '0'), m[3].padStart(2, '0')].join('-'));
  return [...new Set(keys)].filter(key => {
    const parsed = new Date(key + 'T12:00:00');
    return !Number.isNaN(parsed.getTime()) && localDate(0, parsed) === key;
  });
}

export function parseMailDraft({ subject = '', body = '', url = '' }, companies = []) {
  const reference = gmailReference(url);
  const text = subject + '\n' + body;
  const matches = companies.filter(c => c.name && text.includes(c.name)).sort((a,b) => b.name.length - a.name.length);
  const distinct = matches.filter(c => !matches.some(other => other.id !== c.id && other.name.includes(c.name) && other.name.length > c.name.length));
  const type = /内定|不合格|選考結果|合否/.test(text) ? '選考結果'
    : /面接/.test(text) ? '面接' : /説明会/.test(text) ? '説明会'
    : /書類|提出期限/.test(text) ? '書類提出' : 'その他';
  const dateKeys = findDates(text);
  const date = dateKeys.length === 1 ? dateKeys[0] : '';
  const clock = text.match(/(?:^|[^\d])(\d{1,2})[:時](\d{2})?分?/);
  const time = clock && Number(clock[1]) < 24 && Number(clock[2] || 0) < 60
    ? clock[1].padStart(2, '0') + ':' + (clock[2] || '00') : '';
  const reasons = [
    distinct.length !== 1 && '企業を特定できません。',
    dateKeys.length > 1 && '日付が複数あります。',
    dateKeys.length === 0 && '年を含む日付がありません。',
    type === '説明会' && '説明会に参加するか判断してください。',
    type === '選考結果' && '結果の内容を確認してください。',
  ].filter(Boolean);
  return {
    actionDue: findDeadline(text), reasons,
    companyId: distinct.length === 1 ? distinct[0].id : '', type: eventTypes.includes(type) ? type : 'その他',
    title: subject.trim().slice(0, 120) || type, date, time, result: '', action: '', memo: '',
    mailUrl: reference.url, messageId: reference.messageId, status: 'pending',
  };
}

// A pending review left by a failed analysis holds no analysis result, so AI
// analysis may be retried for that mail (`retryFailed`). Manual import still treats it as recorded.
const isFailedAnalysis = r => r.status === 'pending' && r.analysisFailed === true;
export function duplicateMail(reviews, messageId, { retryFailed = false } = {}) {
  return Boolean(messageId && reviews.some(r => r.messageId === messageId && !(retryFailed && isFailedAnalysis(r))));
}

// Only an explicit review may update the current stage. Older records cannot do so.
export function canUpdateStage(date, companyEvents, today = localDate()) {
  return Boolean(date && date >= today && !companyEvents.some(e => e.date > date));
}

// A message may already be recorded as either a review or an event.
export function hasProcessedMail(reviews, events, messageId, options) {
  return Boolean(messageId && (duplicateMail(reviews, messageId, options) || events.some(e => e.messageId === messageId)));
}
