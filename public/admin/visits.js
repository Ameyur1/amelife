import { visitLocation } from './geo.js';

const root = document.querySelector('#nc-root');
const openButton = document.querySelector('#visits-open');
const dialog = document.querySelector('#visits');
const periods = dialog.querySelectorAll('[data-days]');
const rows = dialog.querySelector('tbody');
const columns = Array.from(dialog.querySelectorAll('th'), th => th.textContent);
const visitStatus = dialog.querySelector('[role=status]');
const more = dialog.querySelector('#visits-more');
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
const regions = new Intl.DisplayNames('zh-CN', { type: 'region' });
const names = {
  '/': '首页', '/posts/': '文章', '/archive/': '归档', '/about/': '关于',
  '/tags/': '标签', '/categories/': '分类', '/search/': '搜索', '/projects/': '项目',
};
let days = '30';
let next;
let active;
let geoIndex;

// Load the same static file for every Chinese lookup. No IP is sent for geocoding.
function chinaIndex() {
  return geoIndex ??= fetch('/admin/geo-cn.json', { signal: AbortSignal.timeout(8000) })
    .then(response => {
      if (!response.ok) throw new Error('geo index unavailable');
      return response.json();
    }).catch(() => {
      geoIndex = undefined;
      return null;
    });
}

function syncSidebar() {
  const sidebar = root.querySelector('aside a[href="#/collections/posts"]')?.closest('aside');
  if (!sidebar) {
    if (dialog.open) dialog.close();
    return;
  }
  if (openButton.parentElement !== sidebar) sidebar.append(openButton);
  openButton.hidden = false;
}

// Decap mounts the collection sidebar asynchronously and replaces it on navigation.
new MutationObserver(syncSidebar).observe(root, { childList: true, subtree: true });
syncSidebar();

function addRow(record, data) {
  const row = rows.insertRow();
  const page = names[record.path] ?? record.path.replace(/^\/posts\/(.+)\/$/, '$1');
  const source = record.source === location.hostname ? '站内跳转' : record.source || '直接或未知';
  const country = record.country && record.country !== 'XX' ? regions.of(record.country) : '未知';
  const place = visitLocation(record, data);
  const values = [clock.format(record.visited_at * 1000), page, source,
    record.ip || '未记录', country, place.region || '未知', place.city || '未知', record.device];
  values.forEach((value, index) => {
    const cell = row.insertCell();
    cell.dataset.label = columns[index];
    cell.textContent = value;
    if (index === 1) cell.title = record.path;
    if ((index === 5 && place.inferredRegion) || (index === 6 && place.inferredCity)) {
      cell.appendChild(document.createElement('small')).textContent = '补充';
    }
    if (index === 6 && place.alternative) {
      const note = cell.appendChild(document.createElement('small'));
      note.className = 'alternative';
      note.textContent = '离线库参考：' + place.alternative;
    }
  });
}

function clearRecords() {
  rows.replaceChildren();
  next = null;
  more.hidden = true;
  for (const button of periods) button.querySelector('strong').textContent = '—';
}

async function load(append = false) {
  active?.abort();
  active = new AbortController();
  const { signal } = active;
  if (!append) {
    clearRecords();
    dialog.querySelector('.visit-list').scrollTop = 0;
  }
  for (const button of periods) button.setAttribute('aria-pressed', String(button.dataset.days === days));
  more.hidden = true;
  visitStatus.textContent = '正在读取访问记录…';
  try {
    const user = JSON.parse(localStorage.getItem('decap-cms-user') || 'null');
    if (user?.backendName !== 'github' || !user.token) {
      clearRecords();
      visitStatus.textContent = '请重新登录文章管理。';
      return;
    }
    const params = new URLSearchParams({ days });
    if (append) params.set('before', next);
    const response = await fetch('/api/visits?' + params, {
      headers: { Authorization: 'Bearer ' + user.token }, redirect: 'error', cache: 'no-store', signal,
    });
    const data = await response.json();
    if (signal.aborted) return;
    if (!response.ok) {
      if ([401, 403].includes(response.status)) clearRecords();
      visitStatus.textContent = data.message || '读取失败，请稍后刷新。';
      return;
    }
    for (const button of periods) {
      button.querySelector('strong').textContent = data.summary[button.dataset.count].toLocaleString('zh-CN');
    }
    const index = data.records.some(r => r.country === 'CN') ? await chinaIndex() : null;
    if (signal.aborted) return;
    data.records.forEach(record => addRow(record, index));
    next = data.next;
    visitStatus.textContent = rows.rows.length ? '' : '这段时间还没有访问记录。';
  } catch {
    if (!signal.aborted) visitStatus.textContent = '无法读取访问记录，请检查网络后刷新。';
  } finally {
    if (!signal.aborted) more.hidden = !next;
  }
}

openButton.addEventListener('click', () => {
  dialog.showModal();
  load();
});
for (const button of periods) button.addEventListener('click', () => {
  days = button.dataset.days;
  load();
});
more.addEventListener('click', () => load(true));
dialog.querySelector('#visits-refresh').addEventListener('click', () => load());
dialog.querySelector('#visits-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  active?.abort();
  clearRecords();
});
window.addEventListener('storage', event => {
  if (event.key === 'decap-cms-user' || !event.key) dialog.close();
});
