<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as socialApi from '@/api/modules/social';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { usePagedList } from '@/composables/usePagedList';
import type { BlockedUserDto } from '@/types/social';
import { formatTime } from '@/utils/format';

const router = useRouter();
const goBack = useNavBack();

/** 同一时间只允许一行在提交 */
const busyId = ref('');

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh, drop } =
  usePagedList<BlockedUserDto>((pageIndex, pageSize) =>
    socialApi.getBlocksPage(pageIndex, pageSize),
  );

function displayName(item: BlockedUserDto): string {
  return item.nickname || item.account || '社区用户';
}

onMounted(() => {
  void reload();
});

function openUser(userId: string): void {
  void router.push({ name: 'user-home', params: { userId } });
}

async function unblock(item: BlockedUserDto): Promise<void> {
  if (busyId.value) {
    return;
  }
  try {
    await showConfirmDialog({
      title: '取消拉黑',
      message: `取消拉黑 ${displayName(item)} 后，对方可以重新关注你或发起好友申请。`,
    });
  } catch {
    return;
  }
  busyId.value = item.userId;
  try {
    await socialApi.unblockUser(item.userId);
    showToast('已取消拉黑');
    // drop 会同步 totalCount，避免为删一人重拉整页、也不锁死后续分页
    drop((row) => row.userId === item.userId);
  } catch {
    // 失败提示由 http 拦截器统一 toast
  } finally {
    busyId.value = '';
  }
}
</script>

<template>
  <div class="blocks-page">
    <van-nav-bar title="黑名单" left-arrow fixed placeholder @click-left="goBack" />

    <div class="blocks-note">
      <van-icon name="info-o" size="14" class="blocks-note-icon" />
      <p>
        拉黑后，对方无法再关注你或向你发起好友申请，已有的双向关注与待处理申请会解除；
        好友关系和对方已发布的内容不受影响，需要断开的联系请再单独删除好友。
      </p>
    </div>

    <van-pull-refresh v-model="refreshing" @refresh="refresh">
      <StateBlock
        :loading="!loaded && !error"
        :error="error && !items.length"
        :empty="loaded && !error && !items.length"
        empty-text="黑名单是空的，在好友列表或个人主页的「更多」里可以拉黑"
        @retry="reload()"
      >
        <p class="blocks-count">共 {{ totalCount }} 人</p>
        <van-list
          v-model:loading="loading"
          v-model:error="error"
          class="blocks-list"
          :immediate-check="false"
          :finished="finished"
          error-text="加载失败，点击重试"
          finished-text="没有更多了"
          @load="load"
        >
          <div v-for="item in items" :key="item.userId" class="block-row">
            <button type="button" class="block-row__main" @click="openUser(item.userId)">
              <van-image
                v-if="item.avatar"
                round
                width="48"
                height="48"
                :src="item.avatar"
                fit="cover"
              />
              <span v-else class="block-avatar">{{ displayName(item).slice(0, 1) }}</span>
              <span class="block-main">
                <strong>{{ displayName(item) }}</strong>
                <small>@{{ item.account }} · 拉黑于 {{ formatTime(item.createdAt) }}</small>
              </span>
            </button>
            <van-button
              round
              size="small"
              :loading="busyId === item.userId"
              @click="unblock(item)"
            >
              取消拉黑
            </van-button>
          </div>
        </van-list>
      </StateBlock>
    </van-pull-refresh>
  </div>
</template>

<style scoped>
.blocks-page {
  min-height: 100%;
  padding-bottom: var(--h5-gap-lg);
  background: var(--h5-bg);
}

.blocks-note {
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-sm) var(--h5-gap-lg);
  background: var(--h5-primary-soft);
}

.blocks-note p {
  margin: 0;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.blocks-note-icon {
  margin-top: 2px;
  color: var(--h5-primary);
}

.blocks-count {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.blocks-list {
  margin: var(--h5-gap-sm) var(--h5-gap-lg) 0;
  overflow: hidden;
  background: var(--h5-card);
  border-radius: var(--h5-radius-card);
}

.block-row {
  display: flex;
  align-items: center;
  min-height: 68px;
  padding-right: var(--h5-gap-md);
}

.block-row + .block-row {
  border-top: 1px solid var(--h5-hairline);
}

.block-row__main {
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

.block-row__main:active {
  background: var(--h5-fill);
}

.block-row__main :deep(.van-image) {
  flex: none;
}

.block-avatar {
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

.block-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.block-main strong {
  overflow: hidden;
  color: var(--h5-text);
  font-size: 15px;
  font-weight: 600;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.block-main small {
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
