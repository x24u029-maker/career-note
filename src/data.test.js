import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorkspace, saveWorkspace, emptyWorkspace, demoWorkspace, localDate, upcomingEvents, isClosed, relativeDay, isExcluded, filterCompanies } from './data.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}
test('personal workspace starts empty and persists changes separately from demo', () => {
  const storage = memoryStorage();
  const personal = loadWorkspace(storage, 'personal');
  assert.deepEqual(personal, emptyWorkspace());
  personal.companies.push({ id: 'c1', name: 'テスト企業', stage: '一次面接' });
  personal.events.push({ id: 'e1', companyId: 'c1', date: '2026-12-21', title: '面接' });
  saveWorkspace(storage, 'personal', personal);
  assert.deepEqual(loadWorkspace(storage, 'personal'), personal);
  assert.equal(loadWorkspace(storage, 'demo').companies.length, demoWorkspace().companies.length);
});
test('invalid stored data is reported instead of silently replaced', () => {
  const storage = memoryStorage();
  storage.setItem('career-note-v1-personal', '{"companies":null}');
  assert.throws(() => loadWorkspace(storage, 'personal'));
});
test('upcoming events are filtered and sorted by date and time', () => {
  const events = [
    { date: '2026-12-21', time: '14:00' }, { date: '2026-12-19' },
    { date: '2026-12-20', time: '11:00' }, { date: '2026-12-21', time: '09:00' },
  ];
  assert.deepEqual(upcomingEvents(events, '2026-12-20'), [events[2], events[3], events[0]]);
  assert.equal(localDate(1, new Date(2026, 11, 31, 12)), '2027-01-01');
});
test('closed stages are distinguished from active stages', () => {
  assert.equal(isClosed('内定'), true);
  assert.equal(isClosed('辞退'), true);
  assert.equal(isClosed('結果待ち'), false);
});

test('relative days describe calendar dates across month and year boundaries', () => {
  assert.equal(relativeDay('2027-01-01', '2026-12-31'), '明日');
  assert.equal(relativeDay('2026-12-31', '2026-12-31'), '今日');
  assert.equal(relativeDay('2026-12-30', '2026-12-31'), '昨日');
  assert.equal(relativeDay('2027-01-03', '2026-12-31'), '3日後');
  assert.equal(relativeDay('2026-12-28', '2026-12-31'), '3日前');
  assert.equal(relativeDay('', '2026-12-31'), '');
});

test('excluded companies remain available and can be restored', () => {
  const companies = [{ id: 'a' }, { id: 'b', isExcluded: true }];
  assert.equal(isExcluded(companies[0]), false);
  assert.deepEqual(filterCompanies(companies), [companies[0]]);
  assert.deepEqual(filterCompanies(companies, 'excluded'), [companies[1]]);
  assert.deepEqual(filterCompanies(companies, 'all'), companies);
  assert.deepEqual(filterCompanies([{ ...companies[1], isExcluded: false }]), [{ id: 'b', isExcluded: false }]);
});
