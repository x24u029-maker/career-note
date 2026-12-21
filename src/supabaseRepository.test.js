import test from 'node:test';
import assert from 'node:assert/strict';
import { createSupabaseRepository } from './supabaseRepository.js';

test('round trips app records through the project table format', async () => {
  const rows = { companies: [], events: [] };
  const client = { from: table => ({
    select: async () => ({ data: rows[table], error: null }),
    upsert: async row => { rows[table].push(row); return { error: null }; },
  }) };
  const repository = createSupabaseRepository(client);
  const company = { id: 'c1', name: '企業', website: 'https://example.com', stage: '応募前', isExcluded: true, recruitingUrl: 'https://example.com/recruit', industry: 'IT', memo: '研究', color: 'mint', short: '企' };
  const event = { id: 'e1', companyId: 'c1', type: '面接', title: '一次面接', date: '2026-12-21', time: '09:30', memo: 'メモ', result: '', action: '準備', actionDue: '2026-12-25', actionStatus: '完了', source: '手動入力', mailUrl: '', messageId: '' };
  await repository.saveCompany(company);
  await repository.saveEvent(event);
  assert.equal(rows.companies[0].status, '未応募');
  assert.equal(rows.companies[0].is_excluded, true);
  assert.equal(rows.events[0].event_type, '面接');
  assert.equal(rows.events[0].source, 'manual');
  assert.deepEqual(await repository.load(), { companies: [company], events: [event] });
});
test('preserves a date without a specified time', async () => {
  let row;
  const repository = createSupabaseRepository({ from: table => ({
    upsert: async value => { row = value; return { error: null }; },
    select: async () => ({ data: table === 'events' ? [row] : [], error: null }),
  }) });
  await repository.saveEvent({ id: 'e1', companyId: 'c1', type: '説明会', title: '説明会', date: '2026-12-21', time: '' });
  assert.equal((await repository.load()).events[0].time, '');
});
test('surfaces data operation errors', async () => {
  const repository = createSupabaseRepository({ from: () => ({
    select: async () => ({ data: null, error: { message: '取得失敗' } }),
    upsert: async () => ({ error: { message: '保存失敗' } }),
  }) });
  await assert.rejects(repository.load(), /取得失敗/);
  await assert.rejects(repository.saveCompany({ id: 'c1', stage: '応募前' }), /保存失敗/);
});
