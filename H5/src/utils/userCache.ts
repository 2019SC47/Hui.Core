/**
 * 换号时的用户级缓存清理登记表。
 * 持有账号数据的 store 在模块加载时登记自己的清空方法，
 * auth.reset() 是唯一入口：主动退出、401 失效、注销账号都汇到这里。
 */

type UserCacheReset = () => void;

const resets = new Set<UserCacheReset>();

export function registerUserCacheReset(reset: UserCacheReset): void {
  resets.add(reset);
}

export function resetUserCaches(): void {
  resets.forEach((reset) => reset());
}
