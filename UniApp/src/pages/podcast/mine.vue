<template>
  <view class="mine">
    <view class="tip">
      <text class="tip__text">这里是你创建的全部专辑，包含草稿；只有已发布的专辑才会出现在全站播客里被别人搜到。</text>
    </view>

    <state-block
      :state="state"
      :error-text="errorText"
      empty-text="还没有创建播客"
      empty-hint="点右下角 + 建第一张专辑"
      @retry="reload"
    >
      <view class="mine__list">
        <view v-for="podcast in items" :key="podcast.id" class="mine__row">
          <podcast-card :podcast="podcast" />
          <view class="mine__actions">
            <text v-if="podcast.status !== 1" class="mine__status">{{ podcastStatusText(podcast.status) }}</text>
            <view class="mine__action" hover-class="hui-press" @tap="editPodcast(podcast)">
              <view class="hui-icon is-xs mine__action-icon hui-icon--edit" />
              <text>编辑</text>
            </view>
            <view class="mine__action" hover-class="hui-press" @tap="manageEpisodes(podcast)">
              <view class="hui-icon is-xs mine__action-icon hui-icon--audio" />
              <text>单集 {{ podcast.episodeCount }}</text>
            </view>
          </view>
        </view>
        <view v-if="loadingMore" class="mine__hint">加载中…</view>
        <view v-else-if="finished && items.length" class="mine__hint">没有更多了</view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="toEditor">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { onPullDownRefresh, onReachBottom, onShow } from '@dcloudio/uni-app';
import { listMyPodcasts, type Podcast } from '@/api/podcast';
import { usePagedList } from '@/composables/use-paged-list';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { podcastStatusText } from '@/utils/podcast-admin';

const { items, state, loadingMore, finished, errorText, load, loadMore } = usePagedList<Podcast>(
  (pageIndex, pageSize) => listMyPodcasts({ pageIndex, pageSize }),
);

function reload(): Promise<void> {
  return load(true);
}

/** 服务端按登录用户过滤，状态直接来自专辑行，不再由列表页把 status=1 带进编辑页。 */
function editPodcast(podcast: Podcast): void {
  navigateTo(`/pages/podcast/editor?id=${podcast.id}`);
}

function manageEpisodes(podcast: Podcast): void {
  navigateTo(`/pages/podcast/episodes?id=${podcast.id}`);
}

function toEditor(): void {
  if (requireLogin()) {
    navigateTo('/pages/podcast/editor');
  }
}

/** 编辑或新增单集回来要看到最新期数与状态；未登录时先走登录跳转。 */
onShow(() => {
  if (currentUserId()) {
    void reload();
    return;
  }

  requireLogin();
});

onReachBottom(() => {
  void loadMore();
});

onPullDownRefresh(async () => {
  await reload();
  uni.stopPullDownRefresh();
});
</script>

<style lang="scss" scoped>
.mine {
  min-height: 100vh;
  padding-bottom: 200rpx;
  background: $hui-bg-color-page;

  &__list {
    display: flex;
    flex-direction: column;
    margin: 0 $hui-gap-page-x;
    overflow: hidden;
    background: $hui-bg-color;
    border-radius: $hui-radius-lg;
  }

  &__row {
    display: flex;
    flex-direction: column;
  }

  &__actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding: 0 $hui-spacing-md $hui-spacing-md;
  }

  &__status {
    flex: none;
    margin-right: auto;
    padding: 0 $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
    background: $hui-fill;
    border-radius: $hui-radius-pill;
  }

  &__action {
    display: flex;
    align-items: center;
    height: $hui-tap-height;
    margin-left: $hui-spacing-sm;
    padding: 0 $hui-spacing-base;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
    border: $hui-hairline;
    border-radius: $hui-radius-pill;
  }

  &__action-icon {
    margin-right: $hui-spacing-xs;
  }

  &__hint {
    padding: $hui-spacing-base $hui-spacing-md;
    font-size: $hui-font-size-xs;
    text-align: center;
    color: $hui-text-color-secondary;
  }
}

/* 数据源边界写在页面上：/podcasts/mine 含草稿，全站列表只出已发布 */
.tip {
  padding: $hui-spacing-sm $hui-gap-page-x;

  &__text {
    font-size: $hui-font-size-xs;
    line-height: $hui-line-height-base;
    color: $hui-text-color-secondary;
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
