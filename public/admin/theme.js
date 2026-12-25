// Use the public site's theme before Decap loads.
try {
  document.documentElement.dataset.theme =
    localStorage.getItem('amelife-theme') === 'light' ? 'light' : 'dark';
} catch {
  document.documentElement.dataset.theme = 'dark';
}
