import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { handleVisits } from '../server/visits.js';

const origin = 'https://amelife.pages.dev';
const url = origin + '/api/visits';
const now = Date.parse('2026-12-24T00:01:00+08:00') / 1000;
const day = 86400;
const auth = { Authorization: 'Bearer ghu_test' };
const github = (login = 'Ameyur1', push = true, id = 123) => async (endpoint, init) => {
  assert.equal(init.headers.Authorization, auth.Authorization);
  return Response.json(endpoint.endsWith('/user') ? { login } : { id, permissions: { push } });
};

function database(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync('server/visits.sql', 'utf8'));
  return {
    GITHUB_REPOSITORY_ID: '123',
    VISITS_DB: {
      prepare: sql => ({ bind: (...args) => () => ({ results: db.prepare(sql).all(...args) }) }),
      batch: statements => statements.map(run => run()),
    },
    db,
  };
}

function post(path, source = '', headers = {}) {
  const body = JSON.stringify({ path, source });
  const request = new Request(url, { method: 'POST', body, headers: {
    Origin: origin, 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(body)),
    'User-Agent': 'Android Mobile', 'CF-Connecting-IP': '192.0.2.1', ...headers,
  } });
  request.cf = { country: 'CN', region: 'Beijing', regionCode: 'BJ', city: 'Beijing' };
  return request;
}
const read = (env, query = '', fetcher = github()) =>
  handleVisits(new Request(url + query, { headers: auth }), env, fetcher, now);

test('private reads require current CMS user, repository identity and push permission', async t => {
  const env = database(t);
  for (const headers of [{}, { Authorization: 'Bearer gho_wrong' }]) {
    assert.equal((await handleVisits(new Request(url, { headers }), env)).status, 401);
  }
  for (const mock of [github('other'), github('Ameyur1', false), github('Ameyur1', true, 456), async () => new Response('', { status: 401 })]) {
    const response = await read(env, '', mock);
    assert.equal(response.status, 403);
    assert.match(response.headers.get('Cache-Control'), /no-store/);
    assert.doesNotMatch(await response.text(), /ghu_test|records/);
  }
  assert.equal((await read(env, '', async () => { throw Error('offline'); })).status, 502);
  assert.equal((await read(env, '?days=2')).status, 400);
  assert.equal((await read(env, '?before=-1')).status, 400);
  assert.equal((await read({ ...env, VISITS_DB: undefined })).status, 503);
});

test('public endpoint rejects foreign, private and malformed paths and skips privacy opt-outs', async t => {
  const env = database(t);
  for (const path of ['/admin/', '/api/cms/callback', '/search/?q=secret', '//example.org', '/posts/%2e%2e', '/posts/%ff', '/posts/a#b']) {
    assert.equal((await handleVisits(post(path), env)).status, 400, path);
  }
  for (const Origin of ['https://example.org', 'null']) {
    assert.equal((await handleVisits(post('/', '', { Origin }), env)).status, 403);
  }
  for (const h of [{ DNT: '1' }, { 'Sec-GPC': '1' }]) {
    assert.equal((await handleVisits(post('/', '', h), env)).status, 204);
  }
  assert.equal(env.db.prepare('SELECT count(*) n FROM visits').get().n, 0);
});

test('stores edge IP and city, uses Beijing calendar days and purges expired rows', async t => {
  const env = database(t);
  for (const age of [31 * day, 7 * day, 120, 0]) {
    const request = post('/posts/%E6%B5%8B%E8%AF%95/', age ? '192.0.2.1' : 'www.example.org');
    const response = await handleVisits(request, env, github(), now - age);
    assert.equal(response.status, 204);
  }
  assert.equal(env.db.prepare('SELECT count(*) n FROM visits').get().n, 3);
  const { records, summary } = await (await read(env)).json();
  assert.deepEqual(summary, { today: 1, week: 2, month: 3 });
  assert.deepEqual(records[0], { id: 4, path: '/posts/测试/', source: 'www.example.org', device: '手机', country: 'CN', ip: '192.0.2.1', region: 'BJ', city: 'Beijing', visited_at: now });
  assert.equal(records[1].source, '');
  assert.equal((await (await read(env, '?days=1')).json()).records.length, 1);
  assert.equal((await (await read(env, '?days=7')).json()).records.length, 2);
});

test('migration keeps existing history and accepts IPv6 without trusting client-supplied location', async t => {
  const env = database(t);
  env.db.exec('ALTER TABLE visits DROP COLUMN ip; ALTER TABLE visits DROP COLUMN city; ALTER TABLE visits DROP COLUMN region;');
  env.db.prepare("INSERT INTO visits (visited_at, path, source, country, device) VALUES (?, '/', '', 'JP', '电脑')").run(now);
  env.db.exec(readFileSync('server/migrations/001-visit-location.sql', 'utf8'));
  env.db.exec(readFileSync('server/migrations/002-visit-region.sql', 'utf8'));
  const body = JSON.stringify({ path: '/', ip: '192.0.2.99', region: 'spoof', city: 'spoof' });
  const headers = post('/', '', { 'X-Forwarded-For': '192.0.2.98', 'CF-Connecting-IP': '2001:db8::1' }).headers;
  headers.set('Content-Length', String(body.length));
  const request = new Request(url, { method: 'POST', headers, body });
  request.cf = { country: 'JP', region: 'Tokyo', regionCode: '13', city: null };
  const response = await handleVisits(request, env, github(), now);
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
  headers.delete('CF-Connecting-IP');
  await handleVisits(new Request(url, { method: 'POST', headers, body }), env, github(), now);
  const { records } = await (await read(env)).json();
  assert.deepEqual(records.map(r => [r.ip, r.city]), [[null, null], ['2001:db8::1', null], [null, null]]);
  assert.equal(records[2].country, 'JP');
  assert.deepEqual(records.map(r => r.region), [null, 'Tokyo', null]);
  const denied = await read(env, '', github('other'));
  assert.equal(denied.status, 403);
  assert.doesNotMatch(await denied.text(), /2001:db8|records/);
});

test('cursor remains stable when a new visit arrives during pagination', async t => {
  const env = database(t);
  for (let i = 0; i < 31; i++) await handleVisits(post('/'), env, github(), now);
  const page = await (await read(env)).json();
  assert.equal(page.records.length, 30);
  assert.equal(page.next, 2);
  await handleVisits(post('/'), env, github(), now);
  const last = await (await read(env, '?before=' + page.next)).json();
  assert.deepEqual(last.records.map(r => r.id), [1]);
  assert.equal(last.next, null);
});
