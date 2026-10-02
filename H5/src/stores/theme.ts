import { defineStore } from 'pinia';

/** dark / light 为固定主题；system 跟随系统偏好 */
export type ThemeMode = 'dark' | 'light' | 'system';

/** 强调色档位：与 global.css 的 [data-accent] 令牌一一对应 */
export type AccentKey = 'pink' | 'blue' | 'green' | 'purple' | 'amber' | 'teal';

// 与 index.html 的内联引导脚本共用同一 Key，改这里必须同步改 index.html
const THEME_KEY = 'aster:h5-theme';
const ACCENT_KEY = 'aster:h5-accent';
const DARK_QUERY = '(prefers-color-scheme: dark)';
/** 移动端浏览器外壳色，与 global.css 的 --h5-bg 对应 */
const CHROME_COLOR: Record<'dark' | 'light', string> = { dark: '#0f1318', light: '#f4f5f7' };

const ACCENT_KEYS: AccentKey[] = ['pink', 'blue', 'green', 'purple', 'amber', 'teal'];

/** 主题色选项：swatch 取深色档位，浅深两种主题下都能看清 */
const ACCENTS: { value: AccentKey; label: string; swatch: string }[] = [
  { value: 'pink', label: '珊瑚粉', swatch: '#fb7299' },
  { value: 'blue', label: '晴空蓝', swatch: '#3b82f6' },
  { value: 'green', label: '青草绿', swatch: '#22c55e' },
  { value: 'purple', label: '薰衣紫', swatch: '#8b5cf6' },
  { value: 'amber', label: '暖阳橙', swatch: '#f59e0b' },
  { value: 'teal', label: '松石青', swatch: '#14b8a6' },
];

function readMode(): ThemeMode {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
}

function readAccent(): AccentKey {
  const saved = localStorage.getItem(ACCENT_KEY) as AccentKey | null;
  return saved && ACCENT_KEYS.includes(saved) ? saved : 'pink';
}

function applyTheme(resolved: 'dark' | 'light') {
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) {
    meta.content = CHROME_COLOR[resolved];
  }
}

function applyAccent(accent: AccentKey) {
  document.documentElement.setAttribute('data-accent', accent);
}

export const useThemeStore = defineStore('theme', {
  state: () => ({
    mode: readMode(),
    accent: readAccent(),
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
    /** 外观模式文案，设置面板与页面展示共用 */
    modeLabels(): { value: ThemeMode; label: string }[] {
      return [
        { value: 'dark', label: '深色' },
        { value: 'light', label: '浅色' },
        { value: 'system', label: '跟随系统' },
      ];
    },
    /** 主题色选项，设置面板与页面展示共用 */
    accentOptions(): { value: AccentKey; label: string; swatch: string }[] {
      return ACCENTS;
    },
    /** 当前主题色文案 */
    accentLabel(state): string {
      return ACCENTS.find((item) => item.value === state.accent)?.label ?? '珊瑚粉';
    },
  },
  actions: {
    setMode(mode: ThemeMode) {
      this.mode = mode;
      localStorage.setItem(THEME_KEY, mode);
      applyTheme(this.resolved);
    },
    setAccent(accent: AccentKey) {
      this.accent = accent;
      localStorage.setItem(ACCENT_KEY, accent);
      applyAccent(accent);
    },
    /** 启动时调用一次：写入生效主题与主题色，并订阅系统偏好变化 */
    init() {
      applyTheme(this.resolved);
      applyAccent(this.accent);
      window.matchMedia(DARK_QUERY).addEventListener('change', (event) => {
        this.systemDark = event.matches;
        if (this.mode === 'system') {
          applyTheme(this.resolved);
        }
      });
    },
  },
});
