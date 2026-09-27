<template>
  <view class="page">
    <view class="head">
      <view class="search">
        <view class="hui-icon is-sm search__icon hui-icon--search" />
        <input
          v-model="keywordInput"
          class="search__input"
          type="text"
          placeholder="搜索我的视频标题"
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
          :class="{ 'seg__item--on': statusKey === tab.key }"
          hover-class="hui-press"
          @tap="selectStatus(tab.key)"
        >
          <text class="seg__text">{{ tab.name }}</text>
        </view>
      </view>

      <text class="head__hint">UniApp 只观看与互动，投稿与编辑请走 H5 创作端</text>
    </view>

    <state-block :state="state" :error-text="errorText" :empty-text="emptyText" @retry="reload">
      <view class="list">
        <!-- 本页只列自己的视频（服务端按登录人过滤），长按即管理入口，不用再逐行判权限 -->
        <view
          v-for="video in items"
          :key="video.id"
          class="list__row"
          @longpress="manage(video)"
        >
          <video-card :video="video" />
        </view>
        <view v-if="loadingMore" class="list__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="list__hint">没有更多了</view>
      </view>
    </state-block>
  </view>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { deleteVideo, listMyVideos, type Video } from '@/api/video';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { showConfirm, showToast, toastError } from '@/utils/ui';

/** 状态页签：空串是「全部」档位，不发给服务端；Core 的 status 为 0 草稿 / 1 已发布 / 2 已下架。 */
type StatusKey = '' | '0' | '1' | '2';

const tabs: Array<{ key: StatusKey; name: string }> = [
  { key: '', name: '全部' },
  { key: '1', name: '已发布' },
  { key: '0', name: '草稿' },
  { key: '2', name: '已下架' },
];

const TAB_NAMES: Record<StatusKey, string> = {
  '': '全部视频',
  '1': '已发布',
  '0': '草稿',
  '2': '已下架',
};

const users = useUsersStore();
const keywordInput = ref('');
const keyword = ref('');
const statusKey = ref<StatusKey>('');

const { items, state, errorText, loadingMore, finished, load, loadMore, replaceItems } = usePagedList(
  (pageIndex, pageSize) =>
    listMyVideos({
      pageIndex,
      pageSize,
      status: statusKey.value === '' ? undefined : Number(statusKey.value),
      keyword: keyword.value || undefined,
    })
);

watch(items, (list) => users.seedAuthors(list), { immediate: true });

const emptyText = computed(() => `「${TAB_NAMES[statusKey.value]}」里还没有视频`);

async function reload(): Promise<void> {
  await load(true).catch(() => undefined);
}

function selectStatus(next: StatusKey): void {
  if (statusKey.value === next) {
    return;
  }

  statusKey.value = next;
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

/** 长按进管理菜单；服务端 DELETE /videos/{id} 只有作者成功（本页行天然是自己的）。 */
function manage(video: Video): void {
  uni.showActionSheet({
    itemList: ['删除视频'],
    success: () => {
      void removeVideo(video);
    },
  });
}

/** 删除成功只摘掉这一行，不整页重拉。 */
async function removeVideo(video: Video): Promise<void> {
  if (!(await showConfirm(`删除「${video.title}」后评论、弹幕与播放数据一并清除，不可恢复。`, '删除视频'))) {
    return;
  }

  try {
    await deleteVideo(video.id);
    replaceItems(items.value.filter((row) => row.id !== video.id));
    showToast('已删除', 'success');
  } catch (error) {
    toastError(error, '删除失败');
  }
}

/** 草稿箱跳转带 status=0，直接落到草稿页签。 */
onLoad((query) => {
  const status = query?.status;

  if (status === '0' || status === '1' || status === '2') {
    statusKey.value = status;
  }
});

let loginChecked = false;

onShow(() => {
  if (!loginChecked) {
    loginChecked = true;

    if (!requireLogin()) {
      return;
    }
  }

  if (currentUserId()) {
    void reload();
  }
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
.page {
  min-height: 100vh;
  padding-bottom: $hui-spacing-xl;
  background: $hui-bg-color-page;
}

.head {
  padding: $hui-spacing-sm 0 $hui-spacing-md;
  background: $hui-bg-color;
  border-bottom: $hui-hairline;

  &__hint {
    display: block;
    padding: $hui-spacing-sm $hui-gap-page-x 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-placeholder;
  }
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

.list {
  display: flex;
  flex-direction: column;
  gap: $hui-spacing-sm;
  margin: $hui-spacing-sm $hui-gap-page-x 0;

  &__hint {
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}
</style>
