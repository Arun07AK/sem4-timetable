// Tests for sw.js. No dependencies: node --test scripts/test_sw.mjs
// Runs the real file against small stand-ins for the browser's cache, network and pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SOURCE = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://timetable.test/';
const tick = () => new Promise(r => setImmediate(r));

function boot({ saved = {}, network }) {
  const store = new Map(Object.entries(saved).map(([k, v]) => [new URL(k, ORIGIN).href, v]));
  const key = r => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;
  const match = async r => (store.has(key(r)) ? new Response(store.get(key(r))) : undefined);
  const cache = { match, put: async (r, res) => { store.set(key(r), await res.text()); } };
  const on = {}, timers = [], messages = [];
  vm.runInNewContext(SOURCE, {
    self: {
      addEventListener: (type, fn) => { on[type] = fn; },
      clients: { get: async id => ({ postMessage: m => messages.push([id, m]) }) },
    },
    caches: { open: async () => cache, match },
    fetch: r => network(r),
    location: new URL(ORIGIN),
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); },
    URL, Promise,
  });
  return {
    store, messages, timers,
    get(path, mode = 'navigate') {
      const waits = []; let answer;
      const event = {
        request: { url: new URL(path, ORIGIN).href, method: 'GET', mode }, clientId: 'page-1',
        respondWith: p => { answer = Promise.resolve(p); }, waitUntil: p => { waits.push(p); },
      };
      on.fetch(event);
      return { answer: answer.then(r => r.text()), done: () => Promise.all(waits) };
    },
  };
}
const never = () => new Promise(() => {});
const settled = async p => { let v = 'pending'; p.then(x => { v = x; }, () => { v = 'failed'; }); for (let i = 0; i < 20; i++) await tick(); return v; };

test('page: the network copy wins and is saved', async () => {
  const sw = boot({ saved: { './': 'old page' }, network: async () => new Response('new page') });
  const req = sw.get('./');
  assert.equal(await req.answer, 'new page');
  await req.done(); await tick();
  assert.equal(sw.store.get(ORIGIN), 'new page');
});

test('page: offline opens the saved copy', async () => {
  const sw = boot({ saved: { './': 'old page', 'index.html': 'old page' }, network: async () => { throw new TypeError('offline'); } });
  assert.equal(await sw.get('./').answer, 'old page');
  assert.equal(await sw.get('./?utm_source=x').answer, 'old page');
});

test('page: a connection that never answers opens the saved copy after the wait', async () => {
  const sw = boot({ saved: { './': 'old page', 'index.html': 'old page' }, network: never });
  for (const path of ['./', './?utm_source=x']) {
    const { answer } = sw.get(path);
    assert.equal(await settled(answer), 'pending', 'must give the network its chance first');
    const timer = sw.timers.pop();
    assert.ok(timer.ms <= 5000);
    timer.fn();
    assert.equal(await settled(answer), 'old page');
  }
});

test('page: a late answer still updates the saved copy', async () => {
  let reply; const sw = boot({ saved: { './': 'old page' }, network: () => new Promise(r => { reply = r; }) });
  const req = sw.get('./');
  sw.timers.pop().fn();
  assert.equal(await req.answer, 'old page');
  reply(new Response('new page'));
  await req.done(); await tick();
  assert.equal(sw.store.get(ORIGIN), 'new page');
});

test('a slow file that was never saved is waited for, not swapped for the page', async () => {
  let reply; const sw = boot({ saved: { 'index.html': 'page' }, network: () => new Promise(r => { reply = r; }) });
  const { answer } = sw.get('icons/icon-180.png', 'no-cors');
  sw.timers.pop().fn();
  assert.equal(await settled(answer), 'pending');
  reply(new Response('png'));
  assert.equal(await answer, 'png');
});
