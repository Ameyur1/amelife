import { ORIGIN, cmsAccessError } from './cms-oauth.js';

const DAY = 86400;
const ZONE = 8 * 3600;
const LIMIT = 30;
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };
const error = (status, message) => Response.json({ message }, { status, headers });

function deviceType(ua) {
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) return '平板';
  if (/Mobile|Android|iPhone|iPod/i.test(ua)) return '手机';
  return ua ? '电脑' : '未知';
}

function pagePath(value) {
  if (typeof value !== 'string') return null;
  const path = decodeURIComponent(value);
  if (path.length > 512 || /[\\?#\x00-\x1f\x7f]/.test(path)) return null;
  if (!/^\/(?:(?:about|archive|projects|search|(?:posts|tags|categories)(?:\/[^/]+)?)\/?)?$/.test(path)) return null;
  if (/\/\.\.?(\/|$)/.test(path)) return null;
  return path.endsWith('/') ? path : path + '/';
}

async function record(request, db, now) {
  const h = request.headers;
  if (h.get('Origin') !== ORIGIN) return error(403, '仅接受本站请求。');
  if (h.get('DNT') === '1' || h.get('Sec-GPC') === '1') return new Response(null, { status: 204, headers });
  const size = Number(h.get('Content-Length'));
  if (h.get('Content-Type')?.split(';')[0] !== 'application/json' || !(size > 0 && size <= 4096)) {
    return error(400, '无效请求。');
  }
  let path, source;
  try {
    const data = await request.json();
    path = pagePath(data.path);
    source = data.source || '';
    if (!path || typeof source !== 'string') return error(400, '无效页面或来源。');
    if (source.length > 253 || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]*$/i.test(source)) source = '';
  } catch {
    return error(400, '无效请求。');
  }
  // Only use Cloudflare's connection metadata, never client JSON or X-Forwarded-For.
  const country = request.cf?.country;
  const code = request.cf?.regionCode?.trim();
  const name = request.cf?.region?.trim();
  const region = (country === 'CN' ? code || name : name || code) || null;
  const city = request.cf?.city?.trim() || null;
  const address = h.get('CF-Connecting-IP');
  const ip = address && /^[0-9a-f:.]{2,45}$/i.test(address) ? address : null;
  await db.batch([
    db.prepare('INSERT INTO visits (visited_at, path, source, country, device, ip, region, city) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(now, path, source, /^[A-Z]{2}$/.test(country) ? country : '', deviceType(h.get('User-Agent') || ''), ip, region, city),
    db.prepare('DELETE FROM visits WHERE visited_at < ?').bind(now - 30 * DAY),
  ]);
  return new Response(null, { status: 204, headers });
}

async function list(request, env, params, now, fetcher) {
  const token = /^Bearer (ghu_[A-Za-z0-9_]+)$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) return error(401, '请先登录文章管理。');
  const days = Number(params.get('days') ?? 30);
  const before = Number(params.get('before') ?? Number.MAX_SAFE_INTEGER);
  if (![1, 7, 30].includes(days) || !Number.isSafeInteger(before) || before < 1) return error(400, '查询参数无效。');
  try {
    const denied = await cmsAccessError(token, env, fetcher);
    if (denied) return error(403, denied);
  } catch {
    return error(502, '无法验证 GitHub 权限，请稍后重试。');
  }

  const today = Math.floor((now + ZONE) / DAY) * DAY - ZONE;
  const week = today - 6 * DAY;
  const month = today - 29 * DAY;
  const db = env.VISITS_DB;
  const [, summary, page] = await db.batch([
    db.prepare('DELETE FROM visits WHERE visited_at < ?').bind(now - 30 * DAY),
    db.prepare('SELECT count(*) AS month, count(CASE WHEN visited_at >= ? THEN 1 END) AS week, count(CASE WHEN visited_at >= ? THEN 1 END) AS today FROM visits WHERE visited_at >= ?')
      .bind(week, today, month),
    db.prepare('SELECT id, visited_at, path, source, country, device, ip, region, city FROM visits WHERE visited_at >= ? AND id < ? ORDER BY id DESC LIMIT ?')
      .bind(today - (days - 1) * DAY, before, LIMIT + 1),
  ]);
  const records = page.results.slice(0, LIMIT);
  const next = page.results.length > LIMIT ? records.at(-1).id : null;
  return Response.json({ summary: summary.results[0], records, next }, { headers });
}

export async function handleVisits(request, env, fetcher = fetch, now = Math.floor(Date.now() / 1000)) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (url.origin !== ORIGIN || (origin && origin !== ORIGIN)) return error(403, '仅接受本站请求。');
  try {
    if (request.method === 'POST') return await record(request, env.VISITS_DB, now);
    if (request.method === 'GET') return await list(request, env, url.searchParams, now, fetcher);
    return error(405, '不支持此操作。');
  } catch {
    return error(503, '访问记录暂不可用，请检查 D1 绑定和数据表。');
  }
}
