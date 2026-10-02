(() => {
  const root = document.documentElement;
  const themeKey = 'aster-static-theme';
  const paletteKey = 'aster-static-palette';
  const fixedPalette = root.dataset.paletteFixed || (/\/ExtJS\//i.test(location.pathname) ? 'rose' : '');
  const fixedMode = root.dataset.modeFixed || (fixedPalette ? 'light' : '');
  const palettes = ['ocean', 'rose', 'mint', 'violet', 'amber'];

  if (fixedPalette) {
    root.dataset.palette = fixedPalette;
    root.dataset.theme = fixedMode || 'light';
  } else {
    const savedTheme = localStorage.getItem(themeKey);
    const savedPalette = localStorage.getItem(paletteKey);
    if (fixedMode) root.dataset.theme = fixedMode;
    else if (savedTheme === 'dark' || savedTheme === 'light') root.dataset.theme = savedTheme;
    if (palettes.includes(savedPalette)) root.dataset.palette = savedPalette;
    if (!root.dataset.palette) root.dataset.palette = 'rose';
  }

  function current() {
    return root.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  window.AsterStatic = {
    toggleTheme() {
      if (fixedMode) return;
      const next = current() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;
      localStorage.setItem(themeKey, next);
      document.querySelectorAll('[data-theme-label]').forEach((el) => {
        el.textContent = next === 'dark' ? '浅色' : '深色';
      });
    },
    setPalette(name) {
      if (fixedPalette || !palettes.includes(name)) return;
      root.dataset.palette = name;
      localStorage.setItem(paletteKey, name);
      document.querySelectorAll('[data-palette-choice]').forEach((el) => {
        el.classList.toggle('active', el.dataset.paletteChoice === name);
      });
    },
    toast(message) {
      let toast = document.querySelector('.aster-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.className = 'aster-toast';
        Object.assign(toast.style, {
          position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)',
          zIndex: 9999, background: 'var(--text)', color: 'var(--surface)', padding: '10px 16px',
          borderRadius: '8px', boxShadow: 'var(--shadow-menu)', fontSize: '12px'
        });
        document.body.appendChild(toast);
      }
      toast.textContent = message;
      toast.hidden = false;
      clearTimeout(window.__asterToastTimer);
      window.__asterToastTimer = setTimeout(() => { toast.hidden = true; }, 1600);
    }
  };

  document.addEventListener('click', (event) => {
    const themeButton = event.target.closest('[data-theme-toggle]');
    if (themeButton) window.AsterStatic.toggleTheme();
    const mockButton = event.target.closest('[data-mock-action]');
    if (mockButton) window.AsterStatic.toast(mockButton.dataset.mockAction || '静态演示操作');
    const paletteButton = event.target.closest('[data-palette-choice]');
    if (paletteButton) window.AsterStatic.setPalette(paletteButton.dataset.paletteChoice);
  });

  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = current() === 'dark' ? '浅色' : '深色';
  });

  if (fixedMode) {
    document.querySelectorAll('[data-theme-toggle]').forEach((el) => el.remove());
  }

  if (!fixedPalette) {
    const dock = document.createElement('div');
    dock.className = 'palette-dock';
    dock.setAttribute('aria-label', '主题色切换');
    dock.innerHTML = palettes.map((name) => `<button type="button" data-palette-choice="${name}" title="${name}"></button>`).join('') + (fixedMode ? '' : '<button type="button" class="mode" data-theme-toggle>明暗</button>');
    document.body.appendChild(dock);
    window.AsterStatic.setPalette(root.dataset.palette || 'rose');
  }
})();
