import test from 'node:test';
import assert from 'node:assert/strict';
import { geminiAnalysisSchema, planGeminiAnalysis } from './geminiAnalysis.js';
import { eventTypes, stages } from './data.js';

const context = {
  text: '株式会社A 一次面接 2027年1月5日 14:30',
  companies: [{ id: 'c1', name: '株式会社A' }],
  messageId: 'message-1', today: '2026-12-20',
};
const analysis = {
  companyId: 'c1', type: '面接', title: '一次面接', date: '2027-01-05',
  time: '14:30', actionDue: '', result: '', action: '', stage: '一次面接',
  uncertain: false, needsDecision: false,
  evidence: { company: '株式会社A', type: '一次面接', date: '2027年1月5日', time: '14:30', actionDue: '', stage: '一次面接' },
};

test('schema covers the existing event types, stages and evidence', () => {
  assert.deepEqual(geminiAnalysisSchema.properties.type.enum, eventTypes);
  assert.deepEqual(geminiAnalysisSchema.properties.stage.enum, ['', ...stages]);
  assert.ok(geminiAnalysisSchema.required.includes('evidence'));
});
test('routes valid responses through the existing policy', () => {
  const result = planGeminiAnalysis(JSON.stringify(analysis), context);
  assert.equal(result.status, 'confirmed');
  assert.equal(result.stage, '一次面接');
  assert.equal(planGeminiAnalysis(JSON.stringify({ ...analysis, needsDecision: true }), context).status, 'pending');
  assert.equal(planGeminiAnalysis(JSON.stringify(analysis), { ...context, messageId: '' }).status, 'pending');
});
test('malformed or non-object responses stay pending', () => {
  for (const value of ['{', 'null', '[]', '"text"']) {
    assert.equal(planGeminiAnalysis(value, context).status, 'pending');
  }
});
