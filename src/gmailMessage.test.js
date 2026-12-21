import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGmailMessage, isRecruitmentMail, prepareRecruitmentMessages } from './gmailMessage.js';

const encode = text => btoa(Array.from(new TextEncoder().encode(text), b => String.fromCharCode(b)).join(''))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = (mimeType, text, extra = {}) => ({ mimeType, body: { data: encode(text) }, ...extra });
const message = (id, body, subject = '一次面接のご案内') => ({
  id, payload: { mimeType: 'text/plain', headers: [{ name: 'Subject', value: subject }], body: { data: encode(body) } },
});

test('extracts a Japanese body and a link without retaining other headers', () => {
  const result = normalizeGmailMessage(message('abc123', '株式会社A 面接は2027年1月5日です。'));
  assert.deepEqual(result, {
    messageId: 'abc123', mailUrl: 'https://mail.google.com/mail/u/0/#all/abc123',
    subject: '一次面接のご案内', body: '株式会社A 面接は2027年1月5日です。',
  });
});

test('prefers plain text and skips attachments in multipart mail', () => {
  const m = { id: 'abc123', payload: { mimeType: 'multipart/mixed', parts: [
    { mimeType: 'multipart/alternative', parts: [part('text/html', '<p>HTML</p>'), part('text/plain', '面接本文')] },
    part('text/plain', '添付の内容', { filename: 'notes.txt' }),
    part('text/plain', '別の添付', { headers: [{ name: 'Content-Disposition', value: 'attachment' }] }),
    { mimeType: 'text/plain', body: { attachmentId: 'external' } },
  ] } };
  assert.equal(normalizeGmailMessage(m).body, '面接本文');
});

test('extracts text from HTML-only messages', () => {
  const m = { id: 'abc123', payload: part('text/html', '<p>説明会&nbsp;案内</p><p>日時</p>') };
  assert.equal(normalizeGmailMessage(m).body, '説明会 案内\n日時');
});

test('decodes encoded subject headers', () => {
  const m = message('abc123', '本文', '=?UTF-8?B?' + encode('面接案内') + '?=');
  assert.equal(normalizeGmailMessage(m).subject, '面接案内');
});

test('filters unrelated, sent, repeated and already processed messages', () => {
  const a = message('abc123', '一次面接の日程です');
  const b = message('def456', '商品の発送予定です', '発送のお知らせ');
  const c = { ...message('abc789', '説明会'), labelIds: ['SENT'] };
  const d = message('def789', '選考結果');
  const e = message('aaa111', '内定のご案内');
  const result = prepareRecruitmentMessages([a, a, b, c, d, e], {
    reviews: [{ messageId: 'def789' }], events: [{ messageId: 'aaa111' }],
  });
  assert.deepEqual(result.map(m => m.messageId), ['abc123']);
});

test('ignores absent bodies and malformed messages', () => {
  assert.equal(normalizeGmailMessage({ id: 'abc123', payload: { mimeType: 'text/plain', body: { attachmentId: 'x' } } }), null);
  assert.equal(normalizeGmailMessage({ id: 'abc123', payload: { mimeType: 'text/plain', body: { data: '%%%' } } }), null);
  assert.equal(normalizeGmailMessage({ id: '../x' }), null);
  assert.equal(isRecruitmentMail({ subject: 'お知らせ', body: '面接の日程' }), true);
});
