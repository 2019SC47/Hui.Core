<template>
  <view class="knowledge">
    <view class="bar">
      <view class="bar__search">
        <view class="hui-icon is-xs hui-icon--search" />
        <input
          v-model="keyword"
          class="bar__input"
          placeholder="文档标题"
          confirm-type="search"
          @confirm="reload"
        />
        <view v-if="keyword" class="bar__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
      </view>
    </view>

    <state-block :state="list.state.value" :error-text="list.errorText.value" :empty-text="emptyText">
      <view class="list">
        <view
          v-for="row in list.items.value"
          :key="row.id"
          class="card"
          hover-class="hui-press"
          @tap="openDetail(row)"
        >
          <view class="card__head">
            <text class="card__title hui-ellipsis">{{ row.title }}</text>
            <text class="hui-chip" :class="oaKnowledgeStatusChip(row.status)">
              {{ OA_KNOWLEDGE_STATUS_TEXT[row.status] || row.status }}
            </text>
          </view>

          <view class="card__meta">
            <text class="card__info hui-ellipsis">
              {{ OA_KNOWLEDGE_VISIBILITY_TEXT[row.visibility] || row.visibility }} · {{ users.nameOf(row.createdBy) }}
            </text>
            <text class="card__time">{{ timeAgo(row.updatedAt || row.createdAt) }}</text>
          </view>
        </view>

        <view v-if="list.loadingMore.value" class="list__more">加载中…</view>
        <view v-else-if="list.finished.value && list.items.value.length" class="list__more">
          共 {{ list.totalCount.value }} 条
        </view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="create">
      <view class="hui-icon hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { promptText, showToast, toastError } from '@/utils/ui';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import {
  createOaKnowledgeDocument,
  listOaKnowledgeDocuments,
  oaKnowledgeStatusChip,
  OA_KNOWLEDGE_TITLE_MAX,
  OA_KNOWLEDGE_STATUS_TEXT,
  OA_KNOWLEDGE_VISIBILITY_TEXT,
  type OaKnowledgeDocument
} from '@/api/oa';

const users = useUsersStore();

const keyword = ref('');
const creating = ref(false);

const emptyText = computed(() =>
  keyword.value.trim() ? `没有标题包含「${keyword.value.trim()}」的知识文档` : '还没有你能访问的知识文档'
);

const list = usePagedList<OaKnowledgeDocument>((pageIndex, pageSize) =>
  listOaKnowledgeDocuments({ keyword: keyword.value.trim() || undefined }, pageIndex, pageSize)
);

// 详情里追加版本或新建返回后，标题与更新时间都要跟着变
onShow(() => {
  list.beginLoad(true);
});

onPullDownRefresh(async () => {
  try {
    await list.loadQuiet(true);
  } finally {
    uni.stopPullDownRefresh();
  }
});

onReachBottom(() => {
  void list.loadMore();
});

function reload(): void {
  list.beginLoad(true);
}

function clearKeyword(): void {
  keyword.value = '';
  reload();
}

async function create(): Promise<void> {
  if (creating.value) {
    return;
  }
  const title = await promptText('新建知识文档', '文档标题');
  if (title === null) {
    return;
  }
  if (title.trim().length === 0) {
    showToast('标题不能为空');
    return;
  }
  if (title.trim().length > OA_KNOWLEDGE_TITLE_MAX) {
    showToast(`标题最多 ${OA_KNOWLEDGE_TITLE_MAX} 字`);
    return;
  }

  // Core 的创建没有幂等命令，连点会落两篇同名草稿，只能在本端拦
  creating.value = true;
  try {
    const id = await createOaKnowledgeDocument({ title: title.trim() });
    showToast('已创建草稿');
    navigateTo(`/pages/oa/knowledge-doc?id=${id}`);
  } catch (error) {
    toastError(error, '创建失败');
  } finally {
    creating.value = false;
  }
}

function openDetail(row: OaKnowledgeDocument): void {
  navigateTo(`/pages/oa/knowledge-doc?id=${row.id}`);
}
</script>

<style lang="scss" scoped>
.knowledge {
  min-height: 100vh;
  padding-bottom: calc(200rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.bar {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__search {
    display: flex;
    flex: 1;
    align-items: center;
    gap: $hui-spacing-xs;
    padding: 0 $hui-spacing-sm;
    height: $hui-tap-height;
    background: $hui-bg-color-page;
    border-radius: $hui-radius-lg;
  }

  &__input {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__clear {
    flex-shrink: 0;
    padding: 0 4rpx;
  }
}

.list {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.card {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: $hui-spacing-sm;
    margin-top: $hui-spacing-xs;
  }

  &__info {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__time {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.list__more {
  padding: $hui-spacing-base 0;
  font-size: $hui-font-size-xs;
  text-align: center;
  color: $hui-text-color-secondary;
}

/* 悬浮新建按钮：固定右下角，实色主底 */
.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(48rpx + env(safe-area-inset-bottom));
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 112rpx;
  height: 112rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;

  .hui-icon {
    width: 48rpx;
    height: 48rpx;
  }
}
</style>
