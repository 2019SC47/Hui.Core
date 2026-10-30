import { powerMonitor } from 'electron';

import { IPC } from '../shared/bridge';
import { getMainWindow } from './window';

/**
 * 睡眠期间 Access Token 会过期、SignalR 组会丢失，主进程只在系统恢复时通知界面，
 * 续期与重连由渲染进程决定，避免窗口尚未就绪或已退出登录时空跑。
 */
export function registerPowerHandlers(): void {
  powerMonitor.on('resume', () => {
    const window = getMainWindow();
    if (window && !window.isDestroyed()) {
      window.webContents.send(IPC.systemResume);
    }
  });
}
