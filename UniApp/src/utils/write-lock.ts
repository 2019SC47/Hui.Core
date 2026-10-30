/**
 * 写操作在途锁：同一个 key 的请求未结束前，后续触发直接忽略。
 * 锁覆盖整个请求周期，失败也必须在 finally 释放，避免弱网后按钮永久不可用。
 */
export function createWriteLock() {
  const pending = new Set<string>();

  async function run(key: string, task: () => Promise<void>): Promise<boolean> {
    if (pending.has(key)) {
      return false;
    }

    pending.add(key);
    try {
      await task();
      return true;
    } finally {
      pending.delete(key);
    }
  }

  return { run };
}
