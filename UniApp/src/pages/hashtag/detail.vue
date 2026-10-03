<template>
  <view class="page">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="这个话题不存在或已被停用"
      @retry="loadAll"
    >
      <view v-if="topic" class="body">
        <view class="head">
          <image v-if="cover" class="head__cover" :src="cover" mode="aspectFill" />
          <view v-else class="head__cover head__cover--empty">
            <text class="head__hash">#</text>
          </view>
          <view class="head__info">
            <text class="head__title">{{ topic.name }}</text>
            <text class="head__code">#{{ topic.code }}</text>
            <view class="head__stats">
              <text class="head__stat">{{ formatCount(topic.followerCount) }} 关注</text>
              <text class="head__stat">{{ formatCount(topic.contentCount) }} 内容</text>
            </view>
          </view>
        </view>

        <text v-if="topic.description" class="desc">{{ topic.description }}</text>

        <view
          class="follow"
          :class="{ 'follow--on': topic.followed }"
          hover-class="hui-press"
          @tap="onFollow"
        >
          {{ followBusy ? '处理中…' : topic.followed ? '已关注' : '关注话题' }}
        </view>

        <!-- 编辑入口只认服务端内联的 creatorUserId，非本人或拿不到登录 Id 都不显示 -->
        <view v-if="canManage" class="manage">
          <view class="manage__item" hover-class="hui-press" @tap="toEditor">
            <view class="hui-icon is-xs manage__icon hui-icon--edit" />
            <text>编辑话题</text>
          </view>
        </view>

        <view class="contents">
          <view class="contents__head">
            <text class="contents__label">话题下的内容</text>
            <text class="contents__count">按收录时间，只展示已公开的</text>
          </view>

          <view v-if="contentsState === 'loading'" class="contents__empty">加载中…</view>
          <view
            v-else-if="contentsState === 'error'"
            class="contents__empty"
            hover-class="hui-press"
            @tap="reloadContents"
          >
            {{ contentsErrorText }}，点击重试
          </view>
          <view v-else-if="contentsState === 'empty'" class="contents__empty">这个话题还没有收录内容</view>
          <view v-else class="contents__list">
            <content-card
              v-for="item in contents"
              :key="`${item.targetType}:${item.targetId}`"
              :content-type="topicTargetKind(item.targetType)"
              :content-id="item.targetId"
              :title="item.title"
              :summary="item.summary"
              :cover="item.cover"
              :author-id="item.authorId"
              :author-name="users.nameOf(item.authorId)"
              :time-text="timeAgo(item.contentCreatedAt)"
              available
            />
            <view v-if="contentsLoadingMore" class="contents__hint">加载中…</view>
            <view v-else-if="contentsFinished && contents.length" class="contents__hint">没有更多了</view>
          </view>
        </view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { followTopic, getTopic, listTopicContents, unfollowTopic, type Topic, type TopicContent } from '@/api/topic';
import { ApiError } from '@/api/types';
import { useCursorList } from '@/composables/use-cursor-list';
import type { ListState } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { formatCount, timeAgo } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { topicCoverUrl, topicTargetKind } from '@/utils/topic';
import { showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const topicId = ref('');
const topic = ref<Topic | null>(null);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const followBusy = ref(false);

/** 编辑页保存后回退不会重建本页，只有真的去过编辑页才需要重读头部。 */
let pendingEditRefresh = false;

/** 聚合内容游标是三键 (boundAt, targetType, targetId)，客户端只回传服务端给的原值。 */
const {
  items: contents,
  state: contentsState,
  errorText: contentsErrorText,
  loadingMore: contentsLoadingMore,
  finished: contentsFinished,
  load: loadContents,
  loadMore: loadMoreContents,
} = useCursorList<TopicContent>(async (cursor) => {
  const page = await listTopicContents(topicId.value, cursor);

  // 内容行只给 authorId，昵称头像统一走批量缓存，不逐行打接口。
  users.ensure(page.items.map((item) => item.authorId));

  return page;
});

const cover = computed(() => topicCoverUrl(topic.value?.coverFileId));
const canManage = computed(() => {
  const userId = currentUserId();

  return Boolean(userId) && topic.value?.creatorUserId === userId;
});

async function loadTopic(): Promise<void> {
  state.value = 'loading';
  try {
    topic.value = await getTopic(topicId.value);
    state.value = 'ready';
  } catch (error) {
    topic.value = null;
    errorText.value = error instanceof ApiError && error.message ? error.message : '加载失败';
    // Core 对不存在与已停用的话题都回空体 404，这里要把它和网络失败分开说
    state.value = error instanceof ApiError && error.status === 404 ? 'empty' : 'error';
  }
}

async function loadAll(): Promise<void> {
  if (!topicId.value) {
    state.value = 'empty';
    return;
  }

  await loadTopic();
  if (state.value === 'ready') {
    await loadContents(true).catch(() => undefined);
  }
}

function reloadContents(): void {
  void loadContents(true).catch(() => undefined);
}

async function onFollow(): Promise<void> {
  if (!topic.value || followBusy.value) {
    return;
  }

  if (!requireLogin()) {
    return;
  }

  const willFollow = !topic.value.followed;
  followBusy.value = true;
  try {
    await (willFollow ? followTopic(topic.value.id) : unfollowTopic(topic.value.id));
    // 关注数与徽标都回读服务端，不在本地加减
    topic.value = await getTopic(topic.value.id);
    showToast(willFollow ? '已关注' : '已取消关注');
  } catch (error) {
    toastError(error);
  } finally {
    followBusy.value = false;
  }
}

function toEditor(): void {
  pendingEditRefresh = true;
  navigateTo(`/pages/hashtag/editor?id=${topicId.value}`);
}

onLoad((query) => {
  topicId.value = query?.id ?? '';
  void loadAll();
});

onShow(() => {
  if (pendingEditRefresh) {
    pendingEditRefresh = false;
    void loadTopic();
  }
});

onPullDownRefresh(async () => {
  await loadAll();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMoreContents();
});
</script>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  padding: $hui-spacing-md 0 $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.body {
  margin: 0 $hui-gap-page-x;
}

.head {
  display: flex;
  padding: $hui-spacing-md;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__cover {
    flex-shrink: 0;
    width: 160rpx;
    height: 160rpx;
    overflow: hidden;
    background: $hui-fill;
    border-radius: $hui-radius-base;

    &--empty {
      display: flex;
      align-items: center;
      justify-content: center;
    }
  }

  &__hash {
    font-size: 64rpx;
    font-weight: $hui-font-weight-semibold;
    line-height: 1;
    color: $hui-text-color-placeholder;
  }

  &__info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    margin-left: $hui-spacing-md;
  }

  &__title {
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-text-color;
  }

  &__code {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__stats {
    display: flex;
    flex-wrap: wrap;
    margin-top: auto;
    padding-top: $hui-spacing-xs;
  }

  &__stat {
    margin-right: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.desc {
  display: block;
  margin-top: $hui-spacing-sm;
  padding: $hui-spacing-md;
  font-size: $hui-font-size-sm;
  line-height: $hui-line-height-base;
  color: $hui-text-color-secondary;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;
}

.follow {
  display: flex;
  align-items: center;
  justify-content: center;
  height: $hui-tap-height;
  margin-top: $hui-spacing-sm;
  font-size: $hui-font-size-base;
  font-weight: $hui-font-weight-medium;
  color: $hui-text-color-inverse;
  background: $hui-color-primary;
  border-radius: $hui-radius-pill;

  /* 已关注降级为描边态，主按钮只保留「未关注 → 关注」这一个主动作 */
  &--on {
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: $hui-hairline;
  }
}

/* 创建人本人的编辑入口：次级描边按钮，不与关注主按钮抢层级 */
.manage {
  display: flex;
  margin-top: $hui-spacing-sm;

  &__item {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;
  }

  &__icon {
    margin-right: $hui-spacing-xs;
  }
}

.contents {
  margin-top: $hui-spacing-sm;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: $hui-spacing-sm $hui-spacing-xs;
  }

  &__label {
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__count {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }

  &__list {
    padding: 0;
  }

  &__empty {
    padding: $hui-spacing-lg $hui-spacing-md $hui-spacing-xl;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
    background: $hui-bg-color;
    border-radius: $hui-radius-lg;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
