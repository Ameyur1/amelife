// Decap 3.17.1 generates Emotion hashes. Match the named components instead.
// Keep Decap's links, editor controls, permissions and navigation in charge.
const root = document.querySelector('#nc-root');
const brand = document.querySelector('#admin-brand');
const toggle = document.querySelector('#admin-theme');
const art = document.querySelector('#collection-art');
const html = document.documentElement;
const themeKey = 'amelife-theme';

function syncPreview() {
  const frame = root.querySelector('iframe[class*="-PreviewPaneFrame"]');
  if (frame?.contentDocument?.documentElement) {
    frame.contentDocument.documentElement.dataset.theme = html.dataset.theme;
  }
}

function setTheme(value) {
  html.dataset.theme = value === 'light' ? 'light' : 'dark';
  toggle.setAttribute('aria-pressed', String(html.dataset.theme === 'dark'));
  syncPreview();
}

setTheme(html.dataset.theme);
toggle.addEventListener('click', () => {
  setTheme(html.dataset.theme === 'dark' ? 'light' : 'dark');
  try { localStorage.setItem(themeKey, html.dataset.theme); } catch { /* Session only. */ }
});
window.addEventListener('storage', event => {
  if (event.key === themeKey) setTheme(event.newValue);
});
root.addEventListener('load', event => {
  if (event.target instanceof HTMLIFrameElement) syncPreview();
}, true);

function mount(node, parent, first = false) {
  if (!parent || node.parentElement === parent) return;
  if (first) parent.prepend(node);
  else parent.append(node);
  node.hidden = false;
}

function decorateList() {
  // The original heading is kept as the accessible link name. The visual
  // columns follow the title · category · date summary in config.yml.
  for (const title of root.querySelectorAll('main [class*="-CardsGrid"] a > h2, main [class*="-CardHeading"]')) {
    const summary = title.firstChild?.textContent || '';
    const parts = summary.match(/^(.+) · (学术|日常|杂谈) · (.+)$/);
    const link = title.closest('a');
    if (!link) continue;
    if (!parts) {
      delete link.dataset.category;
      delete link.dataset.date;
      delete title.dataset.title;
      delete title.dataset.meta;
      title.removeAttribute('aria-label');
      link.removeAttribute('aria-label');
      continue;
    }
    if (link.getAttribute('aria-label') === summary && title.dataset.title === parts[1]) continue;
    title.setAttribute('aria-label', summary);
    link.setAttribute('aria-label', summary);
    title.dataset.title = parts[1];
    title.dataset.meta = parts[2] + '    ' + parts[3];
    link.dataset.category = parts[2];
    link.dataset.date = parts[3];
  }
  const main = root.querySelector('main');
  const controls = main?.querySelector('[class*="-CollectionControlsContainer"]');
  if (controls) {
    const cards = main.querySelectorAll('[class*="-CardsGrid"] li > a');
    controls.dataset.entries = String(cards.length).padStart(2, '0');
    controls.dataset.view = main.querySelector('[class*="-GridCardLink"]') ? 'grid' : 'list';
  }
}

function refresh() {
  const header = root.querySelector('header [class*="-AppHeaderContent"]');
  mount(brand, header, true);
  mount(toggle, root.querySelector('[class*="-SettingsWrapper"]') || root.querySelector('[class*="-StyledAuthenticationPage"]'), true);
  mount(art, root.querySelector('aside[class*="-SidebarContainer"]'), true);
  if (root.querySelector('main')) decorateList();
  syncPreview();
}

// Observe only render changes. Editing prose or metadata should not rescan the list.
const observer = new MutationObserver(changes => {
  if (changes.every(change => change.target.closest?.('[class*="-ControlPaneContainer"]') ||
    change.target.parentElement?.closest('[class*="-ControlPaneContainer"]'))) return;
  refresh();
});
observer.observe(root, { childList: true, subtree: true, characterData: true });
refresh();
