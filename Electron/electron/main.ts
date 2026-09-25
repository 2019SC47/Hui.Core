import { app, nativeTheme, protocol, session } from 'electron';

import { registerIpcHandlers } from './ipc';
import { getConfig } from './store';
import { destroyTray, initTray, setTrayBadge } from './tray';
import { createMainWindow, markQuitting, registerRendererProtocol, showMainWindow } from './window';

// 必须在 app ready 前声明：打包态渲染进程从 aster://app 加载，据此获得稳定 origin
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'aster',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

function bootstrap(): void {
  app.setAppUserModelId('com.pems.aster.electron');

  const config = getConfig();
  nativeTheme.themeSource = config.theme.isDark ? 'dark' : 'light';

  registerRendererProtocol();
  registerIpcHandlers();

  // 系统权限默认关闭，仅放行通知与剪贴板写入
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'notifications' || permission === 'clipboard-sanitized-write');
  });

  app.setLoginItemSettings({ openAtLogin: config.behavior.startAtLogin });

  createMainWindow();
  initTray();
  setTrayBadge(0);

  app.on('activate', () => showMainWindow());
}

if (!app.requestSingleInstanceLock()) {
  // 单实例：第二次启动直接唤起已有窗口
  app.quit();
} else {
  app.on('second-instance', () => showMainWindow());

  app.on('before-quit', () => markQuitting());
  app.on('will-quit', () => destroyTray());

  app.on('window-all-closed', () => {
    // 关闭到托盘时窗口只是隐藏，不会走到这里；真正关闭窗口即退出（macOS 保留在 Dock）
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  void app.whenReady().then(bootstrap);
}
