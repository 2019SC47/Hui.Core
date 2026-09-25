export function readStorage<T>(key: string, defaultValue: T): T {
  const raw = uni.getStorageSync(key);
  if (raw === '' || raw === null || raw === undefined) {
    return defaultValue;
  }

  return raw as T;
}

export function writeStorage(key: string, value: string): void {
  uni.setStorageSync(key, value);
}

export function removeStorage(key: string): void {
  uni.removeStorageSync(key);
}
