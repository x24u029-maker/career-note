import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMailDraft, gmailReference, duplicateMail, canUpdateStage, hasProcessedMail } from './mailDraft.js';

test('extracts an explicit company, date and time without retaining the body', () => {
  const draft = parseMailDraft({
    subject: '一次面接のご案内',
    body: '株式会社アトラス 面接は2027年1月5日 14:30です。',
    url: 'https://mail.google.com/mail/u/0/#inbox/abcdef1234567890',
  }, [{ id: 'c1', name: '株式会社アトラス' }]);
  assert.equal(draft.companyId, 'c1');
  assert.equal(draft.date, '2027-01-05');
  assert.equal(draft.time, '14:30');
  assert.equal(draft.type, '面接');
  assert.equal(draft.status, 'pending');
  assert.equal(draft.messageId, 'abcdef1234567890');
  assert.equal('body' in draft, false);
});
test('does not invent a year or accept an invalid date', () => {
  assert.equal(parseMailDraft({ body: '1月5日 面接' }).date, '');
  assert.equal(parseMailDraft({ body: '2027年2月30日 面接' }).date, '');
});
test('leaves ambiguous companies and dates for review', () => {
  const draft = parseMailDraft({ body: '株式会社A と 株式会社B 2027年1月5日、2027年1月8日' }, [
    { id: 'a', name: '株式会社A' }, { id: 'b', name: '株式会社B' },
  ]);
  assert.equal(draft.companyId, '');
  assert.equal(draft.date, '');
});
test('checks duplicate references across all review states', () => {
  assert.equal(duplicateMail([{ messageId: 'abc', status: 'dismissed' }], 'abc'), true);
  assert.equal(duplicateMail([{ messageId: '' }], ''), false);
  assert.throws(() => gmailReference('https://example.com/mail/#inbox/abcdef1234567890'));
});
test('does not update stages from old records', () => {
  assert.equal(canUpdateStage('2026-12-19', [], '2026-12-20'), false);
  assert.equal(canUpdateStage('2026-12-21', [{ date: '2026-12-22' }], '2026-12-20'), false);
  assert.equal(canUpdateStage('2026-12-21', [], '2026-12-20'), true);
});

test('extracts a deadline and explains what needs checking', () => {
  const draft = parseMailDraft({ body: '会社説明会は2027年1月20日です。\n予約期限は2027年1月10日です。' });
  assert.equal(draft.actionDue, '2027-01-10');
  assert.equal(draft.date, '');
  for (const reason of ['企業を特定できません。', '日付が複数あります。', '説明会に参加するか判断してください。']) assert.ok(draft.reasons.includes(reason));
});

test('detects a message already recorded as an event or review', () => {
  assert.equal(hasProcessedMail([], [{ messageId: 'abc' }], 'abc'), true);
  assert.equal(hasProcessedMail([{ messageId: 'abc' }], [], 'abc'), true);
  assert.equal(hasProcessedMail([], [{ messageId: '' }], ''), false);
  assert.equal(hasProcessedMail([], [{ messageId: 'abc' }], 'def'), false);
});
