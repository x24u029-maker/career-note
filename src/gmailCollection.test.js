import test from 'node:test';
import assert from 'node:assert/strict';
import { collectRecruitmentMessages, RECRUITMENT_QUERY } from './gmailCollection.js';

const encode = s => btoa(Array.from(new TextEncoder().encode(s), b => String.fromCharCode(b)).join(''));
const mail = (id, body = '面接のご案内') => ({
  id, payload: { mimeType: 'text/plain', headers: [{ name: 'Subject', value: '採用のお知らせ' }], body: { data: encode(body) } },
});

test('paginates, skips known messages and retrieves each new message once', async () => {
  const lists = [], gets = [];
  const result = await collectRecruitmentMessages({
    reviews: [{ messageId: 'aaa' }], events: [{ messageId: 'bbb' }],
    listMessages: async options => {
      lists.push(options);
      return options.pageToken ? { messages: [{ id: 'ccc' }, { id: 'ddd' }] }
        : { messages: [{ id: 'aaa' }, { id: 'bbb' }, { id: 'ccc' }], nextPageToken: 'page2' };
    },
    getMessage: async options => { gets.push(options); return mail(options.id); },
  });
  assert.equal(lists[0].q, RECRUITMENT_QUERY);
  assert.equal(lists[1].pageToken, 'page2');
  assert.deepEqual(gets.map(x => x.id), ['ccc', 'ddd']);
  assert.ok(gets.every(x => x.format === 'full'));
  assert.deepEqual(result.messages.map(x => x.messageId), ['ccc', 'ddd']);
  assert.equal(result.listFailed, false);
});

test('keeps successful messages and reports individual failures', async () => {
  const result = await collectRecruitmentMessages({
    listMessages: async () => ({ messages: [{ id: 'aaa' }, { id: 'bbb' }] }),
    getMessage: async ({ id }) => { if (id === 'aaa') throw Error(); return mail(id); },
  });
  assert.equal(result.messages[0].messageId, 'bbb');
  assert.equal(result.failures[0].messageId, 'aaa');
});

test('returns the current page token when listing fails or the page limit is reached', async () => {
  const listMessages = async ({ pageToken }) => {
    if (pageToken) throw Error();
    return { messages: [], nextPageToken: 'next' };
  };
  const getMessage = async () => { throw Error(); };
  const limited = await collectRecruitmentMessages({ listMessages, getMessage, maxPages: 1 });
  assert.equal(limited.nextPageToken, 'next');
  const failed = await collectRecruitmentMessages({ listMessages, getMessage, pageToken: limited.nextPageToken });
  assert.equal(failed.listFailed, true);
  assert.equal(failed.nextPageToken, 'next');
});

test('failed analyses are retried only when requested', async () => {
  const options = {
    reviews: [{ messageId: 'aaa', status: 'pending', analysisFailed: true }],
    listMessages: async () => ({ messages: [{ id: 'aaa' }] }),
    getMessage: async ({ id }) => mail(id),
  };
  assert.equal((await collectRecruitmentMessages(options)).messages.length, 0);
  assert.equal((await collectRecruitmentMessages({ ...options, retryFailed: true })).messages.length, 1);
});
