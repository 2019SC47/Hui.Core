<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as notificationApi from '@/api/modules/notification';
import * as spaceApi from '@/api/modules/space';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useExposureTrack, track } from '@/composables/useRecommendTrack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import type { SpacePostDto } from '@/types/space';
import { RECOMMEND_CONTENT_TYPE } from '@/utils/recommend-track';

const router = useRouter();
const auth = useAuthStore();
const requireLogin = useRequireLogin();

/** 首页功能宫格：图标色块 + 短标签；icon 为空串时走 iconfont，magnet 只做功能辨识 */
interface HomeEntry {
  name: string;
  label: string;
  icon: string;
  iconfont?: string;
  magnet: string;
}

const entries: HomeEntry[] = [
  { name: 'search', label: '搜索', icon: 'search', magnet: 'magnet--blue' },
  { name: 'video', label: '视频', icon: 'video-o', magnet: 'magnet--pink' },
  { name: 'blog', label: '博客', icon: 'notes-o', magnet: 'magnet--amber' },
  { name: 'podcast', label: '播客', icon: 'music-o', magnet: 'magnet--purple' },
  { name: 'mall', label: '会员商城', icon: '', iconfont: 'icon-shangcheng', magnet: 'magnet--red' },
  { name: 'disk-share', label: '分享提取', icon: 'down', magnet: 'magnet--teal' },
];

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<SpacePostDto>((pageIndex, pageSize) => spaceApi.getPosts({ pageIndex, pageSize }));

/** 首页动态流即 H5 的推荐消费入口：条目进视口记 exposure、真实点击记 click */
const pageEl = ref<HTMLElement | null>(null);
const { rescan } = useExposureTrack(pageEl, RECOMMEND_CONTENT_TYPE.space);
watch(() => items.value.length, rescan);

function onFeedClick(event: MouseEvent) {
  const node = (event.target as HTMLElement).closest('[data-track-id]');
  if (node) {
    track(RECOMMEND_CONTENT_TYPE.space, node.getAttribute('data-track-id') || '', 'click');
  }
}

/** 通知未读数：null 表示未登录或没取到，此时不显示提醒也不按 0 处理 */
const unread = ref<number | null>(null);

async function loadUnread() {
  if (!auth.isLogin) {
    unread.value = null;
    return;
  }
  try {
    unread.value = await notificationApi.getUnreadCount();
  } catch {
    // 角标只是提醒，失败保留上一次结果，不打断首页浏览
  }
}

/** 首页匿名可浏览，未登录点铃铛先引导登录，而不是进通知页再被路由弹走 */
function openNotifications() {
  if (!requireLogin()) {
    return;
  }
  void router.push({ name: 'notifications' });
}

onMounted(() => {
  void reload();
  void loadUnread();
});
</script>

<template>
  <div ref="pageEl" class="home-page">
    <header class="home-top">
      <div class="home-top__main">
        <h1 class="home-brand">首页</h1>
        <p class="home-sub">{{ totalCount ? `${totalCount} 条动态` : '发现社区里的新内容' }}</p>
      </div>
      <div class="home-top__side">
        <router-link class="home-icon-btn" :to="{ name: 'search' }">
          <van-icon name="search" size="20" />
        </router-link>
        <button type="button" class="home-icon-btn" @click="openNotifications">
          <van-badge :dot="Boolean(unread)">
            <i class="iconfont icon-xiaoxi home-icon-font" />
          </van-badge>
        </button>
      </div>
    </header>

    <div class="page page--flush">
      <nav class="tile-grid home-tiles">
        <router-link
          v-for="entry in entries"
          :key="entry.name"
          class="tile"
          :to="{ name: entry.name }"
        >
          <span class="magnet" :class="entry.magnet">
            <van-icon v-if="entry.icon" :name="entry.icon" />
            <i v-else class="iconfont" :class="entry.iconfont" />
          </span>
          <span class="tile__label">{{ entry.label }}</span>
        </router-link>
      </nav>

      <h2 class="section-head home-feed-head">
        推荐动态
        <small v-if="totalCount">{{ totalCount }} 条</small>
      </h2>

      <van-pull-refresh v-model="refreshing" @refresh="refresh">
        <StateBlock
          :loading="!loaded && !error"
          :error="error && !items.length"
          :empty="loaded && !error && items.length === 0"
          empty-text="还没有动态"
          @retry="reload"
        >
          <van-list
            v-model:loading="loading"
            v-model:error="error"
            class="card-list"
            :immediate-check="false"
            :finished="finished"
            error-text="加载失败，点击重试"
            finished-text="没有更多了"
            @load="load"
            @click="onFeedClick"
          >
            <PostCard v-for="post in items" :key="post.id" :post="post" :data-track-id="post.id" />
          </van-list>
        </StateBlock>
      </van-pull-refresh>
    </div>
  </div>
</template>

<style scoped>
.home-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--h5-gap-md);
  padding: calc(env(safe-area-inset-top) + var(--h5-gap-lg)) var(--h5-gap-lg) var(--h5-gap-sm);
}

.home-brand {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  line-height: 30px;
}

.home-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.home-top__side {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-lg);
}

.home-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-text-secondary);
}

.home-icon-btn:active {
  opacity: 0.6;
}

.home-icon-font {
  font-size: 20px;
  line-height: 1;
}

.home-tiles {
  margin-bottom: var(--h5-gap-lg);
}

.home-feed-head {
  margin: 0 0 var(--h5-gap-md);
}
</style>
