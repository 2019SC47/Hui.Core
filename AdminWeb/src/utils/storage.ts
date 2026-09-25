const PREFIX = 'pems_'

export const storage = {
  get<T>(key: string, defaultValue?: T): T | undefined {
    const raw = localStorage.getItem(`${PREFIX}${key}`)
    if (!raw) return defaultValue
    try {
      return JSON.parse(raw) as T
    } catch {
      return (raw as unknown) as T
    }
  },

  set<T>(key: string, value: T): void {
    if (value === undefined || value === null) {
      this.remove(key)
      return
    }
    const raw = typeof value === 'string' ? value : JSON.stringify(value)
    localStorage.setItem(`${PREFIX}${key}`, raw)
  },

  remove(key: string): void {
    localStorage.removeItem(`${PREFIX}${key}`)
  },

  clear(): void {
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && key.startsWith(PREFIX)) {
        keysToRemove.push(key)
      }
    }
    keysToRemove.forEach(k => localStorage.removeItem(k))
  }
}
