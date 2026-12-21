import { hasProcessedMail } from './mailDraft.js';

// Gmail の full 形式から本文だけを取り出す。添付の取得は行わない。
function header(part, name) {
  return (part?.headers || []).find(h => h.name?.toLowerCase() === name)?.value || '';
}

function decodeBytes(bytes, charset = 'utf-8') {
  try { return new TextDecoder(charset).decode(bytes); }
  catch { return new TextDecoder().decode(bytes); }
}

function decodeBody(data, charset) {
  if (typeof data !== 'string' || !data) return '';
  try {
    const binary = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
    return decodeBytes(Uint8Array.from(binary, c => c.charCodeAt(0)), charset);
  } catch { return ''; }
}

function decodeSubject(value) {
  return value.replace(/(\?=)\s+(?==\?)/g, '$1').replace(
    /=\?([^?]+)\?([bq])\?([^?]*)\?=/gi,
    (whole, charset, encoding, text) => {
      try {
        const binary = encoding.toLowerCase() === 'b' ? atob(text)
          : text.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
        return decodeBytes(Uint8Array.from(binary, c => c.charCodeAt(0)), charset);
      } catch { return whole; }
    },
  );
}

function htmlText(html) {
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(?:br|\/p|\/div|\/li)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, key) => {
      if (key[0] !== '#') return entities[key.toLowerCase()] ?? whole;
      const n = key[1]?.toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : whole;
    });
}

function collectText(part, plain, html) {
  if (!part || part.filename || part.body?.attachmentId || /^\s*attachment\b/i.test(header(part, 'content-disposition'))) return;
  const type = (part.mimeType || '').toLowerCase();
  if (type === 'text/plain' || type === 'text/html') {
    const charset = header(part, 'content-type').match(/charset\s*=\s*["']?([^\s;"']+)/i)?.[1] || 'utf-8';
    const text = decodeBody(part.body?.data, charset).trim();
    if (text) (type === 'text/plain' ? plain : html).push(text);
    return;
  }
  if (type.startsWith('multipart/')) for (const child of part.parts || []) collectText(child, plain, html);
}

export function normalizeGmailMessage(message) {
  if (!message || typeof message.id !== 'string' || !/^[a-f0-9]+$/i.test(message.id)) return null;
  const plain = [], html = [];
  collectText(message.payload, plain, html);
  const body = (plain.length ? plain.join('\n') : html.map(htmlText).join('\n')).trim();
  if (!body) return null;
  const subject = decodeSubject(header(message.payload, 'subject')).trim();
  return {
    messageId: message.id, mailUrl: 'https://mail.google.com/mail/u/0/#all/' + message.id,
    subject, body,
  };
}

export function isRecruitmentMail({ subject = '', body = '' }) {
  return /就職活動|就活|採用|選考|面接|説明会|エントリー|インターン|内定|合否/.test(subject + '\n' + body);
}

// 同じ取得結果内の重複も除く。本文は解析用に返し、保存はしない。
export function prepareRecruitmentMessages(messages, { reviews = [], events = [] } = {}) {
  const seen = new Set();
  const result = [];
  for (const message of messages || []) {
    if (message?.labelIds?.some(id => ['SPAM', 'TRASH', 'DRAFT', 'SENT'].includes(id))) continue;
    const normalized = normalizeGmailMessage(message);
    if (!normalized || seen.has(normalized.messageId) || hasProcessedMail(reviews, events, normalized.messageId)) continue;
    if (!isRecruitmentMail(normalized)) continue;
    seen.add(normalized.messageId);
    result.push(normalized);
  }
  return result;
}
