<template>
  <view class="page">
    <view class="head">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          :maxlength="100"
          placeholder="搜索圈子名称或编码"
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
          v-for="circle in items"
          :key="circle.id"
          class="circle hui-row-line"
          hover-class="hui-press"
          @tap="openCircle(circle.id)"
        >
          <image v-if="circleCoverUrl(circle.avatarFileId)" class="circle__cover" :src="circleCoverUrl(circle.avatarFileId)" mode="aspectFill" />
          <view v-else class="circle__cover circle__cover--empty">
            <text class="circle__initial">{{ circle.name.slice(0, 1) }}</text>
          </view>
          <view class="circle__main">
            <text class="circle__name hui-ellipsis">{{ circle.name }}</text>
            <text class="circle__code">{{ circle.code }}</text>
            <text v-if="circle.description" class="circle__desc hui-clamp-2">{{ circle.description }}</text>
            <view class="circle__meta">
              <text class="tag__num">{{ formatCount(circle.memberCount) }} 成员</text>
              <text class="tag__num">{{ CIRCLE_VISIBILITY_TEXT[circle.visibility] || circle.visibility }}</text>
              <text class="tag__num">{{ CIRCLE_JOIN_POLICY_TEXT[circle.joinPolicy] || circle.joinPolicy }}</text>
              <text v-if="circle.isMember" class="hui-chip is-pill is-accent circle__joined">已加入</text>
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
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { listCircles, type Circle } from '@/api/circle';
import { useCursorList } from '@/composables/use-cursor-list';
import { useAuthStore } from '@/stores/auth';
import { requireLogin } from '@/utils/auth-guard';
import { formatCount } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { CIRCLE_JOIN_POLICY_TEXT, CIRCLE_VISIBILITY_TEXT, circleCoverUrl } from '@/utils/circle';

type Scope = 'all' | 'joined';

/** Core CircleListQuery.Keyword 上限 100（[StringLength(100)]） */
const KEYWORD_MAX_LENGTH = 100;

const tabs: Array<{ key: Scope; name: string }> = [
  { key: 'all', name: '全部圈子' },
  { key: 'joined', name: '我的圈子' },
];

const auth = useAuthStore();
const scope = ref<Scope>('all');
const keywordInput = ref('');
const keyword = ref('');

/**
 * 圈子流是 (created_at, id) 双键游标：没有页码也没有总数，是否到底只认服务端下发的游标。
 * joinedOnly 未登录会被 Core 直接拒，这个筛选本来就挂在登录闸后面。
 */
const { items, state, errorText, loadingMore, finished, load, loadMore } = useCursorList<Circle>((cursor) =>
  listCircles(
    {
      keyword: keyword.value || undefined,
      joinedOnly: scope.value === 'joined' || undefined,
    },
    cursor
  )
);

const listLabel = computed(() => (scope.value === 'joined' ? '我的圈子' : '全部圈子'));

const listHint = computed(() =>
  keyword.value ? `搜索「${keyword.value}」` : `已加载 ${items.value.length} 个`
);

const emptyText = computed(() => {
  if (scope.value === 'joined') {
    return '你还没有加入任何圈子';
  }

  return keyword.value ? '没有匹配的圈子' : '还没有圈子';
});

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

/** 「我的圈子」要登录：未登录点它回落到「全部」，不发必然被拒的请求。 */
function selectScope(next: Scope): void {
  if (next === scope.value) {
    return;
  }

  if (next === 'joined' && !requireLogin()) {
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
  keyword.value = '';
  void reload();
}

function openCircle(id: string): void {
  navigateTo(`/pages/circle/detail?id=${id}`);
}

function toEditor(): void {
  if (requireLogin()) {
    navigateTo('/pages/circle/editor');
  }
}

/** 入口拼 scope=joined（「我的」页），joinedOnly 未登录会被 Core 拒，未登录回落「全部」。 */
onLoad((query) => {
  if (query?.scope === 'joined' && auth.isLogin) {
    scope.value = 'joined';
  }

  void reload();
});

onReachBottom(() => {
  void loadMore();
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding-bottom: calc(var(--hui-gap-xl) + 40rpx);
  background: var(--hui-bg);
}

.head {
  padding: var(--hui-gap-md) var(--hui-gap-lg) var(--hui-gap-sm);
  background: var(--hui-card);
}

.search {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--hui-gap-sm);
  padding: 0 var(--hui-gap-md);
  border-radius: var(--hui-radius-btn);
  background: var(--hui-fill);
}

.search__icon {
  color: var(--hui-text-tertiary);
}

.search__input {
  flex: 1;
  height: 72rpx;
  font-size: 14px;
  color: var(--hui-text);
}

.search__placeholder {
  color: var(--hui-text-tertiary);
}

.search__clear {
  padding: 8rpx;
}

.search__action {
  color: var(--hui-primary);
  font-size: 14px;
}

.seg {
  display: flex;
  gap: var(--hui-gap-sm);
  margin-top: var(--hui-gap-sm);
  padding: 0 var(--hui-gap-xs);
}

.seg__item {
  padding: 12rpx 28rpx;
  border-radius: var(--hui-radius-btn);
}

.seg__item--on {
  background: var(--hui-primary-light, var(--hui-fill));
}

.seg__item--on .seg__text {
  color: var(--hui-primary);
  font-weight: 600;
}

.seg__text {
  color: var(--hui-text-secondary);
  font-size: 13px;
}

.filter {
  display: flex;
  justify-content: space-between;
  padding: var(--hui-gap-md) var(--hui-gap-lg) var(--hui-gap-xs);
}

.filter__label {
  color: var(--hui-text-secondary);
  font-size: 13px;
}

.filter__hint {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.list {
  padding: 0 var(--hui-gap-lg);
}

.circle {
  display: grid;
  grid-template-columns: 112rpx 1fr;
  gap: var(--hui-gap-md);
  padding: var(--hui-gap-md);
  margin-bottom: var(--hui-gap-sm);
  border-radius: var(--hui-radius-card);
  background: var(--hui-card);
}

.circle__cover {
  overflow: hidden;
  width: 112rpx;
  height: 112rpx;
  border-radius: var(--hui-radius-btn);
}

.circle__cover--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hui-fill);
}

.circle__initial {
  color: var(--hui-primary);
  font-size: 40rpx;
  font-weight: 600;
}

.circle__main {
  display: flex;
  flex-direction: column;
  gap: 4rpx;
  min-width: 0;
}

.circle__name {
  color: var(--hui-text);
  font-size: 15px;
  font-weight: 600;
}

.circle__code {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.circle__desc {
  color: var(--hui-text-secondary);
  font-size: 13px;
}

.circle__meta {
  display: flex;
  align-items: center;
  gap: var(--hui-gap-md);
  margin-top: 4rpx;
}

.tag__num {
  color: var(--hui-text-tertiary);
  font-size: 12px;
}

.circle__joined {
  margin-left: auto;
}

.list__hint {
  padding: var(--hui-gap-md) 0;
  color: var(--hui-text-tertiary);
  font-size: 12px;
  text-align: center;
}

.fab {
  position: fixed;
  right: 32rpx;
  bottom: 160rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  background: var(--hui-primary);
  box-shadow: var(--hui-shadow-float);
}
</style>
