import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMail } from './analyzeMail.js';
import { applyAnalysisResult } from './applyAnalysis.js';
import { createEdgeFunctionGenerator } from './edgeGenerator.js';

const companies = [{ id: 'c1', name: '株式会社A', stage: '応募済み' }];
const mail = { subject: '一次面接のご案内', body: '株式会社A 一次面接 2027年1月5日 14:30', companies, messageId: 'm1', today: '2026-12-20' };
const analysis = {
  companyId: 'c1', type: '面接', title: '一次面接', date: '2027-01-05', time: '14:30', actionDue: '', result: '', action: '',
  stage: '一次面接', uncertain: false, needsDecision: false,
  evidence: { company: '株式会社A', type: '一次面接', date: '2027年1月5日', time: '14:30', actionDue: '', stage: '一次面接' },
};
const respond = a => ({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(a) }] } }] });
const invokeWith = value => async () => value;
let n = 0; const makeId = () => 'id' + ++n;
const base = (over = {}) => ({ companies, events: [], reviews: [], notes: [], ...over });
const run = async (data, response, m = mail) => {
  const generate = createEdgeFunctionGenerator(invokeWith(response));
  const result = await analyzeMail({ ...m, events: data.events, reviews: data.reviews }, generate);
  return applyAnalysisResult(result, { data, draft: { subject: m.subject, messageId: m.messageId }, makeId, today: '2026-12-20' });
};

test('edge generator sends only model and payload and returns the response', async () => {
  let seen;
  const gen = createEdgeFunctionGenerator(async (name, opts) => { seen = { name, opts }; return { data: { ok: 1 }, error: null }; });
  assert.deepEqual(await gen({ model: 'gemini-3.5-flash-lite', payload: { p: 1 } }), { ok: 1 });
  assert.equal(seen.name, 'analyze-mail');
  assert.deepEqual(Object.keys(seen.opts.body), ['model', 'payload']);
  await assert.rejects(gen({ model: 'other', payload: {} }));
});
test('confirmed analysis registers the event and updates the stage', async () => {
  const r = await run(base(), { data: respond(analysis), error: null });
  assert.equal(r.changed, true);
  assert.equal(r.data.events.length, 1);
  assert.equal(r.data.events[0].source, 'AI');
  assert.equal(r.data.companies[0].stage, '一次面接');
  assert.equal(r.data.reviews[0].status, 'approved');
});
test('ambiguous analysis goes to pending review without an event', async () => {
  const r = await run(base(), { data: respond({ ...analysis, uncertain: true }), error: null });
  assert.equal(r.data.events.length, 0);
  assert.equal(r.data.reviews[0].status, 'pending');
  assert.ok(r.data.reviews[0].reasons.length);
});
test('failures become a pending review and never an event', async () => {
  for (const response of [{ data: null, error: new Error('x') }, { data: { candidates: [] }, error: null }]) {
    const r = await run(base(), response);
    assert.equal(r.data.events.length, 0);
    assert.equal(r.data.reviews[0].status, 'pending');
  }
});
test('duplicate mail is not registered again and does not call the function', async () => {
  let calls = 0;
  const generate = createEdgeFunctionGenerator(async () => { calls++; return { data: respond(analysis), error: null }; });
  const data = base({ events: [{ id: 'e', companyId: 'c1', date: '2027-01-05', messageId: 'm1' }] });
  const result = await analyzeMail({ ...mail, events: data.events, reviews: [] }, generate);
  const r = applyAnalysisResult(result, { data, draft: {}, makeId, today: '2026-12-20' });
  assert.equal(r.changed, false);
  assert.equal(r.data, data);
  assert.equal(calls, 0);
});
test('past or superseded events do not roll back the current stage', async () => {
  const later = { id: 'e0', companyId: 'c1', date: '2027-02-01', messageId: 'x' };
  const r = await run(base({ events: [later], companies: [{ ...companies[0], stage: '最終面接' }] }), { data: respond(analysis), error: null });
  assert.equal(r.data.events.length, 2);
  assert.equal(r.data.companies[0].stage, '最終面接');
  const past = await run(base(), { data: respond({ ...analysis, date: '2026-12-01', evidence: { ...analysis.evidence, date: '2026-12-01' } }), error: null },
    { ...mail, body: '株式会社A 一次面接 2026-12-01 14:30' });
  assert.equal(past.data.companies[0].stage, '応募済み');
});
