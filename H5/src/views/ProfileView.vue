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
  <div class="page">
    <header class="profile-header">
      <h1 class="profile-title">我的</h1>
    </header>

    <StateBlock :loading="loading" :error="error" :empty="!profile" @retry="load">
      <div v-if="profile" class="profile-card">
        <div class="profile-identity">
          <van-image
            v-if="profile.avatar"
            round
            width="56"
            height="56"
            :src="profile.avatar"
            fit="cover"
          />
          <div v-else class="profile-avatar-fallback">{{ (profile.nickname || profile.account).slice(0, 1) }}</div>
          <div class="profile-names">
            <p class="profile-nickname">{{ profile.nickname || profile.account }}</p>
            <p class="profile-account">账号：{{ profile.account }}</p>
          </div>
        </div>
        <van-cell-group inset class="profile-fields">
          <van-cell title="用户名" :value="profile.name || '未设置'" />
          <van-cell title="个性签名" :label="profile.bio || '还没有签名'" />
          <van-cell title="语言" :value="profile.language || '默认'" />
        </van-cell-group>

        <van-cell-group inset class="profile-nav">
          <van-cell
            title="我的主页"
            label="查看我发布的动态与主题"
            is-link
            :to="{ name: 'user-home', params: { userId: profile.userId } }"
          />
        </van-cell-group>
      </div>
    </StateBlock>

    <div class="profile-logout">
      <van-button block round plain type="danger" @click="onLogout">退出登录</van-button>
    </div>
  </div>
</template>

<style scoped>
.profile-header {
  margin-bottom: 16px;
}

.profile-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.profile-card {
  margin-bottom: 24px;
}

.profile-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 8px 16px;
}

.profile-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--h5-primary);
  color: #fff;
  font-size: 22px;
  font-weight: 600;
}

.profile-names {
  min-width: 0;
}

.profile-nickname {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-account {
  margin: 4px 0 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
}

.profile-fields {
  overflow: hidden;
}

.profile-nav {
  margin-top: 16px;
  overflow: hidden;
}

.profile-logout {
  margin-top: 24px;
}
</style>
