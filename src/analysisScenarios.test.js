import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeMail } from './analyzeMail.js';
import { applyAnalysisResult } from './applyAnalysis.js';
import { createEdgeFunctionGenerator } from './edgeGenerator.js';

// Mock-only scenarios: no network access and no real Gemini call.
const companies = [{ id: 'c1', name: '株式会社A', stage: '応募済み' }];
const today = '2026-12-20';
const mail = { subject: '一次面接のご案内', body: '株式会社A 一次面接 2027年1月5日 14:30', companies, messageId: 'm1', today };
const analysis = {
  companyId: 'c1', type: '面接', title: '一次面接', date: '2027-01-05', time: '14:30', actionDue: '', result: '', action: '',
  stage: '一次面接', uncertain: false, needsDecision: false,
  evidence: { company: '株式会社A', type: '一次面接', date: '2027年1月5日', time: '14:30', actionDue: '', stage: '一次面接' },
};
const respond = a => ({ data: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(a) }] } }] }, error: null });
const failing = { data: null, error: new Error('unavailable') };
let n = 0; const makeId = () => 'id' + ++n;
const base = (over = {}) => ({ companies, events: [], reviews: [], notes: [], ...over });
// One import attempt, exactly as the screen performs it: analyze, then apply.
const attempt = async (data, response, m = mail) => {
  let calls = 0;
  const generate = createEdgeFunctionGenerator(async () => { calls++; return response; });
  const result = await analyzeMail({ ...m, events: data.events, reviews: data.reviews }, generate);
  const draft = { subject: m.subject, title: m.subject, source: 'Gmail', messageId: m.messageId, companyId: '' };
  return { ...applyAnalysisResult(result, { data, draft, makeId, today }), calls, result };
};

test('ambiguous results wait for review and register nothing', async () => {
  const cases = {
    'uncertain flag': { ...analysis, uncertain: true },
    'needs decision': { ...analysis, needsDecision: true },
    'evidence not in the mail': { ...analysis, evidence: { ...analysis.evidence, company: '株式会社B' } },
    'unknown company': { ...analysis, companyId: 'nope' },
  };
  for (const [name, a] of Object.entries(cases)) {
    const r = await attempt(base(), respond(a));
    assert.equal(r.data.events.length, 0, name);
    assert.equal(r.data.reviews.length, 1, name);
    assert.equal(r.data.reviews[0].status, 'pending', name);
    assert.equal(r.data.companies[0].stage, '応募済み', name);
  }
  // Several dates, a hedged result and an attendance question also wait for a person.
  const multi = await attempt(base(), respond(analysis), { ...mail, body: mail.body + ' 予備日 2027年1月6日' });
  assert.equal(multi.data.events.length, 0);
  assert.equal(multi.data.reviews[0].status, 'pending');
  const hedged = await attempt(base(), respond({ ...analysis, type: '選考結果', title: '結果', stage: '', result: '合格の可能性があります',
    evidence: { ...analysis.evidence, type: '選考結果', stage: '' } }), { ...mail, subject: '選考結果', body: '株式会社A 選考結果 2027年1月5日 14:30 合格の可能性があります' });
  assert.equal(hedged.data.events.length, 0);
  const attend = await attempt(base(), respond({ ...analysis, type: '説明会', title: '説明会', stage: '', evidence: { ...analysis.evidence, type: '説明会', stage: '' } }),
    { ...mail, subject: '説明会', body: '株式会社A 説明会 2027年1月5日 14:30 参加の可否をご連絡ください' });
  assert.equal(attend.data.events.length, 0);
  assert.equal(attend.data.reviews[0].status, 'pending');
});

test('a failed analysis keeps the candidate and can be retried', async () => {
  const first = await attempt(base(), failing);
  assert.equal(first.data.events.length, 0);
  assert.equal(first.data.reviews.length, 1);
  assert.equal(first.data.reviews[0].status, 'pending');
  assert.equal(first.data.reviews[0].messageId, 'm1');
  assert.equal(first.data.reviews[0].title, mail.subject);
  assert.ok(first.data.reviews[0].reasons.length);

  const retry = await attempt(first.data, respond(analysis));
  assert.equal(retry.calls, 1, 'the retry must actually call the generator');
  assert.equal(retry.changed, true);
  assert.equal(retry.data.events.length, 1);
  assert.equal(retry.data.reviews.filter(r => r.messageId === 'm1').length, 1, 'no stale duplicate review');
  assert.equal(retry.data.reviews.find(r => r.messageId === 'm1').status, 'approved');
  assert.equal(retry.data.companies[0].stage, '一次面接');
});

test('a failed retry does not pile up reviews', async () => {
  const first = await attempt(base(), failing);
  const second = await attempt(first.data, failing);
  assert.equal(second.data.reviews.filter(r => r.messageId === 'm1').length, 1);
  assert.equal(second.data.events.length, 0);
});

test('an ambiguous (not failed) review still blocks re-analysis', async () => {
  const first = await attempt(base(), respond({ ...analysis, uncertain: true }));
  const again = await attempt(first.data, respond(analysis));
  assert.equal(again.result.status, 'duplicate');
  assert.equal(again.calls, 0);
  assert.equal(again.data.events.length, 0);
});

test('a past event does not change the current stage', async () => {
  const past = { ...analysis, date: '2026-12-01', evidence: { ...analysis.evidence, date: '2026-12-01' } };
  const r = await attempt(base(), respond(past), { ...mail, body: '株式会社A 一次面接 2026-12-01 14:30' });
  assert.equal(r.data.events.length, 1);
  assert.equal(r.data.companies[0].stage, '応募済み');
});

test('the same mail twice does not add events or call the function again', async () => {
  const first = await attempt(base(), respond(analysis));
  const second = await attempt(first.data, respond(analysis));
  assert.equal(second.calls, 0);
  assert.equal(second.changed, false);
  assert.equal(second.data.events.length, 1);
  assert.equal(second.data.reviews.length, 1);
});
