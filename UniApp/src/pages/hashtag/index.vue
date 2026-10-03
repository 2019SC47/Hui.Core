<template>
  <view class="page">
    <view class="head">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          :maxlength="KEYWORD_MAX_LENGTH"
          placeholder="搜索话题名称或编码"
          placeholder-class="search__placeholder"
          confirm-type="search"
          @confirm="applySearch"
        />
        <view v-if="keywordInput" class="search__clear" hover-class="hui-press" @tap="clearKeyword">
          <view class="hui-icon is-xs hui-icon--close" />
        </view>
        <view class="search__action" hover-class="hui-press" @tap="applySearch">搜索</view>
      </view>

      <view class="seg">
        <view
          v-for="tab in tabs"
          :key="tab.key"
          class="seg__item"
          :class="{ 'seg__item--on': scope === tab.key }"
          hover-class="hui-press"
          @tap="selectScope(tab.key)"
        >
          <text class="seg__text">{{ tab.name }}</text>
        </view>
      </view>
    </view>

    <view class="filter">
      <text class="filter__label">{{ listLabel }}</text>
      <text class="filter__hint">{{ listHint }}</text>
    </view>

    <state-block :state="state" :error-text="errorText" :empty-text="emptyText" @retry="reload">
      <view class="list">
        <view
          v-for="topic in items"
          :key="topic.id"
          class="tag hui-row-line"
          hover-class="hui-press"
          @tap="openTopic(topic.id)"
        >
          <image v-if="topicCoverUrl(topic.coverFileId)" class="tag__cover" :src="topicCoverUrl(topic.coverFileId)" mode="aspectFill" />
          <view v-else class="tag__cover tag__cover--empty">
            <text class="tag__hash">#</text>
          </view>
          <view class="tag__main">
            <text class="tag__name hui-ellipsis">{{ topic.name }}</text>
            <text class="tag__code">#{{ topic.code }}</text>
            <text v-if="topic.description" class="tag__desc hui-clamp-2">{{ topic.description }}</text>
            <view class="tag__meta">
              <text class="tag__num">{{ formatCount(topic.followerCount) }} 关注</text>
              <text class="tag__num">{{ formatCount(topic.contentCount) }} 内容</text>
              <text v-if="topic.followed" class="hui-chip is-pill is-accent tag__followed">已关注</text>
            </view>
          </view>
        </view>
        <view v-if="loadingMore" class="list__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="toEditor">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listTopics, type Topic } from '@/api/topic';
import { useCursorList } from '@/composables/use-cursor-list';
import { useAuthStore } from '@/stores/auth';
import { requireLogin } from '@/utils/auth-guard';
import { formatCount } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { topicCoverUrl } from '@/utils/topic';

type Scope = 'all' | 'following';

/** Core 的 TopicListQuery.Keyword 上限 100（[StringLength(100)]） */
const KEYWORD_MAX_LENGTH = 100;

const tabs: Array<{ key: Scope; name: string }> = [
  { key: 'all', name: '全部话题' },
  { key: 'following', name: '我关注的' },
];

const auth = useAuthStore();
const scope = ref<Scope>('all');
const keywordInput = ref('');
const keyword = ref('');

/**
 * 话题流是 (created_at, id) 双键游标：没有页码也没有总数，是否到底只认服务端下发的游标。
 * followedOnly 未登录会被 Core 直接拒，这个筛选本来就挂在登录闸后面。
 */
const { items, state, errorText, loadingMore, finished, load, loadMore } = useCursorList<Topic>((cursor) =>
  listTopics(
    {
      keyword: keyword.value || undefined,
      followedOnly: scope.value === 'following' || undefined,
    },
    cursor
  )
);

/** 登录态影响每行的「已关注」徽标，在别处登录/退出后回本页要重拉。 */
let loadedWhileLogin = false;

const listLabel = computed(() => (scope.value === 'following' ? '我关注的' : '全部话题'));

/** 只有服务端返回的游标能说明到底没有，未加载完不谎报总数。 */
const listHint = computed(() =>
  keyword.value ? `搜索「${keyword.value}」` : `已加载 ${items.value.length} 个`
);

const emptyText = computed(() => {
  if (scope.value === 'following') {
    return '还没有关注任何话题';
  }

  return keyword.value ? '没有匹配的话题' : '还没有话题';
});

async function reload(): Promise<void> {
  loadedWhileLogin = auth.isLogin;
  await load(true).catch(() => undefined);
}

/** 「我关注的」要登录：未登录点它回落到「全部」，不发必然被拒的请求。 */
function selectScope(next: Scope): void {
  if (next === scope.value) {
    return;
  }

  if (next === 'following' && !requireLogin()) {
    return;
  }

  scope.value = next;
  void reload();
}

function applySearch(): void {
  keyword.value = keywordInput.value.trim();
  void reload();
}

function clearKeyword(): void {
  keywordInput.value = '';
  applySearch();
}

function openTopic(id: string): void {
  navigateTo(`/pages/hashtag/detail?id=${id}`);
}

function toEditor(): void {
  if (requireLogin()) {
    navigateTo('/pages/hashtag/editor');
  }
}

onLoad((query) => {
  if (query?.scope === 'following' && auth.isLogin) {
    scope.value = 'following';
  }

  void reload();
});

onShow(() => {
  if (auth.isLogin !== loadedWhileLogin) {
    void reload();
  }
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding-bottom: 200rpx;
  background: $hui-bg-color-page;
}

.head {
  padding: $hui-spacing-sm 0 $hui-spacing-md;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;
}

.search {
  display: flex;
  align-items: center;
  height: $hui-tap-height;
  margin: 0 $hui-gap-page-x;
  padding: 0 $hui-spacing-base;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &__icon {
    margin-right: $hui-spacing-sm;
  }

  &__input {
    flex: 1;
    height: 100%;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__placeholder {
    color: $hui-text-color-placeholder;
  }

  &__action,
  &__clear {
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 $hui-spacing-xs 0 $hui-spacing-sm;
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
    border-radius: $hui-radius-pill;
  }

  &__clear {
    color: $hui-text-color-placeholder;
  }
}

.seg {
  display: flex;
  margin: $hui-spacing-sm $hui-gap-page-x 0;
  padding: $hui-spacing-xs;
  background: $hui-bg-color-page;
  border-radius: $hui-radius-pill;

  &__item {
    flex: 1;
    text-align: center;
    line-height: 64rpx;
    border-radius: $hui-radius-pill;

    &--on {
      background: $hui-bg-color;
    }
  }

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__item--on &__text {
    color: $hui-color-primary-text;
    font-weight: $hui-font-weight-medium;
  }
}

.filter {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: $hui-spacing-base $hui-spacing-xs $hui-spacing-sm;

  &__label {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__hint {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
}

.list {
  margin: 0 $hui-gap-page-x;
  overflow: hidden;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.tag {
  display: flex;
  padding: $hui-spacing-base;

  &__cover {
    width: 128rpx;
    height: 128rpx;
    margin-right: $hui-spacing-base;
    background: $hui-fill;
    border-radius: $hui-radius-base;
    flex-shrink: 0;
  }

  /* 没封面就落中性底 + 「#」，不给话题编图形素材 */
  &__cover--empty {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__hash {
    font-size: 48rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: 1;
    color: $hui-text-color-placeholder;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__name {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__code {
    display: block;
    margin-top: 2rpx;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__desc {
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__meta {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__num {
    margin-right: $hui-spacing-base;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__followed {
    margin-left: auto;
  }
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(80rpx + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  justify-content: center;
  width: 104rpx;
  height: 104rpx;
  background: $hui-color-primary;
  border-radius: 50%;
  box-shadow: $hui-shadow-fab;
}
</style>
