(function () {
  const root = document.documentElement;
  const storageKey = 'aster-static-theme';
  const paletteKey = 'aster-static-palette';
  const palettes = ['ocean', 'rose', 'mint', 'violet', 'amber'];

  function preferredTheme() {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    root.dataset.theme = theme;
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.setAttribute('aria-label', theme === 'dark' ? '切换到浅色主题' : '切换到深色主题');
      button.setAttribute('title', theme === 'dark' ? '浅色主题' : '深色主题');
      const label = button.querySelector('[data-theme-label]');
      if (label) label.textContent = theme === 'dark' ? '浅色' : '深色';
    });
  }

  function applyPalette(palette) {
    const next = palettes.includes(palette) ? palette : 'rose';
    root.dataset.palette = next;
    document.querySelectorAll('[data-palette-choice]').forEach((button) => {
      button.classList.toggle('active', button.dataset.paletteChoice === next);
    });
  }

  applyTheme(preferredTheme());
  applyPalette(localStorage.getItem(paletteKey) || 'rose');

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-theme-toggle]');
    if (toggle) {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem(storageKey, next);
      applyTheme(next);
    }

    const paletteButton = event.target.closest('[data-palette-choice]');
    if (paletteButton) {
      localStorage.setItem(paletteKey, paletteButton.dataset.paletteChoice);
      applyPalette(paletteButton.dataset.paletteChoice);
    }

    const toastTrigger = event.target.closest('[data-toast]');
    if (toastTrigger) {
      const toast = document.querySelector('.toast');
      if (!toast) return;
      toast.textContent = toastTrigger.dataset.toast || '这是静态主题参考，操作使用 Mock 反馈。';
      toast.classList.add('show');
      window.clearTimeout(window.__pemsToastTimer);
      window.__pemsToastTimer = window.setTimeout(() => toast.classList.remove('show'), 1800);
    }

    const tab = event.target.closest('[data-tab]');
    if (tab) {
      const group = tab.closest('[data-tabs]');
      if (!group) return;
      group.querySelectorAll('[data-tab]').forEach((item) => item.classList.remove('active'));
      tab.classList.add('active');
      const target = tab.dataset.tab;
      document.querySelectorAll('[data-tab-panel]').forEach((panel) => {
        panel.hidden = panel.dataset.tabPanel !== target;
      });
    }
  });

  const dock = document.createElement('div');
  dock.className = 'palette-dock';
  dock.setAttribute('aria-label', '主题色切换');
  dock.innerHTML = palettes.map((name) => `<button type="button" data-palette-choice="${name}" title="${name}"></button>`).join('') + '<button type="button" class="mode" data-theme-toggle>明暗</button>';
  document.body.appendChild(dock);
  applyPalette(root.dataset.palette || 'rose');
})();
