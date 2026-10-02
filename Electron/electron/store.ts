import { app, safeStorage } from 'electron';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type {
  DesktopAuthTokens,
  DesktopBehaviorConfig,
  DesktopConfig,
  DesktopConfigPatch,
  DesktopThemeConfig,
  DesktopWindowConfig,
} from '../shared/bridge';

const CONFIG_FILE = 'aster-desktop.json';
const SECRET_FILE = 'aster-desktop.secrets.json';

const DEFAULT_THEME: DesktopThemeConfig = { isDark: false, primary: '#fb7299' };
const DEFAULT_WINDOW: DesktopWindowConfig = {
  width: 1280,
  height: 820,
  x: null,
  y: null,
  maximized: false,
};
const DEFAULT_BEHAVIOR: DesktopBehaviorConfig = {
  closeToTray: true,
  startAtLogin: false,
  notifications: true,
};

function defaultConfig(): DesktopConfig {
  return {
    apiOrigin: process.env.ASTER_DEFAULT_API_ORIGIN || 'http://localhost:5000',
    lastAccount: '',
    downloadDir: '',
    theme: { ...DEFAULT_THEME },
    window: { ...DEFAULT_WINDOW },
    behavior: { ...DEFAULT_BEHAVIOR },
  };
}

function configPath(): string {
  return path.join(app.getPath('userData'), CONFIG_FILE);
}

function secretPath(): string {
  return path.join(app.getPath('userData'), SECRET_FILE);
}

function readJson<T>(file: string): Partial<T> | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Partial<T>;
  } catch {
    // 首次启动或文件损坏时回退默认值；展示与偏好配置均可重建，不阻塞启动
    return null;
  }
}

/** 先写临时文件再改名，避免进程被杀时留下半截 JSON */
function writeJson(file: string, value: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmpFile = `${file}.tmp`;
  writeFileSync(tmpFile, JSON.stringify(value, null, 2), 'utf8');
  renameSync(tmpFile, file);
}

let cached: DesktopConfig | null = null;

/** 局部补丁合并写盘；只接受已知字段，避免渲染进程写入任意键 */
export function patchConfig(patch: DesktopConfigPatch): DesktopConfig {
  const current = getConfig();
  const next: DesktopConfig = {
    apiOrigin: typeof patch.apiOrigin === 'string' && patch.apiOrigin ? patch.apiOrigin.replace(/\/+$/, '') : current.apiOrigin,
    lastAccount: typeof patch.lastAccount === 'string' ? patch.lastAccount : current.lastAccount,
    downloadDir: typeof patch.downloadDir === 'string' ? patch.downloadDir : current.downloadDir,
    theme: { ...current.theme, ...patch.theme },
    window: { ...current.window, ...patch.window },
    behavior: { ...current.behavior, ...patch.behavior },
  };
  cached = next;
  writeJson(configPath(), next);
  return next;
}

export function getConfig(): DesktopConfig {
  if (cached) {
    return cached;
  }
  const stored = readJson<DesktopConfig>(configPath());
  const fallback = defaultConfig();
  cached = {
    apiOrigin: stored?.apiOrigin || fallback.apiOrigin,
    lastAccount: stored?.lastAccount ?? fallback.lastAccount,
    downloadDir: stored?.downloadDir ?? fallback.downloadDir,
    theme: { ...fallback.theme, ...stored?.theme },
    window: { ...fallback.window, ...stored?.window },
    behavior: { ...fallback.behavior, ...stored?.behavior },
  };
  return cached;
}

function encrypt(value: string): string {
  if (!safeStorage.isEncryptionAvailable()) {
    return value;
  }
  return `enc:${safeStorage.encryptString(value).toString('base64')}`;
}

function decrypt(value: string): string {
  if (!value.startsWith('enc:')) {
    return value;
  }
  try {
    return safeStorage.decryptString(Buffer.from(value.slice(4), 'base64'));
  } catch {
    // 换机或密钥变化后解密失败，按未登录处理
    return '';
  }
}

/** 系统加密不可用时的进程内兜底：token 只活在本进程内存，重启后重新登录 */
let memoryAuth: DesktopAuthTokens | null = null;

/** Access / Refresh Token 用系统密钥加密后落盘，不写进普通配置 */
export function readAuth(): DesktopAuthTokens | null {
  if (!safeStorage.isEncryptionAvailable()) {
    return memoryAuth;
  }
  const stored = readJson<Record<keyof DesktopAuthTokens, string>>(secretPath());
  if (!stored?.token) {
    return null;
  }
  const token = decrypt(stored.token);
  if (!token) {
    return null;
  }
  return {
    token,
    refreshToken: stored.refreshToken ? decrypt(stored.refreshToken) : '',
    refreshTokenExpiresAt: stored.refreshTokenExpiresAt ? decrypt(stored.refreshTokenExpiresAt) : '',
    userId: stored.userId ? decrypt(stored.userId) : '',
    account: stored.account ? decrypt(stored.account) : '',
  };
}

export function writeAuth(tokens: DesktopAuthTokens | null): void {
  memoryAuth = null;
  if (!tokens || !tokens.token) {
    writeJson(secretPath(), {});
    return;
  }
  if (!safeStorage.isEncryptionAvailable()) {
    // 明文落盘等于把长期凭据写进普通文件，宁可只存内存并让用户重启后重新登录
    try {
      // 清掉旧版本可能残留的明文或失效密文
      writeJson(secretPath(), {});
    } catch {
      // 清理失败不阻断本次会话，登录态仍在内存可用
    }
    memoryAuth = tokens;
    return;
  }
  writeJson(secretPath(), {
    token: encrypt(tokens.token),
    refreshToken: encrypt(tokens.refreshToken ?? ''),
    refreshTokenExpiresAt: encrypt(tokens.refreshTokenExpiresAt ?? ''),
    userId: encrypt(tokens.userId ?? ''),
    account: encrypt(tokens.account ?? ''),
  });
}
