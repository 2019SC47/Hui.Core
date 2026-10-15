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
      <text class="notice__text">{{ noticeText }}</text>
      <text
        v-if="kind === 'history' && totalCount > 0"
        class="notice__clear"
        :class="{ 'notice__clear--busy': clearing }"
        hover-class="hui-press"
        @tap="clearAllHistory"
      >
        清空全部
      </text>
    </view>

    <view v-if="kind === 'favorites'" class="folder-entry" hover-class="hui-press" @tap="toFolders">
      <view class="hui-icon is-sm folder-entry__icon hui-icon--folder" />
      <text class="folder-entry__text">收藏夹目录</text>
      <text class="folder-entry__stat">{{ folders.length }} 个</text>
      <view class="hui-icon is-xs folder-entry__arrow hui-icon--chevron-right" />
    </view>

    <state-block :state="state" :error-text="errorText" @retry="reload" empty-text="你还没有发布过动态">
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
          :time-text="atText(item)"
          :available="item.available"
          :actionable="kind === 'history' || canFolder(item)"
          :action-text="kind === 'history' ? '移除' : '收进夹'"
          :acting="deletingKey === itemKey(item) || addingKey === itemKey(item)"
          @action="onCardAction(item)"
        />
        <view v-if="loadingMore" class="activity__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="activity__hint">没有更多了</view>
      </view>
    </state-block>

    <view v-if="pickerOpen" class="picker">
      <view class="picker__scrim" @tap="closePicker" />
      <view class="picker__panel">
        <text class="picker__title">收进收藏夹</text>
        <text class="picker__hint">只能收进已收藏的内容，移出收藏夹不会取消收藏。</text>

        <scroll-view v-if="folders.length" class="picker__scroll" scroll-y :show-scrollbar="false">
          <view
            v-for="folder in folders"
            :key="folder.id"
            class="picker__item"
            :class="{ 'picker__item--busy': addingId === folder.id }"
            hover-class="hui-press"
            @tap="addToFolder(folder)"
          >
            <text class="picker__name hui-ellipsis">{{ folder.name }}</text>
            <text class="hui-chip is-pill picker__count">{{ folder.count }} 条</text>
          </view>
        </scroll-view>
        <text v-else class="picker__empty">还没有收藏夹，先去新建一个。</text>

        <view class="picker__foot">
          <view class="picker__ghost" hover-class="hui-press" @tap="closePicker">取消</view>
          <view class="picker__ghost picker__ghost--strong" hover-class="hui-press" @tap="toFolders">
            管理收藏夹
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import {
  addFavoriteFolderItem,
  clearHistory,
  listFavoriteFolders,
  listMyFavorites,
  listMyHistory,
  listMyLikes,
  removeHistory,
  type ContentActivity,
  type FavoriteFolder,
} from '@/api/recommend';
import { usePagedList } from '@/composables/use-paged-list';
import { useUsersStore } from '@/stores/users';
import { requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { timeAgo } from '@/utils/format';
import { showConfirm, showToast, toastError } from '@/utils/ui';

type ActivityKind = 'likes' | 'favorites' | 'history';

/** 服务端只允许这四类内容进收藏夹，游戏内容没有入夹入口。 */
const FOLDER_TYPES = ['blog', 'forum', 'space', 'video'];

const users = useUsersStore();

const tabs: Array<{ key: ActivityKind; name: string }> = [
  { key: 'likes', name: '我的点赞' },
  { key: 'favorites', name: '我的收藏' },
  { key: 'history', name: '浏览历史' },
];

/** 三个页签共用一份页面：服务端查询只有分页参数，所以不做内容类型筛选，也不在前端过滤分页结果。 */
const NOTICES: Record<ActivityKind, string> = {
  likes: '按点赞时间倒序，内容被作者删除或隐藏后会显示为失效。',
  favorites: '按收藏时间倒序，内容被作者删除或隐藏后会显示为失效。',
  history: '按最后一次浏览时间倒序，同一内容只留一条记录。',
};

const kind = ref<ActivityKind>('likes');
const enabled = ref(requireLogin());

const noticeText = computed(() => NOTICES[kind.value]);

/** 三页的动作语义不同，时间前带上动词才看得出这一行是什么记录。 */
const ACTION_TEXT: Record<ActivityKind, string> = {
  likes: '点赞于',
  favorites: '收藏于',
  history: '最后访问',
};

function atText(item: ContentActivity): string {
  return `${ACTION_TEXT[kind.value]} ${timeAgo(item.at)}`;
}

const { items, state, errorText, loadingMore, finished, totalCount, replaceItems, load, loadMore } =
  usePagedList(async (pageIndex, pageSize) => {
    const query = { pageIndex, pageSize };
    const result =
      kind.value === 'likes'
        ? await listMyLikes(query)
        : kind.value === 'favorites'
          ? await listMyFavorites(query)
          : await listMyHistory(query);

    users.seedAuthors(result.items);

    return result;
  });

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

const folders = ref<FavoriteFolder[]>([]);
const pickerOpen = ref(false);
const pickerItem = ref<ContentActivity | null>(null);
const addingId = ref('');

const addingKey = computed(() => (pickerItem.value ? itemKey(pickerItem.value) : ''));

function itemKey(item: ContentActivity): string {
  return `${item.contentType}:${item.contentId}`;
}

/** 失效内容与不支持入夹的类型（游戏）都不给入口，避免点了必然报错。 */
function canFolder(item: ContentActivity): boolean {
  return kind.value === 'favorites' && item.available && FOLDER_TYPES.includes(item.contentType);
}

async function loadFolders(): Promise<void> {
  try {
    folders.value = await listFavoriteFolders();
  } catch {
    // 入口计数只是补充信息，失败时保留上一次的或 0，不挡住列表。
  }
}

function openPicker(item: ContentActivity): void {
  pickerItem.value = item;
  pickerOpen.value = true;
}

function closePicker(): void {
  pickerOpen.value = false;
  pickerItem.value = null;
}

function toFolders(): void {
  navigateTo('/pages/me/folders');
}

/** 服务端入夹是幂等的，重复收录不报错，所以这里只按当前夹做防抖。 */
async function addToFolder(folder: FavoriteFolder): Promise<void> {
  const item = pickerItem.value;
  if (!item || addingId.value) {
    return;
  }

  addingId.value = folder.id;
  try {
    await addFavoriteFolderItem(folder.id, { contentType: item.contentType, contentId: item.contentId });
    showToast(`已收进「${folder.name}」`, 'success');
    closePicker();
    const target = folders.value.find((row) => row.id === folder.id);
    if (target) {
      target.count += 1;
    }
  } catch (error) {
    toastError(error, '收录失败');
  } finally {
    addingId.value = '';
  }
}

const deletingKey = ref('');
const clearing = ref(false);

/** 历史行尾动作是移除记录，其余页签仍是收藏夹入口，共用一个卡片动作入口分派。 */
function onCardAction(item: ContentActivity): void {
  if (kind.value === 'history') {
    void removeHistoryRow(item);
    return;
  }

  openPicker(item);
}

/** 单删只影响这一条浏览记录；成功后本地移除该行并同步总数，不整页重拉。 */
async function removeHistoryRow(item: ContentActivity): Promise<void> {
  const key = itemKey(item);
  if (deletingKey.value) {
    return;
  }

  const confirmed = await showConfirm('仅移除这条浏览记录，点赞与收藏不受影响。', '移除浏览记录');
  if (!confirmed) {
    return;
  }

  deletingKey.value = key;
  try {
    await removeHistory(item.contentType, item.contentId);
    totalCount.value = Math.max(0, totalCount.value - 1);
    replaceItems(items.value.filter((row) => itemKey(row) !== key));
    showToast('已移除', 'success');
  } catch (error) {
    toastError(error, '移除失败');
  } finally {
    deletingKey.value = '';
  }
}

async function clearAllHistory(): Promise<void> {
  if (clearing.value) {
    return;
  }

  const confirmed = await showConfirm('清空后不再保留任何浏览记录，点赞与收藏不受影响。', '清空浏览历史');
  if (!confirmed) {
    return;
  }

  clearing.value = true;
  try {
    await clearHistory();
    showToast('已清空', 'success');
    await reload();
  } catch (error) {
    toastError(error, '清空失败');
  } finally {
    clearing.value = false;
  }
}

onLoad((query) => {
  if (query?.kind === 'favorites' || query?.kind === 'history') {
    kind.value = query.kind;
  }
});

/* onShow 一定晚于 onLoad：首屏在这里拉，从收藏夹管理页返回时顺带刷新目录条数。 */
onShow(() => {
  if (!enabled.value) {
    return;
  }

  reload();
  if (kind.value === 'favorites') {
    void loadFolders();
  }
});

onPullDownRefresh(async () => {
  if (enabled.value) {
    await reload();
    if (kind.value === 'favorites') {
      void loadFolders();
    }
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

  /* 清空是不可逆动作，用危险色与正文区分，点击前必过确认框 */
  &__clear {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-color-danger;
    border-radius: $hui-radius-sm;

    &--busy {
      color: $hui-text-color-disabled;
    }
  }
}

/* 收藏页签把收藏夹目录顶出来，这一页只做流水，目录管理去专门页 */
.folder-entry {
  display: flex;
  align-items: center;
  margin: 0 $hui-gap-page-x $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-spacing-base;
  background: $hui-bg-color;
  border: $hui-hairline;
  border-radius: $hui-radius-lg;

  &__icon {
    flex-shrink: 0;
    margin-right: $hui-spacing-xs;
  }

  &__text {
    flex: 1;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }

  &__stat {
    flex-shrink: 0;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__arrow {
    flex-shrink: 0;
    margin-left: $hui-spacing-xs;
  }
}

.picker {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  display: flex;
  align-items: flex-end;

  /* 令牌里没有遮罩色，用正文深色 + 透明度压暗背景，不新写字面色值 */
  &__scrim {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    background: $hui-text-color;
    opacity: 0.42;
  }

  &__panel {
    position: relative;
    width: 100%;
    padding: $hui-spacing-base $hui-gap-page-x;
    padding-bottom: calc(#{$hui-spacing-base} + env(safe-area-inset-bottom));
    background: $hui-bg-color;
    border-radius: $hui-radius-xl $hui-radius-xl 0 0;
    box-shadow: $hui-shadow-pop;
  }

  &__title {
    display: block;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-semibold;
    color: $hui-text-color;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
  }

  &__scroll {
    max-height: 480rpx;
    margin-top: $hui-spacing-sm;
  }

  &__item {
    display: flex;
    align-items: center;
    min-height: $hui-tap-height;
    padding: $hui-spacing-xs 0;
    border-bottom: $hui-hairline;

    &:last-child {
      border-bottom: none;
    }

    &--busy {
      opacity: 0.6;
    }
  }

  &__name {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-base;
    color: $hui-text-color;
  }

  &__count {
    flex-shrink: 0;
    margin-left: $hui-spacing-sm;
  }

  &__empty {
    display: block;
    padding: $hui-spacing-base 0;
    font-size: $hui-font-size-sm;
    text-align: center;
    color: $hui-text-color-secondary;
  }

  &__foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    margin-top: $hui-spacing-sm;
  }

  &__ghost {
    display: flex;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-base;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-base;
    color: $hui-text-color-secondary;
    border-radius: $hui-radius-pill;

    &--strong {
      color: $hui-color-primary-text;
      font-weight: $hui-font-weight-medium;
    }
  }
}
</style>
