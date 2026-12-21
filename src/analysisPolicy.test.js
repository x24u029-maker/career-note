import test from 'node:test';
import assert from 'node:assert/strict';
import { planAnalysis } from './analysisPolicy.js';

const input = {
  text: '株式会社A 一次面接 2027年1月5日 14:30',
  companies: [{ id: 'c1', name: '株式会社A' }],
  messageId: 'message-1', today: '2026-12-20',
  analysis: { companyId: 'c1', type: '面接', title: '一次面接', date: '2027-01-05', time: '14:30',
    stage: '一次面接', uncertain: false, needsDecision: false,
    evidence: { company: '株式会社A', type: '一次面接', date: '2027年1月5日', time: '14:30', stage: '一次面接' } },
};
test('confirms only when the supplied evidence matches the original text', () => {
  const result = planAnalysis(input);
  assert.equal(result.status, 'confirmed');
  assert.equal(result.stage, '一次面接');
  assert.equal('text' in result.candidate, false);
  assert.equal(planAnalysis({ ...input, text: '説明会の案内' }).status, 'pending');
});
test('keeps decisions and duplicates out of automatic registration', () => {
  assert.equal(planAnalysis({ ...input, analysis: { ...input.analysis, needsDecision: true } }).status, 'pending');
  assert.equal(planAnalysis({ ...input, events: [{ messageId: input.messageId }] }).status, 'duplicate');
});
test('keeps historical events from changing the current stage', () => {
  assert.equal(planAnalysis({ ...input, today: '2027-02-01' }).stage, '');
  assert.equal(planAnalysis({ ...input, events: [{ companyId: 'c1', date: '2027-01-06' }] }).stage, '');
});

test('requires evidence for deadlines and holds mails with other dates', () => {
  const text = input.text + ' 提出期限 2027年1月3日';
  const analysis = { ...input.analysis, actionDue: '2027-01-03', evidence: { ...input.analysis.evidence, actionDue: '2027年1月3日' } };
  assert.equal(planAnalysis({ ...input, text, analysis }).candidate.actionDue, '2027-01-03');
  assert.equal(planAnalysis({ ...input, text, analysis }).status, 'confirmed');
  assert.equal(planAnalysis({ ...input, text }).status, 'pending');
  assert.equal(planAnalysis({ ...input, text, analysis: { ...analysis, actionDue: '2027-01-04' } }).status, 'pending');
});

test('registers a deadline-only submission on its deadline day', () => {
  const text = '株式会社A エントリーシートの提出期限は2027年1月20日です。';
  const analysis = { companyId: 'c1', type: '書類提出', title: 'エントリーシート提出', date: '', time: '',
    actionDue: '2027-01-20', uncertain: false, needsDecision: false,
    evidence: { company: '株式会社A', type: 'エントリーシートの提出', actionDue: '2027年1月20日' } };
  const result = planAnalysis({ ...input, text, analysis });
  assert.equal(result.status, 'confirmed');
  assert.equal(result.candidate.date, '2027-01-20');
  assert.equal(planAnalysis({ ...input, text, analysis: { ...analysis, actionDue: '' } }).status, 'pending');
});
test('holds a hedged selection result even when it has a date', () => {
  const analysis = { companyId: 'c1', type: '選考結果', title: '選考結果', date: '2027-01-05', time: '',
    result: '追ってご連絡する場合があります', uncertain: false, needsDecision: false,
    evidence: { company: '株式会社A', type: '選考結果', date: '2027年1月5日' } };
  const text = '株式会社A 2027年1月5日の選考結果は追ってご連絡する場合があります';
  assert.equal(planAnalysis({ ...input, text, analysis }).status, 'pending');
  const clear = text + ' 合格です';
  assert.equal(planAnalysis({ ...input, text: clear, analysis: { ...analysis, result: '合格です' } }).status, 'confirmed');
});

test('holds invitations that require an attendance decision', () => {
  const text = '株式会社A 会社説明会 2027年1月5日 参加の可否をご返信ください。';
  const analysis = { companyId: 'c1', type: '説明会', title: '会社説明会', date: '2027-01-05',
    uncertain: false, needsDecision: false,
    evidence: { company: '株式会社A', type: '会社説明会', date: '2027年1月5日' } };
  assert.equal(planAnalysis({ ...input, text, analysis }).status, 'pending');
  assert.equal(planAnalysis({ ...input, text: '株式会社A 会社説明会 2027年1月5日 開催のお知らせ', analysis }).status, 'confirmed');
});

test('registers a clear deadline-only test task without changing the stage', () => {
  const text = '株式会社A SPIの受検をお願いします。受検期限は2027年1月20日です。';
  const analysis = { companyId: 'c1', type: 'その他', title: 'SPI受検', date: '', time: '',
    action: 'SPIの受検をお願いします', actionDue: '2027-01-20', stage: '一次面接',
    uncertain: false, needsDecision: false,
    evidence: { company: '株式会社A', type: 'SPI', actionDue: '2027年1月20日', stage: '' } };
  const result = planAnalysis({ ...input, text, analysis });
  assert.equal(result.status, 'confirmed');
  assert.equal(result.candidate.actionDue, '2027-01-20');
  assert.equal(result.stage, '');
  assert.equal(planAnalysis({ ...input, text, analysis: { ...analysis, needsDecision: true } }).status, 'pending');
});
