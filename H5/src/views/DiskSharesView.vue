<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { showConfirmDialog, showToast } from 'vant';

import * as diskApi from '@/api/modules/disk';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { DiskShareDto } from '@/api/modules/disk';
import { isExpired, shareExpiryLabel, shareLinkFor } from '@/utils/disk';
import { formatDateTime } from '@/utils/format';

const goBack = useNavBack();

/** Core 的分享列表没有分页契约，整表渲染；新建分享入口在网盘首页条目动作里 */
const shares = ref<DiskShareDto[]>([]);
const loading = ref(true);
const error = ref(false);
const revokingId = ref('');

async function load() {
  loading.value = true;
  error.value = false;
  try {
    shares.value = await diskApi.getShares();
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function copyLink(share: DiskShareDto) {
  if (isExpired(share, Date.now())) {
    showToast('分享已过期，链接不可再使用');
    return;
  }
  const href = shareLinkFor(share, window.location.origin);
  try {
    await navigator.clipboard.writeText(href);
    showToast('链接已复制');
  } catch {
    showToast(href);
  }
}

async function revoke(share: DiskShareDto) {
  if (revokingId.value) {
    return;
  }
  revokingId.value = share.id;
  try {
    await showConfirmDialog({
      title: '撤销分享',
      message: `撤销后“${share.entryName}”的链接立即失效，文件本身不受影响。`,
    });
  } catch {
    revokingId.value = '';
    return;
  }
  try {
    await diskApi.revokeShare(share.id);
    shares.value = shares.value.filter((item) => item.id !== share.id);
    showToast('已撤销');
  } catch {
    // 失败提示由 http 层统一 Toast，记录保留在列表
  } finally {
    revokingId.value = '';
  }
}
</script>

<template>
  <div class="shares-page">
    <van-nav-bar title="我的分享" left-arrow fixed placeholder @click-left="goBack" />

    <p class="shares-hint">在网盘首页点开文件或目录的“更多”，选择“分享”即可创建链接。</p>

    <main class="shares-body">
      <StateBlock
        :loading="loading"
        :error="error"
        :empty="!loading && !error && shares.length === 0"
        empty-text="还没有创建过分享"
        @retry="load"
      >
        <div class="shares-list">
          <div v-for="share in shares" :key="share.id" class="share-row">
            <van-icon :name="share.entryType === 'folder' ? 'manager-o' : 'description-o'" size="22" class="share-icon" />
            <div class="share-main">
              <p class="share-name">{{ share.entryName }}</p>
              <p class="share-meta">
                <span :class="{ 'share-meta--expired': isExpired(share, Date.now()) }">
                  {{ shareExpiryLabel(share, Date.now()) }}
                </span>
                <span> · 创建于 {{ formatDateTime(share.createdAt) }}</span>
              </p>
            </div>
            <div class="share-ops">
              <button
                type="button"
                class="share-op"
                :disabled="isExpired(share, Date.now())"
                @click="copyLink(share)"
              >
                复制链接
              </button>
              <button
                type="button"
                class="share-op share-op--danger"
                :disabled="revokingId === share.id"
                @click="revoke(share)"
              >
                {{ revokingId === share.id ? '撤销中…' : '撤销' }}
              </button>
            </div>
          </div>
        </div>
      </StateBlock>
    </main>
  </div>
</template>

<style scoped>
.shares-page {
  min-height: 100%;
  padding-bottom: var(--h5-page-bottom);
  background: var(--h5-bg);
}

.shares-hint {
  margin: var(--h5-gap-md) var(--h5-gap-lg) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.shares-body {
  padding: var(--h5-gap-md) var(--h5-gap-lg) 0;
}

.shares-list {
  overflow: hidden;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-card);
  background: var(--h5-card);
}

.share-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  min-height: 56px;
  padding: 8px var(--h5-gap-md);
  border-bottom: 1px solid var(--h5-hairline);
}

.share-row:last-child {
  border-bottom: 0;
}

.share-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

.share-main {
  flex: 1;
  min-width: 0;
}

.share-name {
  overflow: hidden;
  margin: 0;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 15px;
  line-height: 22px;
}

.share-meta {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.share-meta--expired {
  color: var(--h5-danger);
}

.share-ops {
  display: flex;
  flex: none;
  gap: var(--h5-gap-sm);
}

.share-op {
  padding: 5px 10px;
  border: 1px solid var(--h5-border);
  border-radius: var(--h5-radius-pill);
  background: transparent;
  color: var(--h5-text-secondary);
  font-size: 12px;
  line-height: 18px;
}

.share-op:active {
  background: var(--h5-fill);
}

.share-op[disabled] {
  opacity: 0.4;
}

.share-op--danger {
  border-color: var(--h5-danger);
  color: var(--h5-danger);
}
</style>
