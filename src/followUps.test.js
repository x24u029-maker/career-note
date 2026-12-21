import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { pendingActions, dueState } from './data.js';

const today = '2026-12-21';
const event = (id, extra) => ({ id, companyId: 'c1', title: '面接', action: '対応' + id, ...extra });

test('distinguishes overdue, today, future and unset deadlines', () => {
  assert.deepEqual(['2026-12-20', today, '2026-12-22', '', undefined].map(d => dueState(d, today)),
    ['overdue', 'today', 'upcoming', 'none', 'none']);
});
test('completing or editing an event changes the pending list', () => {
  const events = [event('a'), event('b', { actionDue: today }), event('c', { action: '' })];
  assert.deepEqual(pendingActions(events).map(e => e.id), ['b', 'a']);
  events[1] = { ...events[1], actionStatus: '完了' };
  assert.deepEqual(pendingActions(events).map(e => e.id), ['a']);
});
test('dashboard section shows deadlines and waiting companies', async () => {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'silent' });
  try {
    const { default: FollowUps } = await server.ssrLoadModule('/src/FollowUps.jsx');
    const html = renderToStaticMarkup(React.createElement(FollowUps, {
      today, companies: [{ id: 'c1', name: '待機商事', stage: '結果待ち' }],
      events: [event('a', { actionDue: '2026-12-01' }), event('b', { actionDue: today }), event('c'), event('d', { actionStatus: '完了' })],
    }));
    for (const text of ['期限超過', '今日が期限', '期限未設定', '待機商事']) assert.ok(html.includes(text), text);
    assert.ok(!html.includes('対応d'));
  } finally { await server.close(); }
});
test('lists an event that has a deadline but no action text', () => {
  assert.equal(pendingActions([event('a', { action: '', actionDue: today })]).length, 1);
});
