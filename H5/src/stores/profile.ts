import { defineStore } from 'pinia';

import * as userApi from '@/api/modules/user';
import type { UserProfileDto } from '@/types/user';
import { registerUserCacheReset } from '@/utils/userCache';

export const useProfileStore = defineStore('profile', {
  state: () => ({
    profile: null as UserProfileDto | null,
  }),
  actions: {
    async load(force = false) {
      if (this.profile && !force) {
        return;
      }
      this.profile = await userApi.getProfile();
    },
    clear() {
      this.profile = null;
    },
  },
});

// 换号后 load() 会直接命中 null 重新拉取，不会把上一个账号的资料当成自己的
registerUserCacheReset(() => useProfileStore().clear());
