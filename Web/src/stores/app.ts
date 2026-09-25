import { defineStore } from 'pinia';

import { applyDarkMode, applyThemeColor, DEFAULT_PRIMARY } from '@/utils/theme';

const STORAGE_KEY = 'aster:theme';

interface ThemeState {
  isDark: boolean;
  primary: string;
}

function loadPersisted(): ThemeState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeState>;
      return {
        isDark: parsed.isDark === true,
        primary: typeof parsed.primary === 'string' ? parsed.primary : DEFAULT_PRIMARY,
      };
    }
  } catch {
    // 存储损坏时回退默认主题
  }
  return { isDark: false, primary: DEFAULT_PRIMARY };
}

export const useAppStore = defineStore('app', {
  state: (): ThemeState => loadPersisted(),
  actions: {
    apply() {
      applyDarkMode(this.isDark);
      applyThemeColor(this.primary, this.isDark);
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ isDark: this.isDark, primary: this.primary }));
    },
    toggleDark() {
      this.isDark = !this.isDark;
      this.apply();
    },
    setPrimary(primary: string) {
      this.primary = primary;
      this.apply();
    },
  },
});
