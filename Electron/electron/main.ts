import { app, nativeTheme, protocol, session } from 'electron';

import {
  consumeStartupDeepLink,
  deliverDeepLink,
  isDeepLink,
  registerProtocolClient,
} from './deepLink';
import { registerDownloadHandlers } from './download';
import { registerIpcHandlers } from './ipc';
import { registerPowerHandlers } from './power';
import { getConfig } from './store';
import { destroyTray, initTray, setTrayBadge } from './tray';
import { registerGlobalShortcuts, unregisterGlobalShortcuts } from './shortcut';
import { registerUpdater } from './update';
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

  registerProtocolClient();
  consumeStartupDeepLink(process.argv);
  registerRendererProtocol();
  registerIpcHandlers();
  registerDownloadHandlers();
  registerPowerHandlers();
  registerGlobalShortcuts();
  registerUpdater();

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
  app.on('second-instance', (_event, argv) => {
    const open = () => {
      const link = argv.find(isDeepLink);
      if (link) {
        deliverDeepLink(link);
      }
      showMainWindow();
    };
    // 首次启动尚未 ready 时第二个实例可能先到，此时创建窗口会直接抛错
    if (app.isReady()) {
      open();
    } else {
      void app.whenReady().then(open);
    }
  });

  // macOS 深链通过 open-url 回调进入
  app.on('open-url', (_event, url) => {
    if (isDeepLink(url)) {
      deliverDeepLink(url);
    }
  });

  app.on('before-quit', () => markQuitting());
  app.on('will-quit', () => {
    unregisterGlobalShortcuts();
    destroyTray();
  });

  app.on('window-all-closed', () => {
    // 关闭到托盘时窗口只是隐藏，不会走到这里；真正关闭窗口即退出（macOS 保留在 Dock）
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  void app.whenReady().then(bootstrap);
}
