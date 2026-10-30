export type ShareErrorKind =
  | 'network'
  | 'busy'
  | 'service'
  | 'invalid'
  | 'contentGone'
  | 'targetGone'
  | 'unknown';

export interface ShareErrorState {
  kind: ShareErrorKind;
  title: string;
  description: string;
}

/** 分享是否已过期；无效日期按未过期处理，避免把后端数据问题误报成过期 */
export function isShareExpired(expiresAt?: string | null, now = Date.now()): boolean {
  if (!expiresAt) return false;
  const expiresTime = new Date(expiresAt).getTime();
  return Number.isFinite(expiresTime) && expiresTime <= now;
}

/** 提取码只允许 Token 字符，粘贴半截链接或带中文时在本地就拦下 */
export function isShareTokenLike(token: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(token);
}

function readBusinessMessage(error: unknown): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data || typeof data !== 'object') return '';
  const record = data as Record<string, unknown>;
  if (typeof record.msg === 'string') return record.msg;
  const inner = record.error as Record<string, unknown> | undefined;
  if (inner && typeof inner.message === 'string') return inner.message;
  return typeof record.message === 'string' ? record.message : '';
}

/**
 * 公开分享的 403 同时覆盖已过期、已取消和提取码错误，Core 不区分是有意的隐私边界，
 * 客户端只能按业务消息拆出“内容被删/目录文件不存在”，其余统一归为分享不可用。
 */
export function describeShareError(error: unknown): ShareErrorState {
  const status = (error as { response?: { status?: number } })?.response?.status;
  const message = readBusinessMessage(error);

  if (message.includes('内容已不存在')) {
    return {
      kind: 'contentGone',
      title: '分享内容已被删除',
      description: '分享的文件或目录已不存在，请联系分享人确认后重新获取。',
    };
  }
  if (message.includes('目录不存在') || message.includes('文件不存在')) {
    return {
      kind: 'targetGone',
      title: '目录或文件已不存在',
      description: '该目录或文件可能已被分享人删除，请返回上一级重新选择。',
    };
  }
  if (status === 429) {
    return { kind: 'busy', title: '访问过于频繁', description: '请稍等片刻后重新加载。' };
  }
  if (status !== undefined && status >= 500) {
    return { kind: 'service', title: '服务暂时不可用', description: '请稍后重新加载，问题持续时可联系管理员。' };
  }
  if (status === 403 || status === 404) {
    return {
      kind: 'invalid',
      title: '分享已失效或已过期',
      description: '链接可能已过期、已被取消分享，或提取码不正确。请向分享人确认后重新输入。',
    };
  }
  if (!status) {
    return { kind: 'network', title: '网络连接中断', description: '请检查网络后重新加载。' };
  }
  return { kind: 'unknown', title: '暂时无法访问该分享', description: '请稍后重新加载；问题持续时可联系管理员。' };
}
