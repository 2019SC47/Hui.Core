<template>
  <view class="mine">
    <view class="tip">
      <text class="tip__text">这里是别人能搜到的已发布专辑；存为草稿的专辑不进全站列表，请在创建完成后直接进单集管理继续维护。</text>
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
        <view v-if="loading" class="mine__hint">加载中…</view>
        <view v-else-if="incomplete" class="mine__hint">专辑检索到上限，列表可能不完整，可去「播客」页按标题搜索</view>
      </view>
    </state-block>

    <view class="fab" hover-class="hui-press-dark" @tap="toEditor">
      <view class="hui-icon is-md hui-icon--plus is-inverse" />
    </view>
  </view>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app';
import { listPodcastsCreatedByMe, type Podcast } from '@/api/podcast';
import { ApiError } from '@/api/types';
import type { ListState } from '@/composables/use-paged-list';
import { useAuthStore } from '@/stores/auth';
import { currentUserId, requireLogin } from '@/utils/auth-guard';
import { navigateTo } from '@/utils/navigate';
import { toastError } from '@/utils/ui';

const auth = useAuthStore();

const items = ref<Podcast[]>([]);
const state = ref<ListState>('loading');
const errorText = ref('加载失败');
const loading = ref(false);
/** 服务端匹配集超过扫描上限时给出提示，不假装这就是全部。 */
const incomplete = ref(false);

async function reload(): Promise<void> {
  if (!auth.account || !auth.userId) {
    errorText.value = '本地缺少登录账号信息，请重新登录后再试';
    state.value = 'error';
    return;
  }

  loading.value = true;
  if (!items.value.length) {
    state.value = 'loading';
  }

  try {
    const scan = await listPodcastsCreatedByMe(auth.account, auth.userId);
    items.value = scan.items;
    incomplete.value = !scan.complete;
    state.value = scan.items.length ? 'ready' : 'empty';
  } catch (error) {
    errorText.value = error instanceof ApiError && error.message ? error.message : '加载失败';
    if (!items.value.length) {
      state.value = 'error';
    } else {
      toastError(error);
    }
  } finally {
    loading.value = false;
  }
}

/** 这一页的数据源固定只出已发布专辑，所以编辑与单集管理都能确定地把状态带过去。 */
function editPodcast(podcast: Podcast): void {
  navigateTo(`/pages/podcast/editor?id=${podcast.id}&status=1`);
}

function manageEpisodes(podcast: Podcast): void {
  navigateTo(`/pages/podcast/episodes?id=${podcast.id}&status=1`);
}

function toEditor(): void {
  if (requireLogin()) {
    navigateTo('/pages/podcast/editor');
  }
}

/** 编辑或新增单集回来要看到最新期数；未登录时先走登录跳转。 */
onShow(() => {
  if (currentUserId()) {
    void reload();
    return;
  }

  requireLogin();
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
    justify-content: flex-end;
    padding: 0 $hui-spacing-md $hui-spacing-md;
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

/* 数据源边界必须写在页面上：Core 没有作者维度的专辑列表，草稿确实列不出来 */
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
