import test from 'node:test';
import assert from 'node:assert/strict';
import { saveCloudChanges } from './cloudChanges.js';

test('writes changed companies before events and leaves unchanged records alone', async () => {
  const calls = [];
  const repo = {
    saveCompany: async c => calls.push(['company', c.id]),
    saveEvent: async e => calls.push(['event', e.id]),
  };
  const previous = { companies: [{ id: 'a', name: 'A' }], events: [] };
  const next = { companies: [...previous.companies, { id: 'b', name: 'B' }], events: [{ id: 'e', companyId: 'b' }] };
  await saveCloudChanges(repo, previous, next);
  assert.deepEqual(calls, [['company', 'b'], ['event', 'e']]);
});
test('propagates a failed write', async () => {
  const repo = { saveCompany: async () => { throw new Error('failed'); } };
  await assert.rejects(saveCloudChanges(repo, { companies: [], events: [] }, { companies: [{ id: 'a' }], events: [] }), /failed/);
});
