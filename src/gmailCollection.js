import { normalizeGmailMessage, isRecruitmentMail } from './gmailMessage.js';
import { hasProcessedMail } from './mailDraft.js';

// Gmail の検索構文。取得処理は呼び出し元から受け取る。
export const RECRUITMENT_QUERY = '{就職活動 就活 採用 選考 面接 説明会 エントリー インターン 内定 合否} -in:spam -in:trash -in:sent -in:drafts';

export async function collectRecruitmentMessages({
  listMessages, getMessage, reviews = [], events = [], pageToken = '', maxPages = 10, retryFailed = false,
}) {
  const messages = [], failures = [], seen = new Set(), pages = new Set();
  let token = pageToken;
  const limit = Number.isInteger(maxPages) && maxPages > 0 ? maxPages : 10;
  for (let page = 0; page < limit; page++) {
    if (pages.has(token)) return { messages, failures, nextPageToken: token, listFailed: true };
    pages.add(token);
    let result;
    try {
      result = await listMessages({ q: RECRUITMENT_QUERY, pageToken: token || undefined, maxResults: 100 });
    } catch {
      return { messages, failures, nextPageToken: token, listFailed: true };
    }
    for (const ref of result?.messages || []) {
      const id = ref?.id;
      if (typeof id !== 'string' || !/^[a-f0-9]+$/i.test(id) || seen.has(id)) continue;
      seen.add(id);
      if (hasProcessedMail(reviews, events, id, { retryFailed })) continue;
      try {
        const raw = await getMessage({ id, format: 'full' });
        if (raw?.id !== id) throw new Error();
        if (raw.labelIds?.some(label => ['SPAM', 'TRASH', 'DRAFT', 'SENT'].includes(label))) continue;
        const message = normalizeGmailMessage(raw);
        if (message && isRecruitmentMail(message)) messages.push(message);
      } catch {
        failures.push({ messageId: id, reason: 'メールを取得できませんでした。' });
      }
    }
    token = result?.nextPageToken || '';
    if (!token) return { messages, failures, nextPageToken: '', listFailed: false };
  }
  return { messages, failures, nextPageToken: token, listFailed: false };
}
