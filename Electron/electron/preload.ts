import { contextBridge, ipcRenderer } from 'electron';

import {
  IPC,
  type DesktopAppInfo,
  type DesktopAuthTokens,
  type DesktopBridge,
  type DesktopConfig,
  type DesktopConfigPatch,
  type DesktopDownloadInput,
  type DesktopDownloadProgress,
  type DesktopDownloadResult,
  type DesktopNotificationInput,
  type DesktopPlatform,
  type DesktopUpdateState,
} from '../shared/bridge';

/** 渲染进程唯一系统入口，只暴露 shared/bridge.ts 契约中的能力 */
const bridge: DesktopBridge = {
  platform: process.platform as DesktopPlatform,
  window: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    toggleMaximize: () => ipcRenderer.send(IPC.windowToggleMaximize),
    close: () => ipcRenderer.send(IPC.windowClose),
    show: () => ipcRenderer.send(IPC.windowShow),
    hide: () => ipcRenderer.send(IPC.windowHide),
    isMaximized: () => ipcRenderer.invoke(IPC.windowIsMaximized) as Promise<boolean>,
    onStateChanged: (handler: (maximized: boolean) => void) => {
      const listener = (_event: unknown, maximized: boolean) => handler(maximized);
      ipcRenderer.on(IPC.windowStateChanged, listener);
      return () => ipcRenderer.removeListener(IPC.windowStateChanged, listener);
    },
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo) as Promise<DesktopAppInfo>,
    takeDeepLink: () => ipcRenderer.invoke(IPC.deepLinkTake) as Promise<string | null>,
    onDeepLink: (handler: (url: string) => void) => {
      const listener = (_event: unknown, url: string) => handler(url);
      ipcRenderer.on(IPC.deepLinkOpen, listener);
      return () => ipcRenderer.removeListener(IPC.deepLinkOpen, listener);
    },
  },
  config: {
    get: () => ipcRenderer.invoke(IPC.configGet) as Promise<DesktopConfig>,
    patch: (patch: DesktopConfigPatch) => ipcRenderer.invoke(IPC.configPatch, patch) as Promise<DesktopConfig>,
  },
  auth: {
    get: () => ipcRenderer.invoke(IPC.authGet) as Promise<DesktopAuthTokens | null>,
    save: (tokens: DesktopAuthTokens) => ipcRenderer.invoke(IPC.authSave, tokens) as Promise<void>,
    clear: () => ipcRenderer.invoke(IPC.authClear) as Promise<void>,
  },
  theme: {
    apply: (isDark: boolean) => ipcRenderer.invoke(IPC.themeApply, isDark) as Promise<void>,
  },
  system: {
    setAutoStart: (enabled: boolean) => ipcRenderer.invoke(IPC.loginItemSet, enabled) as Promise<void>,
    onResume: (handler: () => void) => {
      const listener = () => handler();
      ipcRenderer.on(IPC.systemResume, listener);
      return () => ipcRenderer.removeListener(IPC.systemResume, listener);
    },
  },
  shell: {
    openExternal: (url: string) => ipcRenderer.invoke(IPC.shellOpenExternal, url) as Promise<boolean>,
    showInFolder: (fullPath: string) => ipcRenderer.invoke(IPC.shellShowInFolder, fullPath) as Promise<void>,
  },
  file: {
    download: (input: DesktopDownloadInput) => ipcRenderer.invoke(IPC.fileDownload, input) as Promise<void>,
    cancelDownload: (id: string) => ipcRenderer.invoke(IPC.fileDownloadCancel, id) as Promise<void>,
    onProgress: (handler: (progress: DesktopDownloadProgress) => void) => {
      const listener = (_event: unknown, progress: DesktopDownloadProgress) => handler(progress);
      ipcRenderer.on(IPC.fileDownloadProgress, listener);
      return () => ipcRenderer.removeListener(IPC.fileDownloadProgress, listener);
    },
    onFinished: (handler: (result: DesktopDownloadResult) => void) => {
      const listener = (_event: unknown, result: DesktopDownloadResult) => handler(result);
      ipcRenderer.on(IPC.fileDownloadDone, listener);
      return () => ipcRenderer.removeListener(IPC.fileDownloadDone, listener);
    },
  },
  update: {
    check: () => ipcRenderer.invoke(IPC.updateCheck) as Promise<DesktopUpdateState>,
    install: () => ipcRenderer.invoke(IPC.updateInstall) as Promise<void>,
    onStateChanged: (handler: (state: DesktopUpdateState) => void) => {
      const listener = (_event: unknown, state: DesktopUpdateState) => handler(state);
      ipcRenderer.on(IPC.updateStateChanged, listener);
      return () => ipcRenderer.removeListener(IPC.updateStateChanged, listener);
    },
  },
  clipboard: {
    writeText: (text: string) => ipcRenderer.invoke(IPC.clipboardWriteText, text) as Promise<void>,
    readImage: () => ipcRenderer.invoke(IPC.clipboardReadImage) as Promise<string | null>,
    writeImage: (dataUrl: string) => ipcRenderer.invoke(IPC.clipboardWriteImage, dataUrl) as Promise<boolean>,
  },
  dialog: {
    selectDirectory: (title?: string) => ipcRenderer.invoke(IPC.dialogSelectDirectory, title) as Promise<string | null>,
    selectFile: (title?: string) => ipcRenderer.invoke(IPC.dialogSelectFile, title) as Promise<string | null>,
  },
  notification: {
    show: (input: DesktopNotificationInput) => ipcRenderer.invoke(IPC.notificationShow, input) as Promise<void>,
    onClicked: (handler: () => void) => {
      const listener = () => handler();
      ipcRenderer.on(IPC.notificationClicked, listener);
      return () => ipcRenderer.removeListener(IPC.notificationClicked, listener);
    },
  },
  tray: {
    setBadge: (count: number) => ipcRenderer.invoke(IPC.traySetBadge, count) as Promise<void>,
  },
};

contextBridge.exposeInMainWorld('aster', bridge);
