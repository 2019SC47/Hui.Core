import { useAppStore } from '@/stores/app';

/**
 * 开发态走 Vite 代理（相对路径，无 CORS）；打包态没有代理，
 * 接口地址取桌面配置的 Core 源地址，渲染进程 origin 为 aster://app。
 */
const PROXY_BASE = import.meta.env.VITE_API_BASE;

export function apiBase(): string {
  if (PROXY_BASE) {
    return PROXY_BASE;
  }
  return `${useAppStore().apiOrigin}/api`;
}

export function hubUrl(): string {
  if (PROXY_BASE) {
    return '/hubs/chat';
  }
  return `${useAppStore().apiOrigin}/hubs/chat`;
}

export function normalizeApiOrigin(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return '';
  }
  return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}
