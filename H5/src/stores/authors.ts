import { defineStore } from 'pinia';

import * as userApi from '@/api/modules/user';
import { registerUserCacheReset } from '@/utils/userCache';
import type { UserBriefDto } from '@/types/user';

/** 评论 / 回复 / 聊天消息这类只回 userId 的接口，作者昵称头像统一走批量接口缓存 */
const BATCH_LIMIT = 100;

export const useAuthorStore = defineStore('authors', {
  state: () => ({
    cache: {} as Record<string, UserBriefDto>,
  }),
  actions: {
    /** 收集未命中缓存的 ID 后一次性查库，不循环单条请求 */
    async ensure(ids: string[]) {
      const missing = [...new Set(ids)].filter((id) => id && !this.cache[id]);
      if (!missing.length) {
        return;
      }
      for (let start = 0; start < missing.length; start += BATCH_LIMIT) {
        const batch = missing.slice(start, start + BATCH_LIMIT);
        const users = await userApi.getUsersBatch(batch);
        for (const user of users) {
          this.cache[user.id] = user;
        }
      }
    },
    pick(id: string): UserBriefDto | undefined {
      return this.cache[id];
    },
    clear() {
      this.cache = {};
    },
  },
});

registerUserCacheReset(() => useAuthorStore().clear());
