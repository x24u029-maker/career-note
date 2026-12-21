import test from 'node:test';
import assert from 'node:assert/strict';
import { planGeminiResponse } from './geminiResponse.js';

const context = {
  text: '株式会社A 一次面接 2027年1月5日 14:30',
  companies: [{ id: 'c1', name: '株式会社A' }], messageId: 'message-1', today: '2026-12-20',
};
const analysis = {
  companyId: 'c1', type: '面接', title: '一次面接', date: '2027-01-05', time: '14:30',
  stage: '一次面接', uncertain: false, needsDecision: false,
  evidence: { company: '株式会社A', type: '一次面接', date: '2027年1月5日', time: '14:30', stage: '一次面接' },
};
test('routes completed text parts to the analysis policy', () => {
  const json = JSON.stringify(analysis);
  const response = { candidates: [{ finishReason: 'STOP', content: { parts: [
    { thought: true, text: 'summary' }, { text: json.slice(0, 20) }, { text: json.slice(20) },
  ] } }] };
  assert.equal(planGeminiResponse(response, context).status, 'confirmed');
});
test('keeps missing or incomplete responses pending', () => {
  for (const response of [null, {}, { candidates: [] }, { candidates: [{ finishReason: 'MAX_TOKENS' }] },
    { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{' }] } }] }]) {
    assert.equal(planGeminiResponse(response, context).status, 'pending');
  }
});
