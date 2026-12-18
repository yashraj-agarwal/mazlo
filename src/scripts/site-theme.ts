const key = 'veyraform-theme';
const root = document.documentElement;
const system = matchMedia('(prefers-color-scheme: dark)');
const button = document.querySelector<HTMLButtonElement>('.theme-toggle');
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

function storedTheme() {
  try {
    const theme = localStorage.getItem(key);
    if (theme === 'dark' || theme === 'light') return theme;
  } catch {
    // The toggle still works for this page when browser storage is unavailable.
  }
}

let preference = storedTheme();

function updateTheme() {
  const dark = (preference ?? (system.matches ? 'dark' : 'light')) === 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  button?.setAttribute('aria-pressed', String(dark));
  if (themeColor) themeColor.content = dark ? '#151417' : '#efefef';
}

if (button) {
  updateTheme();
  button.disabled = false;
  button.addEventListener('click', () => {
    preference = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(key, preference); } catch {}
    updateTheme();
  });
  system.addEventListener('change', updateTheme);
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return;
    preference = storedTheme();
    updateTheme();
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    preference = storedTheme() ?? preference;
    updateTheme();
  });
}
