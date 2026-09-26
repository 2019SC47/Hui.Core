<template>
  <view class="activity">
    <view class="seg">
      <view
        v-for="tab in tabs"
        :key="tab.key"
        class="seg__item"
        :class="{ 'seg__item--on': kind === tab.key }"
        hover-class="hui-press"
        @tap="switchKind(tab.key)"
      >
        <text class="seg__text">{{ tab.name }}</text>
      </view>
    </view>

    <view class="notice">
      <view class="hui-icon is-xs notice__icon hui-icon--clock" />
      <text class="notice__text">{{ kind === 'likes' ? '按点赞时间倒序，' : '按收藏时间倒序，' }}内容被作者删除或隐藏后会显示为失效。</text>
    </view>

    <state-block :state="state" :error-text="errorText" @retry="reload">
      <view class="activity__list">
        <content-card
          v-for="item in items"
          :key="`${item.contentType}:${item.contentId}`"
          :content-type="item.contentType"
          :content-id="item.contentId"
          :title="item.title"
          :summary="item.summary"
          :cover="item.cover"
          :author-id="item.authorId"
          :author-name="item.authorName"
          :time-text="timeAgo(item.at)"
          :available="item.available"
        />
        <view v-if="loadingMore" class="activity__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="activity__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import { listMyFavorites, listMyLikes, type ContentActivity } from '@/api/recommend';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { timeAgo } from '@/utils/format';

type ActivityKind = 'likes' | 'favorites';

const users = useUsersStore();

const tabs: Array<{ key: ActivityKind; name: string }> = [
  { key: 'likes', name: '我的点赞' },
  { key: 'favorites', name: '我的收藏' },
];

const kind = ref<ActivityKind>('likes');
const enabled = ref(requireLogin());

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const query = { pageIndex, pageSize };
    const result = kind.value === 'likes' ? await listMyLikes(query) : await listMyFavorites(query);

    seedAuthors(result.items);

    return result;
  }
);

/** 聚合接口内联作者昵称与头像，进缓存后头像组件可直接复用。 */
function seedAuthors(list: ContentActivity[]): void {
  list.forEach((item) => {
    if (item.authorId) {
      users.merge({ id: item.authorId, account: '', nickname: item.authorName, avatar: item.authorAvatar });
    }
  });
}

async function reload(): Promise<void> {
  try {
    await load(true);
  } catch {
    /* 错误态已由 state-block 呈现 */
  }
}

function switchKind(next: ActivityKind): void {
  if (kind.value === next) {
    return;
  }

  kind.value = next;
  reload();
}

onLoad((query) => {
  if (query?.kind === 'favorites') {
    kind.value = 'favorites';
  }

  if (enabled.value) {
    reload();
  }
});

onPullDownRefresh(async () => {
  if (enabled.value) {
    await reload();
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
.activity {
  padding: $hui-gap-page-x 0;
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    padding: 0 $hui-gap-page-x;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.seg {
  display: flex;
  margin: 0 $hui-gap-page-x;
  padding: $hui-spacing-xs;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-pill;

  &__item {
    flex: 1;
    text-align: center;
    line-height: 64rpx;
    border-radius: $hui-radius-pill;

    &--on {
      background: $hui-color-primary-light;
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

.notice {
  display: flex;
  align-items: center;
  margin: $hui-spacing-base $hui-gap-page-x;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color-subtle;
  border-radius: $hui-radius-base;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__text {
    flex: 1;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }
}
</style>
