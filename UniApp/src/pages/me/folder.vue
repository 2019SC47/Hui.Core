<template>
  <view class="folder">
    <view v-if="meta" class="head">
      <text class="head__name">{{ meta.name }}</text>
      <text v-if="meta.description" class="head__desc">{{ meta.description }}</text>
      <view class="head__tags">
        <text class="hui-chip is-pill head__chip">{{ totalCount }} 条内容</text>
        <text class="hui-chip is-pill head__chip">{{ meta.isPublic ? '公开' : '私密' }}</text>
      </view>
    </view>

    <view class="notice">
      <view class="hui-icon is-xs notice__icon hui-icon--collect" />
      <text class="notice__text">按收进夹的时间倒序。点「移出」只会从本夹移除，原收藏仍然保留。</text>
    </view>

    <state-block :state="state" :error-text="errorText" empty-text="这个收藏夹还是空的" @retry="reload">
      <view class="folder__list">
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
          :time-text="`收进夹于 ${timeAgo(item.at)}`"
          :available="item.available"
          actionable
          action-text="移出"
          :acting="removingKey === itemKey(item)"
          @action="remove(item)"
        />
        <view v-if="loadingMore" class="folder__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="folder__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app';
import {
  listFavoriteFolderItems,
  listFavoriteFolders,
  removeFavoriteFolderItem,
  type ContentActivity,
  type FavoriteFolder,
} from '@/api/recommend';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

const users = useUsersStore();

const folderId = ref('');
/** 服务端没有单夹查询接口，头部信息从收藏夹列表里按 ID 取，缺条目就当没有头部。 */
const folders = ref<FavoriteFolder[]>([]);
const meta = computed(() => folders.value.find((folder) => folder.id === folderId.value));

const enabled = ref(requireLogin());
const removingKey = ref('');

const { items, state, errorText, loadingMore, finished, totalCount, load, loadMore } = usePagedList(
  async (pageIndex, pageSize) => {
    const result = await listFavoriteFolderItems(folderId.value, { pageIndex, pageSize });

    users.seedAuthors(result.items);

    return result;
  }
);

function itemKey(item: ContentActivity): string {
  return `${item.contentType}:${item.contentId}`;
}

async function loadFolders(): Promise<void> {
  try {
    folders.value = await listFavoriteFolders();
  } catch {
    // 头部只是补充信息，拉取失败不影响夹内列表。
  }
}

async function reload(): Promise<void> {
  try {
    await load(true);
  } catch {
    /* 错误态已由 state-block 呈现 */
  }
}

/** 移出后本地删行就够了：服务端按收录时间倒序，少一条不会让后面的页错位。 */
async function remove(item: ContentActivity): Promise<void> {
  if (removingKey.value) {
    return;
  }

  const accepted = await showConfirm(
    `把「${item.title || '该内容'}」移出收藏夹？原收藏不会取消。`,
    '移出收藏夹'
  );
  if (!accepted) {
    return;
  }

  removingKey.value = itemKey(item);
  try {
    await removeFavoriteFolderItem(folderId.value, item.contentType, item.contentId);
    items.value = items.value.filter((row) => row !== item);
    totalCount.value = Math.max(0, totalCount.value - 1);
    state.value = items.value.length ? 'ready' : 'empty';
    showToast('已移出', 'success');
  } catch (error) {
    toastError(error, '移出失败');
  } finally {
    removingKey.value = '';
  }
}

onLoad((query) => {
  folderId.value = String(query?.id ?? '');
  if (!folderId.value) {
    state.value = 'error';
    errorText.value = '缺少收藏夹参数';
    return;
  }

  if (query?.name) {
    uni.setNavigationBarTitle({ title: decodeURIComponent(String(query.name)) });
  }

  if (enabled.value) {
    void loadFolders();
    reload();
  }
});

onPullDownRefresh(async () => {
  if (enabled.value && folderId.value) {
    await Promise.all([loadFolders(), reload()]);
  }
  uni.stopPullDownRefresh();
});

onReachBottom(() => {
  if (enabled.value && folderId.value) {
    loadMore();
  }
});
</script>

<style lang="scss" scoped>
.folder {
  min-height: 100vh;
  padding-bottom: $hui-spacing-base;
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

.head {
  padding: $hui-spacing-base $hui-gap-page-x;
  background: $hui-color-primary-light;

  &__name {
    display: block;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: $hui-line-height-tight;
    color: $hui-color-primary-text;
  }

  &__desc {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-sm;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__tags {
    display: flex;
    align-items: center;
    margin-top: $hui-spacing-sm;
  }

  &__chip {
    margin-right: $hui-spacing-xs;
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
