import { defineStore } from 'pinia';

import * as userApi from '@/api/modules/user';
import type { UserProfileDto } from '@/types/user';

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
