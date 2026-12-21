import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGeminiPayload, GEMINI_MODEL } from './geminiPayload.js';
import { geminiAnalysisSchema } from './geminiAnalysis.js';

test('builds a structured request without making a network call', () => {
  const payload = buildGeminiPayload({ subject: '面接', body: '株式会社A', companies: [{ id: 'c1', name: '株式会社A' }] });
  assert.equal(GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(payload.contents[0].role, 'user');
  const input = JSON.parse(payload.contents[0].parts[0].text.split('\n').at(-1));
  assert.equal(input.body, '株式会社A');
  assert.deepEqual(input.companies, [{ id: 'c1', name: '株式会社A' }]);
  assert.equal(payload.generationConfig.responseMimeType, 'application/json');
  assert.deepEqual(payload.generationConfig.responseJsonSchema, geminiAnalysisSchema);
});
