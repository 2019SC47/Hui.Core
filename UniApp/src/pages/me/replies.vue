<template>
  <view class="replies">
    <scroll-view class="bar" scroll-x :show-scrollbar="false">
      <view class="bar__inner">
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
    </scroll-view>

    <text class="replies__summary">共 {{ totalCount }} 条回复，按发回复的时间倒序</text>

    <state-block :state="state" :error-text="errorText" empty-text="还没有发过回复" @retry="reload">
      <view class="replies__list">
        <view v-for="item in items" :key="item.id" class="reply">
          <view class="reply__head">
            <text class="hui-chip is-pill is-accent reply__type">{{ typeText(item.contentType) }}</text>
            <text v-if="!item.available" class="hui-chip is-pill reply__off">原文已失效</text>
            <text class="reply__time">{{ timeAgo(item.createdAt) }}</text>
          </view>

          <view class="reply__target" hover-class="hui-press" @tap="openTarget(item)">
            <user-avatar class="reply__avatar" :user-id="item.targetAuthorId" :size="40" />
            <text class="reply__target-name hui-ellipsis">{{ item.targetAuthorName || '未知作者' }}</text>
            <text class="reply__dot">：</text>
            <text class="reply__target-title hui-ellipsis">{{ item.targetTitle || '内容已删除' }}</text>
            <view class="hui-icon is-sm reply__arrow hui-icon--chevron-right" />
          </view>

          <text class="reply__content">{{ item.content }}</text>

          <view class="reply__stats">
            <view class="reply__stat">
              <view class="hui-icon is-xs hui-icon--like" />
              <text>{{ item.likeCount }}</text>
            </view>
            <view class="reply__stat">
              <view class="hui-icon is-xs hui-icon--comment" />
              <text>{{ item.replyCount }}</text>
            </view>
          </view>
        </view>

        <view v-if="loadingMore" class="replies__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="replies__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { RECOMMEND_CONTENT_TYPE_TEXT, getMyReplyCounts, listMyReplies } from '@/api/recommend';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { contentDetailUrl } from '@/utils/content-route';
import { timeAgo } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { showToast, toastError } from '@/utils/ui';

/** 空串是「全部」档位，不发给服务端；服务端缺省即不按内容类型筛选。 */
const ALL = '';

const users = useUsersStore();
const enabled = ref(requireLogin());
const activeType = ref(ALL);
const counts = ref<Record<string, number>>({});
const totalCount = ref(0);

/** 服务端把回复聚合自这四类内容，游戏没有可回复的表，所以页签不按 RECOMMEND_CONTENT_TYPE_TEXT 全量铺。 */
const REPLY_TYPES = ['blog', 'forum', 'space', 'video'];

const tabs = computed(() => [
  { key: ALL, name: '全部', count: totalCount.value },
  ...REPLY_TYPES.map((type) => ({
    key: type,
    name: RECOMMEND_CONTENT_TYPE_TEXT[type],
    count: counts.value[type] ?? 0,
  })),
]);

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const result = await listMyReplies({
      pageIndex,
      pageSize,
      contentType: activeType.value || undefined,
    });

    // 引用行的作者由服务端内联，写进缓存后头像组件可直接复用。
    users.seedAuthors(result.items.map((item) => ({
      authorId: item.targetAuthorId,
      authorName: item.targetAuthorName,
      authorAvatar: item.targetAuthorAvatar,
    })));

    return result;
  }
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
    const result = await getMyReplyCounts();

    counts.value = result.byType;
    totalCount.value = result.totalCount;
  } catch {
    // 页签数量只是补充信息，失败时保留上一次的或 0，不挡住列表。
  }
}

function selectType(key: string): void {
  if (activeType.value === key) {
    return;
  }

  activeType.value = key;
  reload();
}

/** 跳回被回复的内容；视频 / 游戏还没有客户端页面，下架内容也只给提示不给假链接。 */
function openTarget(item: { contentType: string; targetId: string; available: boolean }): void {
  if (!item.available) {
    showToast('原文已失效');
    return;
  }

  const url = contentDetailUrl(item.contentType, item.targetId);
  if (!url) {
    showToast(`${typeText(item.contentType)}内容暂未接入客户端`);
    return;
  }

  navigateTo(url);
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
.replies {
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
  width: 100%;
  white-space: nowrap;

  &__inner {
    display: inline-flex;
    align-items: center;
    padding: 0 $hui-gap-page-x;
  }

  &__item {
    flex-shrink: 0;
    margin-right: $hui-spacing-sm;
  }

  &__count {
    margin-left: $hui-spacing-xs;
    font-weight: $hui-font-weight-medium;
  }
}

.reply {
  padding: $hui-spacing-base;
  margin-bottom: $hui-spacing-sm;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__head {
    display: flex;
    align-items: center;
  }

  &__type {
    flex-shrink: 0;
  }

  &__off {
    margin-left: $hui-spacing-xs;
    color: $hui-text-color-placeholder;
  }

  &__time {
    flex-shrink: 0;
    margin-left: auto;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__target {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
    padding: $hui-spacing-sm;
    background: $hui-bg-color-subtle;
    border-radius: $hui-radius-base;
  }

  &__avatar {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__target-name {
    max-width: 180rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__dot {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__target-title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    color: $hui-text-color;
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }

  &__content {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 3;
    overflow: hidden;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-base;
    line-height: $hui-line-height-base;
    color: $hui-text-color;
  }

  &__stats {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__stat {
    display: flex;
    align-items: center;
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;

    .hui-icon {
      margin-right: $hui-spacing-xs;
    }
  }
}
</style>
