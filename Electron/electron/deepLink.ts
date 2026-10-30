import { app } from 'electron';

import { IPC } from '../shared/bridge';
import { getMainWindow } from './window';

/** 深链协议：aster://app 是渲染进程自身地址，其余路径视为外部唤起 */
const DEEP_LINK_PREFIX = 'aster://';

let pending: string | null = null;

export function isDeepLink(value: string): boolean {
  return value.startsWith(DEEP_LINK_PREFIX) && !value.startsWith('aster://app');
}

/**
 * 注册协议并接管启动参数：
 * macOS 走 open-url，Windows / Linux 冷启动读 argv，热启动读 second-instance。
 */
export function registerProtocolClient(): void {
  if (process.defaultApp) {
    // 开发态（electron .）需要带上脚本路径才能正确写注册表
    app.setAsDefaultProtocolClient('aster', process.execPath, [process.argv[1] ?? '']);
    return;
  }
  app.setAsDefaultProtocolClient('aster');
}

export function consumeStartupDeepLink(argv: string[]): void {
  const link = argv.find(isDeepLink);
  if (link) {
    pending = link;
  }
}

export function takeDeepLink(): string | null {
  const link = pending;
  pending = null;
  return link;
}

/**
 * 运行期唤起：窗口存在时通知渲染进程，但链接必须先缓存。
 * 渲染进程可能还停在登录页、尚未注册监听，只发事件会让深链在登录前永久丢失。
 */
export function deliverDeepLink(url: string): void {
  pending = url;
  const window = getMainWindow();
  if (window && !window.isDestroyed()) {
    window.webContents.send(IPC.deepLinkOpen, url);
  }
}
