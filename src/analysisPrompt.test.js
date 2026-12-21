import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnalysisPrompt } from './analysisPrompt.js';

test('includes the mail and only company identifiers and names', () => {
  const prompt = buildAnalysisPrompt({
    subject: '面接のご案内',
    body: '株式会社A 2027年1月5日 一次面接',
    companies: [{ id: 'c1', name: '株式会社A', memo: '企業研究メモ' }],
  });
  const input = JSON.parse(prompt.split('\n').at(-1));
  assert.deepEqual(input.companies, [{ id: 'c1', name: '株式会社A' }]);
  assert.equal(input.subject, '面接のご案内');
  assert.equal(input.body, '株式会社A 2027年1月5日 一次面接');
  assert.ok(!prompt.includes('企業研究メモ'));
});
test('supports an empty company list', () => {
  const input = JSON.parse(buildAnalysisPrompt({}).split('\n').at(-1));
  assert.deepEqual(input, { companies: [], subject: '', body: '' });
});
