import { defineStore } from 'pinia';

import type { DesktopAppInfo } from '@shared/bridge';
import {
  appInfo as readAppInfo,
  applyNativeTheme,
  setAutoStart as applyAutoStart,
  loadConfig,
  patchConfig,
} from '@/platform/desktop';
import { DEFAULT_PRIMARY, applyDarkMode, applyThemeColor } from '@/utils/theme';

interface AppState {
  ready: boolean;
  isDark: boolean;
  primary: string;
  /** Core 源地址（如 http://localhost:5000），打包态使用 */
  apiOrigin: string;
  lastAccount: string;
  /** 下载默认目录，空表示每次下载都弹保存对话框 */
  downloadDir: string;
  closeToTray: boolean;
  startAtLogin: boolean;
  notifications: boolean;
  info: DesktopAppInfo | null;
}

export const useAppStore = defineStore('app', {
  state: (): AppState => ({
    ready: false,
    isDark: false,
    primary: DEFAULT_PRIMARY,
    apiOrigin: '',
    lastAccount: '',
    downloadDir: '',
    closeToTray: true,
    startAtLogin: false,
    notifications: true,
    info: null,
  }),
  actions: {
    /** 启动时读取本地配置并应用主题，必须在挂载前完成，避免闪白 */
    async init() {
      const config = await loadConfig();
      this.isDark = config.theme.isDark;
      this.primary = config.theme.primary || DEFAULT_PRIMARY;
      this.apiOrigin = config.apiOrigin;
      this.lastAccount = config.lastAccount;
      this.downloadDir = config.downloadDir;
      this.closeToTray = config.behavior.closeToTray;
      this.startAtLogin = config.behavior.startAtLogin;
      this.notifications = config.behavior.notifications;
      this.applyTheme();
      this.info = await readAppInfo();
      this.ready = true;
    },
    applyTheme() {
      applyDarkMode(this.isDark);
      applyThemeColor(this.primary, this.isDark);
    },
    async toggleDark() {
      this.isDark = !this.isDark;
      this.applyTheme();
      // 主进程据此同步原生主题与标题栏底色
      await applyNativeTheme(this.isDark);
      await patchConfig({ theme: { isDark: this.isDark } });
    },
    async setPrimary(primary: string) {
      this.primary = primary;
      this.applyTheme();
      await patchConfig({ theme: { primary } });
    },
    async setApiOrigin(apiOrigin: string) {
      this.apiOrigin = apiOrigin;
      await patchConfig({ apiOrigin });
    },
    async setDownloadDir(downloadDir: string) {
      this.downloadDir = downloadDir;
      await patchConfig({ downloadDir });
    },
    async setCloseToTray(closeToTray: boolean) {
      this.closeToTray = closeToTray;
      await patchConfig({ behavior: { closeToTray } });
    },
    async setNotifications(notifications: boolean) {
      this.notifications = notifications;
      await patchConfig({ behavior: { notifications } });
    },
    async setAutoStart(startAtLogin: boolean) {
      this.startAtLogin = startAtLogin;
      await applyAutoStart(startAtLogin);
    },
    async rememberAccount(account: string) {
      this.lastAccount = account;
      await patchConfig({ lastAccount: account });
    },
  },
});
