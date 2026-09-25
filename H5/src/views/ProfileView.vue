<script setup lang="ts">
import { showConfirmDialog, showToast } from 'vant';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useAuthStore } from '@/stores/auth';
import { useProfileStore } from '@/stores/profile';

const router = useRouter();
const auth = useAuthStore();
const profileStore = useProfileStore();

const loading = ref(false);
const error = ref(false);

const profile = computed(() => profileStore.profile);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    await profileStore.load(true);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function onLogout() {
  try {
    await showConfirmDialog({
      title: '退出登录',
      message: '退出后需要重新登录才能使用。',
      confirmButtonText: '退出',
      confirmButtonColor: '#ee0a24',
    });
  } catch {
    return;
  }
  await auth.logout();
  profileStore.clear();
  showToast('已退出登录');
  await router.replace({ name: 'login' });
}
</script>

<template>
  <div class="profile-page">
    <header class="cover cover--slim">
      <div class="page-head">
        <h1 class="page-title">我的</h1>
      </div>
    </header>

    <StateBlock :loading="loading" :error="error" :empty="!profile" @retry="load">
      <template v-if="profile">
        <section class="sheet profile-sheet">
          <van-image
            v-if="profile.avatar"
            class="avatar-ring"
            round
            width="56"
            height="56"
            :src="profile.avatar"
            fit="cover"
          />
          <div v-else class="avatar-fb avatar-ring profile-avatar-fallback">
            {{ (profile.nickname || profile.account).slice(0, 1) }}
          </div>
          <div class="profile-names">
            <p class="profile-nickname">{{ profile.nickname || profile.account }}</p>
            <span class="chip profile-account">@{{ profile.account }}</span>
          </div>
        </section>

        <div class="profile-content">
          <h2 class="section-head">账号信息</h2>
          <div class="row-list">
            <div class="row">
              <div class="row__main">
                <p class="row__title">用户名</p>
              </div>
              <span class="row__aside">{{ profile.name || '未设置' }}</span>
            </div>
            <div class="row">
              <div class="row__main">
                <p class="row__title">个性签名</p>
                <p class="row__desc">{{ profile.bio || '还没有签名' }}</p>
              </div>
            </div>
            <div class="row">
              <div class="row__main">
                <p class="row__title">语言</p>
              </div>
              <span class="row__aside">{{ profile.language || '默认' }}</span>
            </div>
          </div>

          <h2 class="section-head profile-next">我的内容</h2>
          <div class="row-list">
            <router-link
              class="row"
              :to="{ name: 'user-home', params: { userId: profile.userId } }"
            >
              <van-icon name="manager-o" size="20" class="row-icon" />
              <div class="row__main">
                <p class="row__title">个人主页</p>
                <p class="row__desc">查看我发布的动态与主题</p>
              </div>
              <van-icon name="arrow" class="row-arrow" />
            </router-link>
          </div>

          <van-button class="profile-logout" block round @click="onLogout">退出登录</van-button>
        </div>
      </template>
    </StateBlock>
  </div>
</template>

<style scoped>
.profile-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.profile-sheet {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
}

.profile-sheet :deep(.van-image) {
  flex: none;
}

.profile-avatar-fallback {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--h5-avatar-lg);
  height: var(--h5-avatar-lg);
  font-size: 22px;
}

.profile-names {
  min-width: 0;
}

.profile-nickname {
  margin: 0;
  overflow: hidden;
  font-size: 17px;
  font-weight: 600;
  line-height: 24px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-account {
  max-width: 100%;
  margin-top: var(--h5-gap-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-content {
  padding: var(--h5-gap-lg) var(--h5-gap-lg) 0;
}

.profile-content .section-head {
  margin-bottom: var(--h5-gap-sm);
  font-size: 14px;
}

.profile-next {
  margin-top: var(--h5-gap-lg);
}

.row-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

.row-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}

.profile-logout {
  margin-top: var(--h5-gap-xl);
  color: #ee0a24;
}
</style>
