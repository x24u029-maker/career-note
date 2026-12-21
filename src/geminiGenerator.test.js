import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiGenerator } from './geminiGenerator.js';
import { GEMINI_MODEL } from './geminiPayload.js';

test('sends the structured request and returns the response', async () => {
  const payload = { contents: [{ role: 'user', parts: [{ text: '架空の案内' }] }] };
  const result = { candidates: [{ finishReason: 'STOP' }] };
  let calls = 0;
  const generate = createGeminiGenerator(async (url, options) => {
    calls++;
    assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), payload);
    return { ok: true, json: async () => result };
  });
  assert.deepEqual(await generate({ model: GEMINI_MODEL, payload }), result);
  assert.equal(calls, 1);
});

test('does not retry failed requests', async () => {
  let calls = 0;
  const generate = createGeminiGenerator(async () => {
    calls++;
    return { ok: false };
  });
  let failed = false;
  try { await generate({ model: GEMINI_MODEL, payload: {} }); } catch { failed = true; }
  assert.equal(failed, true);
  assert.equal(calls, 1);
});

test('rejects unsupported models before making a request', async () => {
  let calls = 0;
  const generate = createGeminiGenerator(async () => { calls++; });
  let failed = false;
  try { await generate({ model: 'unknown', payload: {} }); } catch { failed = true; }
  assert.equal(failed, true);
  assert.equal(calls, 0);
});
