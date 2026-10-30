import { defineStore } from 'pinia';

import * as authApi from '@/api/modules/auth';
import type { TokenDto } from '@/api/modules/auth';
import { getProfile } from '@/api/modules/user';
import { getMemberProfile } from '@/api/modules/member';
import { getFollowStats } from '@/api/modules/social';
import type { UserProfileDto } from '@/types/user';
import type { MemberProfileDto } from '@/types/member';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { clearUserCache } from '@/utils/userCache';

// 资源前缀对齐 Core 最新约定（aster），见 agents交流/20260925-123027
const TOKEN_KEY = 'aster:token';
const REFRESH_TOKEN_KEY = 'aster:refresh-token';
const REFRESH_EXPIRES_AT_KEY = 'aster:refresh-expires-at';
const USER_ID_KEY = 'aster:user-id';
const ACCOUNT_KEY = 'aster:account';
const AVATAR_KEY = 'aster:avatar';
const NICKNAME_KEY = 'aster:nickname';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    // 会话代数：登录成功与 reset 时递增，请求层据此丢弃上一个账号的在途响应
    sessionGeneration: 0,
    token: localStorage.getItem(TOKEN_KEY) ?? '',
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY) ?? '',
    refreshTokenExpiresAt: localStorage.getItem(REFRESH_EXPIRES_AT_KEY) ?? '',
    userId: localStorage.getItem(USER_ID_KEY) ?? '',
    account: localStorage.getItem(ACCOUNT_KEY) ?? '',
    avatar: localStorage.getItem(AVATAR_KEY) ?? '',
    nickname: localStorage.getItem(NICKNAME_KEY) ?? '',
    profile: null as UserProfileDto | null,
    member: null as MemberProfileDto | null,
    growthLevel: 1,
    isVip: false,
    vipType: '',
    followingCount: 0,
    followerCount: 0,
    dynamicCount: 0,
    coins: 0,
    bCoins: 0,
  }),
  getters: {
    isLogin: (state) => state.token !== '',
    displayAvatar: (state) => {
      if (state.avatar) {
        return state.avatar;
      }
      return DEFAULT_AVATAR;
    },
    displayName: (state) => {
      return state.nickname || state.profile?.nickname || state.profile?.name || state.account || 'PEMS用户';
    },
  },
  actions: {
    /** 新会话落地：代数递增后上一个账号发出的请求返回时会被请求层丢弃 */
    beginSession() {
      this.sessionGeneration += 1;
      clearUserCache();
    },
    async login(account: string, password: string) {
      const token = await authApi.login(account, password);
      this.beginSession();
      this.applyToken(token);
      this.account = account;
      localStorage.setItem(ACCOUNT_KEY, account);
      await this.fetchUserInfo();
    },
    async register(loginName: string, password: string, nickname: string) {
      const token = await authApi.register({
        loginName,
        password,
        nickname: nickname.trim() || undefined,
      });
      this.beginSession();
      this.applyToken(token);
      this.account = loginName;
      if (nickname.trim()) {
        this.nickname = nickname.trim();
        localStorage.setItem(NICKNAME_KEY, this.nickname);
      }
      localStorage.setItem(ACCOUNT_KEY, loginName);
      await this.fetchUserInfo();
    },
    async refreshTokens(): Promise<boolean> {
      if (!this.refreshToken) {
        return false;
      }
      try {
        const token = await authApi.refresh(this.refreshToken);
        this.applyToken(token);
        return true;
      } catch {
        return false;
      }
    },
    applyToken(token: TokenDto) {
      this.token = token.accessToken;
      this.refreshToken = token.refreshToken;
      this.refreshTokenExpiresAt = token.refreshTokenExpiresAt;
      this.userId = token.userId;
      localStorage.setItem(TOKEN_KEY, token.accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, token.refreshToken);
      localStorage.setItem(REFRESH_EXPIRES_AT_KEY, token.refreshTokenExpiresAt);
      localStorage.setItem(USER_ID_KEY, token.userId);
    },
    async fetchUserInfo() {
      if (!this.isLogin) return;
      try {
        const profile = await getProfile();
        this.profile = profile;
        if (profile.avatar) {
          this.avatar = profile.avatar;
          localStorage.setItem(AVATAR_KEY, profile.avatar);
        }
        if (profile.nickname || profile.name) {
          this.nickname = profile.nickname || profile.name || '';
          localStorage.setItem(NICKNAME_KEY, this.nickname);
        }
        if (profile.account) {
          this.account = profile.account;
          localStorage.setItem(ACCOUNT_KEY, profile.account);
        }
      } catch (err) {
        console.warn('获取用户资料失败:', err);
      }

      try {
        const member = await getMemberProfile();
        this.member = member;
        if (member) {
          this.growthLevel = member.growthLevel || 1;
          this.isVip = !!member.isSuper;
          this.vipType = this.isVip ? '年度超大会员' : '正式会员';
        }
      } catch {
        // 会员资料非核心
      }

      try {
        if (this.userId) {
          const stats = await getFollowStats(this.userId);
          this.followingCount = stats.followingCount ?? 0;
          this.followerCount = stats.followerCount ?? 0;
        }
      } catch {
        // 社交统计非核心
      }

      try {
        const { getMineVideos } = await import('@/api/modules/video');
        const videosRes = await getMineVideos({ pageIndex: 1, pageSize: 1 });
        this.dynamicCount = videosRes.totalCount ?? 0;
      } catch {
        // 投稿数量非核心
      }
    },
    async logout() {
      const refreshToken = this.refreshToken;
      try {
        if (refreshToken) {
          await authApi.logout(refreshToken);
        }
      } finally {
        this.reset();
      }
    },
    reset() {
      // 递增代数放在清空字段之前：在途请求回来时会被请求层判定为旧会话并静默丢弃
      this.sessionGeneration += 1;
      clearUserCache();
      this.token = '';
      this.refreshToken = '';
      this.refreshTokenExpiresAt = '';
      this.userId = '';
      this.account = '';
      this.avatar = '';
      this.nickname = '';
      this.profile = null;
      this.member = null;
      this.growthLevel = 1;
      this.isVip = false;
      this.vipType = '';
      this.followingCount = 0;
      this.followerCount = 0;
      this.dynamicCount = 0;
      this.coins = 0;
      this.bCoins = 0;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(REFRESH_EXPIRES_AT_KEY);
      localStorage.removeItem(USER_ID_KEY);
      localStorage.removeItem(ACCOUNT_KEY);
      localStorage.removeItem(AVATAR_KEY);
      localStorage.removeItem(NICKNAME_KEY);
    },
  },
});
