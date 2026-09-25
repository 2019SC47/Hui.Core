<template>
  <view class="feed">
    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有动态"
      empty-hint="点击右下角 + 发布第一条"
      @retry="reload"
    >
      <view class="feed__list">
        <template v-for="group in dayGroups">
          <time-split v-if="group.label" :key="`day-${group.date}`" :label="group.label" />
          <space-post-card
            v-for="post in group.posts"
            :key="post.id"
            :post="post"
            @open="openPost"
            @author="openAuthor"
          />
        </template>
        <view v-if="loadingMore" class="feed__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="feed__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="toPost">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listPosts, type SpacePost } from '@/api/space';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { toastError } from '@/utils/ui';

const users = useUsersStore();

const { items, state, errorText, loadingMore, finished, load, loadMore } = usePagedList((pageIndex, pageSize) =>
  listPosts({ pageIndex, pageSize })
);

watch(items, (list) => users.ensure(list.map((post) => post.userId)), { immediate: true });

/** 纯展示层按天分组：日期直接取列表项自带的 createdAt，不新增任何数据请求。 */
const dayGroups = computed(() => {
  const groups: Array<{ date: string; label: string; posts: SpacePost[] }> = [];

  for (const post of items.value) {
    const created = new Date(post.createdAt);
    const dateKey = Number.isNaN(created.getTime())
      ? ''
      : `${created.getFullYear()}-${created.getMonth() + 1}-${created.getDate()}`;
    const last = groups[groups.length - 1];

    if (last && last.date === dateKey) {
      last.posts.push(post);
      continue;
    }

    groups.push({ date: dateKey, label: dayLabel(created), posts: [post] });
  }

  return groups;
});

function dayLabel(date: Date): string {
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const today = new Date();
  const diffDays = Math.round(
    (new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() -
      new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) /
      86_400_000
  );

  if (diffDays <= 0) {
    return '今天';
  }

  if (diffDays === 1) {
    return '昨天';
  }

  if (date.getFullYear() === today.getFullYear()) {
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  }

  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function openPost(id: string): void {
  navigateTo(`/pages/space/detail?id=${id}`);
}

function openAuthor(userId: string): void {
  navigateTo(`/pages/space/user?userId=${userId}`);
}

function toPost(): void {
  if (requireLogin()) {
    navigateTo('/pages/space/post');
  }
}

/** 发布、评论、点赞之后回到列表要拿到最新计数，服务端按创建时间倒序。 */
onShow(() => {
  void reload();
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  void loadMore().catch(toastError);
});
</script>

<style lang="scss" scoped>
.feed {
  min-height: 100vh;
  background: $hui-bg-color-page;

  &__list {
    display: flex;
    flex-direction: column;
    padding: 0 $hui-gap-page-x 200rpx;
    gap: $hui-spacing-sm;
  }

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

.fab {
  position: fixed;
  right: $hui-gap-page-x;
  bottom: calc(160rpx + env(safe-area-inset-bottom));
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
