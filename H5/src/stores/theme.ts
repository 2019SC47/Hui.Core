import { defineStore } from 'pinia';

/** dark / light 为固定主题；system 跟随系统偏好 */
export type ThemeMode = 'dark' | 'light' | 'system';

// 与 index.html 的内联引导脚本共用同一 Key，改这里必须同步改 index.html
const THEME_KEY = 'aster:h5-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
/** 移动端浏览器外壳色，与 global.css 的 --h5-bg 对应 */
const CHROME_COLOR: Record<'dark' | 'light', string> = { dark: '#0f1318', light: '#f4f5f7' };

function readMode(): ThemeMode {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
}

function applyTheme(resolved: 'dark' | 'light') {
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = CHROME_COLOR[resolved];
  }
}

export const useThemeStore = defineStore('theme', {
  state: () => ({
    mode: readMode(),
    systemDark: window.matchMedia(DARK_QUERY).matches,
  }),
  getters: {
    /** 实际生效主题：system 时取系统偏好 */
    resolved(state): 'dark' | 'light' {
      if (state.mode === 'system') {
        return state.systemDark ? 'dark' : 'light';
      }
      return state.mode;
    },
    /** 外观选项文案，设置面板与页面展示共用 */
    modeLabels(): { value: ThemeMode; label: string }[] {
      return [
        { value: 'dark', label: '深色' },
        { value: 'light', label: '浅色' },
        { value: 'system', label: '跟随系统' },
      ];
    },
  },
  actions: {
    setMode(mode: ThemeMode) {
      this.mode = mode;
      localStorage.setItem(THEME_KEY, mode);
      applyTheme(this.resolved);
    },
    /** 启动时调用一次：写入生效主题并订阅系统偏好变化 */
    init() {
      applyTheme(this.resolved);
      window.matchMedia(DARK_QUERY).addEventListener('change', (event) => {
        this.systemDark = event.matches;
        if (this.mode === 'system') {
          applyTheme(this.resolved);
        }
      });
    },
  },
});
