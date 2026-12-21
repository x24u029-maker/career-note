import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMail } from './analyzeMail.js';

const input = {
  subject: '一次面接', body: '株式会社A 2027年1月5日 14:30',
  companies: [{ id: 'c1', name: '株式会社A' }], messageId: 'm1', today: '2026-12-20',
};
const analysis = {
  companyId: 'c1', type: '面接', title: '一次面接', date: '2027-01-05', time: '14:30',
  stage: '一次面接', uncertain: false, needsDecision: false,
  evidence: { company: '株式会社A', type: '一次面接', date: '2027年1月5日', time: '14:30', stage: '一次面接' },
};
test('passes a generated response through the policy', async () => {
  const result = await analyzeMail(input, async ({ model, payload }) => {
    assert.equal(model, 'gemini-3.5-flash-lite');
    assert.equal(payload.generationConfig.responseMimeType, 'application/json');
    return { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(analysis) }] } }] };
  });
  assert.equal(result.status, 'confirmed');
  assert.equal(result.stage, '一次面接');
});
test('does not generate for missing or duplicate identifiers', async () => {
  let calls = 0;
  const generate = async () => { calls++; };
  assert.equal((await analyzeMail({ ...input, messageId: '' }, generate)).status, 'pending');
  assert.equal((await analyzeMail({ ...input, events: [{ messageId: 'm1' }] }, generate)).status, 'duplicate');
  assert.equal((await analyzeMail({ ...input, reviews: [{ messageId: 'm1' }] }, generate)).status, 'duplicate');
  assert.equal(calls, 0);
});
test('keeps generation failures and ambiguous results pending', async () => {
  assert.equal((await analyzeMail(input, async () => { throw Error('unavailable'); })).status, 'pending');
  const response = { candidates: [{ finishReason: 'STOP', content: { parts: [
    { text: JSON.stringify({ ...analysis, needsDecision: true }) },
  ] } }] };
  assert.equal((await analyzeMail(input, async () => response)).status, 'pending');
});
