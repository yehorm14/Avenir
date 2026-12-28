import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSource } from './load-source.mjs';
const { readRoute, address, menu, pageNames } = await loadSource('routes');

test('every page has an address that reads back as itself, with and without a detail', () => {
  for (const page of Object.keys(pageNames)) {
    assert.deepEqual(readRoute(address(page)), { page, detail: null });
    if (page !== 'computer-science' && page !== 'finance')
      assert.deepEqual(readRoute(address(page, '2134')), { page, detail: '2134' });
  }
});

test('job, chatbot and subject addresses keep their detail', () => {
  assert.deepEqual(readRoute('#/jobs/2134'), { page: 'jobs', detail: '2134' });
  assert.deepEqual(readRoute('#/jobs/2134/'), { page: 'jobs', detail: '2134' });
  assert.deepEqual(readRoute('#/guides/2422'), { page: 'guides', detail: '2422' });
  assert.deepEqual(readRoute('#/computer-science/compare'), { page: 'computer-science', detail: 'compare' });
});

test('an old address of a career inside a subject opens that job, or the comparison', () => {
  assert.deepEqual(readRoute('#/finance/2422'), { page: 'jobs', detail: '2422' });
  assert.deepEqual(readRoute('#/computer-science/2134/'), { page: 'jobs', detail: '2134' });
  assert.deepEqual(readRoute('#/computer-science/2134/compare'), { page: 'computer-science', detail: 'compare' });
});

test('an empty or unknown address opens Compare', () => {
  for (const hash of ['', '#', '#/', '#/nowhere', '#/toString', '#/constructor/2134'])
    assert.deepEqual(readRoute(hash), { page: 'discover', detail: null });
});

test('the menu marks exactly one entry on every page', () => {
  for (const page of Object.keys(pageNames))
    assert.equal(menu.filter((item) => item.section.includes(page)).length, 1, page);
  assert.deepEqual(menu.map((item) => pageNames[item.page]), ['Compare', 'Jobs', 'Quiz', 'My plan', 'Chatbot']);
});
