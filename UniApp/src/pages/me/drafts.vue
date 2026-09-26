<template>
  <view class="drafts">
    <view class="bar">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="hui-chip is-pill bar__item"
        :class="{ 'is-on': activeType === tab.key }"
        hover-class="hui-press"
        @tap="selectType(tab.key)"
      >
        <text>{{ tab.name }}</text>
        <text class="bar__count">{{ tab.count }}</text>
      </view>
    </view>

    <text class="drafts__summary">共 {{ totalCount }} 篇草稿，按最后更新时间倒序</text>

    <state-block :state="state" :error-text="errorText" empty-text="没有草稿" @retry="reload">
      <view class="drafts__list">
        <view
          v-for="draft in items"
          :key="`${draft.contentType}:${draft.contentId}`"
          class="draft"
          hover-class="hui-press"
          @tap="openDraft(draft)"
        >
          <view class="draft__main">
            <text class="draft__title">{{ draft.title || '未命名草稿' }}</text>
            <text v-if="draft.summary" class="draft__summary">{{ draft.summary }}</text>
            <view class="draft__foot">
              <text class="hui-chip is-pill is-accent draft__type">{{ typeText(draft.contentType) }}</text>
              <text class="draft__time">最后更新 {{ timeAgo(draft.updatedAt) }}</text>
            </view>
          </view>
          <image v-if="draft.cover" class="draft__cover" :src="toFileUrl(draft.cover)" mode="aspectFill" />
        </view>

        <view v-if="loadingMore" class="drafts__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="drafts__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { RECOMMEND_CONTENT_TYPE, RECOMMEND_CONTENT_TYPE_TEXT, getMyDraftCounts, listMyDrafts } from '@/api/recommend';
import { usePagedList } from '@/composables/use-paged-list';
import { requireLogin } from '@/utils/auth-guard';
import { timeAgo, toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { showToast } from '@/utils/ui';

/** 服务端只聚合博客与视频两种草稿，空串是「全部」档位，不发给服务端。 */
const ALL = '';
const DRAFT_TYPES = [RECOMMEND_CONTENT_TYPE.blog, RECOMMEND_CONTENT_TYPE.video];

const enabled = ref(requireLogin());
const activeType = ref(ALL);
const counts = ref<Record<string, number>>({});
const totalCount = ref(0);

const tabs = computed(() => [
  { key: ALL, name: '全部', count: totalCount.value },
  ...DRAFT_TYPES.map((type) => ({
    key: type,
    name: RECOMMEND_CONTENT_TYPE_TEXT[type],
    count: counts.value[type] ?? 0,
  })),
]);

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listMyDrafts({
    pageIndex,
    pageSize,
    contentType: activeType.value || undefined,
  })
);

function typeText(contentType: string): string {
  return RECOMMEND_CONTENT_TYPE_TEXT[contentType] ?? '内容';
}

async function reload(): Promise<void> {
  try {
    await load(true);
  } catch {
    /* 错误态已由 state-block 呈现 */
  }
}

async function loadCounts(): Promise<void> {
  try {
    const result = await getMyDraftCounts();

    counts.value = result.byType;
    totalCount.value = result.totalCount;
  } catch {
    // 页签数量只是补充信息，失败不挡住列表。
  }
}

function selectType(key: string): void {
  if (activeType.value === key) {
    return;
  }

  activeType.value = key;
  reload();
}

/** 博客草稿回写作页继续编辑；视频创作端不在 UniApp 范围，跳到「我的视频」草稿页签只读查看。 */
function openDraft(draft: { contentType: string; contentId: string }): void {
  if (draft.contentType === RECOMMEND_CONTENT_TYPE.blog) {
    navigateTo(`/pages/blog/editor?id=${draft.contentId}`);
    return;
  }

  if (draft.contentType === RECOMMEND_CONTENT_TYPE.video) {
    navigateTo('/pages/video/mine?status=0');
    return;
  }

  showToast(`${typeText(draft.contentType)}草稿暂未接入客户端`);
}

onLoad(() => {
  if (enabled.value) {
    void loadCounts();
    reload();
  }
});

onPullDownRefresh(async () => {
  if (enabled.value) {
    await Promise.all([loadCounts(), reload()]);
  }
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  if (enabled.value) {
    loadMore();
  }
});
</script>

<style lang="scss" scoped>
.drafts {
  min-height: 100vh;
  padding: $hui-gap-page-x 0;
  background: $hui-bg-color-page;

  &__summary {
    display: block;
    padding: $hui-spacing-base $hui-gap-page-x 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__list {
    padding: $hui-spacing-sm $hui-gap-page-x 0;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.bar {
  display: flex;
  align-items: center;
  padding: 0 $hui-gap-page-x;

  &__item {
    margin-right: $hui-spacing-sm;
  }

  &__count {
    margin-left: $hui-spacing-xs;
    font-weight: $hui-font-weight-medium;
  }
}

.draft {
  display: flex;
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__summary {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__type {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__time {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__cover {
    width: 200rpx;
    height: 144rpx;
    margin-left: $hui-spacing-base;
    border-radius: $hui-radius-sm;
    background: $hui-bg-color-page;
    flex-shrink: 0;
  }
}
</style>
