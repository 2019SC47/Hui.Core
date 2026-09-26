<template>
  <view class="discover">
    <view class="notice">
      <view class="hui-icon is-xs notice__icon hui-icon--hot" />
      <text class="notice__text">推荐按你的关注与最近浏览排序，点「不感兴趣」后这类内容不再出现。</text>
    </view>

    <state-block :state="state" :error-text="errorText" @retry="reload">
      <view class="discover__list">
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
          :tag-text="item.reason"
          :time-text="timeAgo(item.publishedAt)"
          available
          hideable
          :hiding="hidingId === hideKey(item)"
          @hide="hide(item)"
        />
        <view v-if="loadingMore" class="discover__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="discover__hint">没有更多推荐了，稍后再来看看</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { hideItem, listHome, type RecommendItem } from '@/api/recommend';
import { useCursorList } from '@/composables/use-cursor-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { timeAgo } from '@/utils/format';
import { showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

/** 推荐流要登录才有人群与关注数据，游客进来先被守卫送回登录页。 */
const enabled = ref(requireLogin());
const hidingId = ref('');

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = useCursorList(
  async (cursor) => {
    const feed = await listHome(cursor);

    seedAuthors(feed.items);

    return feed;
  }
);

/** 卡片内联了作者昵称与头像，直接进缓存复用头像组件，不再发一次批量用户请求。 */
function seedAuthors(list: RecommendItem[]): void {
  list.forEach((item) => {
    if (item.authorId) {
      users.merge({ id: item.authorId, account: '', nickname: item.authorName, avatar: item.authorAvatar });
    }
  });
}

function hideKey(item: RecommendItem): string {
  return `${item.contentType}:${item.contentId}`;
}

async function reload(): Promise<void> {
  try {
    await load(true);
  } catch {
    /* 错误态已由 state-block 呈现 */
  }
}

async function hide(item: RecommendItem): Promise<void> {
  if (hidingId.value) {
    return;
  }

  hidingId.value = hideKey(item);
  try {
    await hideItem(item.contentType, item.contentId);
    replaceItems(items.value.filter((row) => hideKey(row) !== hideKey(item)));
    showToast('已减少这类推荐', 'success');
  } catch (error) {
    toastError(error, '操作失败');
  } finally {
    hidingId.value = '';
  }
}

onLoad(() => {
  if (enabled.value) {
    reload();
  }
});

/** 守卫跳转登录是异步的，回到本页时本地状态已翻转，这里按当前登录态决定是否加载。 */
onShow(() => {
  if (!enabled.value && requireLogin()) {
    enabled.value = true;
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
.discover {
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

.notice {
  display: flex;
  align-items: center;
  margin: 0 $hui-gap-page-x $hui-spacing-base;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-color-primary-light;
  border-radius: $hui-radius-base;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__text {
    flex: 1;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-color-primary-text;
  }
}
</style>
