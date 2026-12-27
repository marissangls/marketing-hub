// Light, dark or automatic. Loaded in the head so the page never flashes the wrong colors.
{
  const root = document.documentElement;
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  let choice = 'auto';
  try {
    choice = localStorage.getItem('crm-mode') || 'auto';
  } catch {
    // storage is blocked, so the choice only lasts for this visit
  }

  const apply = () => {
    root.dataset.mode = choice === 'auto' ? (systemDark.matches ? 'dark' : 'light') : choice;
    document
      .querySelectorAll('[data-a=theme]')
      .forEach(button => button.setAttribute('aria-pressed', button.dataset.t === choice));
  };

  window.setMode = value => {
    if (value) {
      choice = value;
      try {
        localStorage.setItem('crm-mode', value);
      } catch {
        // see above
      }
    }
    apply();
  };

  apply();
  systemDark.addEventListener('change', apply);
}
