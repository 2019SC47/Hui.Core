<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { FriendRequestDto } from '@/types/social';
import { FRIEND_REQUEST_STATUS, FRIEND_REQUEST_STATUS_TEXT } from '@/utils/social';
import { formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

/** 服务端 received/sent 都是不分页全量列表（含已处理记录），不做假分页 */
const received = ref<FriendRequestDto[]>([]);
const sent = ref<FriendRequestDto[]>([]);
const loading = ref(true);
const error = ref(false);
const loaded = ref(false);
const activeTab = ref(0);
/** 同一时间只允许一条申请在处理 */
const busyId = ref('');

const pendingCount = computed(
  () => received.value.filter((item) => item.status === FRIEND_REQUEST_STATUS.pending).length,
);
const isEmpty = computed(() => !received.value.length && !sent.value.length);

function displayName(item: FriendRequestDto): string {
  return item.nickname || item.name || item.account || '社区用户';
}

async function loadAll(): Promise<void> {
  loading.value = true;
  error.value = false;
  try {
    // 两个列表互不依赖，一次并发取回，避免串行之后再刷一次
    const [incoming, outgoing] = await Promise.all([
      socialApi.getReceivedRequests(),
      socialApi.getSentRequests(),
    ]);
    received.value = incoming;
    sent.value = outgoing;
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
    loaded.value = true;
  }
}

onMounted(loadAll);

function openUser(userId: string): void {
  void router.push({ name: 'user-home', params: { userId } });
}

function statusType(status: number): 'warning' | 'success' | 'default' {
  if (status === FRIEND_REQUEST_STATUS.pending) {
    return 'warning';
  }
  return status === FRIEND_REQUEST_STATUS.accepted ? 'success' : 'default';
}

async function handle(item: FriendRequestDto, action: 'accept' | 'reject' | 'cancel'): Promise<void> {
  if (busyId.value) {
    return;
  }
  if (action !== 'accept') {
    try {
      await showConfirmDialog(
        action === 'reject'
          ? { title: '拒绝申请', message: '拒绝后对方需要重新发送申请。' }
          : { title: '撤回申请', message: '撤回后对方需要重新发送申请。' },
      );
    } catch {
      return;
    }
  }
  busyId.value = item.id;
  try {
    if (action === 'accept') {
      await socialApi.acceptFriendRequest(item.id);
      showToast('已成为好友');
    } else if (action === 'reject') {
      await socialApi.rejectFriendRequest(item.id);
      showToast('已拒绝');
    } else {
      // 服务端只把「自己发出且仍待处理」的行改成已撤回，其他情况统一报错并由拦截器 toast
      await socialApi.cancelFriendRequest(item.id);
      showToast('已撤回');
    }
    await loadAll();
  } catch {
    // 失败提示由 http 拦截器统一 toast（申请可能已被另一端处理）
  } finally {
    busyId.value = '';
  }
}
</script>

<template>
  <div class="requests-page">
    <van-nav-bar title="好友申请" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading"
      :error="error"
      :empty="!error && loaded && isEmpty"
      empty-text="还没有收到或发出过好友申请"
      @retry="loadAll"
    >
      <van-tabs v-model:active="activeTab" shrink line-width="20" class="requests-tabs">
        <van-tab :title="pendingCount ? `收到 ${pendingCount}` : '收到'" />
        <van-tab title="发出" />
      </van-tabs>

      <p v-if="activeTab === 0 && !received.length" class="requests-blank">没有人向你发起过申请</p>
      <div v-else-if="activeTab === 0" class="requests-list">
        <div v-for="item in received" :key="item.id" class="request-row">
          <button type="button" class="request-row__main" @click="openUser(item.userId)">
            <van-image
              v-if="item.avatar"
              round
              width="48"
              height="48"
              :src="item.avatar"
              fit="cover"
            />
            <span v-else class="request-avatar">{{ displayName(item).slice(0, 1) }}</span>
            <span class="request-main">
              <strong>{{ displayName(item) }}</strong>
              <small>@{{ item.account }} · {{ formatTime(item.createdAt) }}</small>
              <small v-if="item.message" class="request-message">{{ item.message }}</small>
            </span>
          </button>
          <span class="request-ops">
            <template v-if="item.status === FRIEND_REQUEST_STATUS.pending">
              <van-button
                round
                type="primary"
                size="small"
                :loading="busyId === item.id"
                @click="handle(item, 'accept')"
              >
                接受
              </van-button>
              <van-button
                round
                size="small"
                :disabled="busyId === item.id"
                @click="handle(item, 'reject')"
              >
                拒绝
              </van-button>
            </template>
            <van-tag v-else :type="statusType(item.status)" round>
              {{ FRIEND_REQUEST_STATUS_TEXT[item.status] }}
            </van-tag>
          </span>
        </div>
      </div>

      <p v-if="activeTab === 1 && !sent.length" class="requests-blank">你还没有向任何人发起申请</p>
      <div v-else-if="activeTab === 1" class="requests-list">
        <div v-for="item in sent" :key="item.id" class="request-row">
          <button type="button" class="request-row__main" @click="openUser(item.userId)">
            <van-image
              v-if="item.avatar"
              round
              width="48"
              height="48"
              :src="item.avatar"
              fit="cover"
            />
            <span v-else class="request-avatar">{{ displayName(item).slice(0, 1) }}</span>
            <span class="request-main">
              <strong>{{ displayName(item) }}</strong>
              <small>@{{ item.account }} · {{ formatTime(item.createdAt) }}</small>
            </span>
          </button>
          <!-- 发出方向：待处理的可撤回，其余状态由对方处理，只展示结果 -->
          <span class="request-ops">
            <van-button
              v-if="item.status === FRIEND_REQUEST_STATUS.pending"
              round
              size="small"
              :loading="busyId === item.id"
              @click="handle(item, 'cancel')"
            >
              撤回
            </van-button>
            <van-tag v-else :type="statusType(item.status)" round>
              {{ FRIEND_REQUEST_STATUS_TEXT[item.status] }}
            </van-tag>
          </span>
        </div>
      </div>
    </StateBlock>
  </div>
</template>

<style scoped>
.requests-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

.requests-tabs {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.requests-blank {
  margin: var(--h5-gap-lg);
  color: var(--h5-text-tertiary);
  font-size: 13px;
  text-align: center;
}

.requests-list {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.request-row {
  display: flex;
  align-items: center;
  min-height: 68px;
  padding-right: var(--h5-gap-md);
}

.request-row + .request-row {
  border-top: 1px solid var(--h5-hairline);
}

.request-row__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--h5-gap-md);
  min-width: 0;
  padding: 10px var(--h5-gap-md);
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
}

.request-row__main:active {
  background: var(--h5-fill);
}

.request-row__main :deep(.van-image) {
  flex: none;
}

.request-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
  font-weight: 600;
}

.request-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.request-main strong {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.request-main small {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.request-message {
  color: var(--h5-text-secondary) !important;
}

.request-ops {
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--h5-gap-sm);
}

.request-ops .van-button + .van-button {
  color: var(--h5-text-secondary);
}
</style>
