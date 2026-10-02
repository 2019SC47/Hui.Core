import { globalShortcut } from 'electron';
import { toggleMainWindow } from './window';

// D2 全局快捷键：只在应用存活期间占用系统按键，will-quit 统一注销。
// 仅做主窗口唤起/隐藏切换，不拦截媒体键等高频系统组合。
const SHORTCUTS: Array<{ accelerator: string; handler: () => void }> = [];

export function registerGlobalShortcuts(): void {
  SHORTCUTS.push({
    accelerator: 'CommandOrControl+Alt+H',
    handler: () => toggleMainWindow(),
  });

  for (const { accelerator, handler } of SHORTCUTS) {
    if (!globalShortcut.register(accelerator, handler)) {
      // 注册失败（与其他应用占用冲突）只降级为不可用，不阻断启动
      console.warn(`[Shortcut] 注册失败（可能被占用）: ${accelerator}`);
    }
  }
}

export function unregisterGlobalShortcuts(): void {
  globalShortcut.unregisterAll();
  SHORTCUTS.length = 0;
}
