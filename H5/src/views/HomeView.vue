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

/** 首页功能宫格：图标色块 + 短标签；icon 为空串时走 iconfont */
interface HomeEntry {
  name: string;
  label: string;
  icon: string;
  iconfont?: string;
}

const entries: HomeEntry[] = [
  { name: 'search', label: '搜索', icon: 'search' },
  { name: 'blog', label: '博客', icon: 'notes-o' },
  { name: 'video', label: '视频', icon: 'video-o' },
  { name: 'podcast', label: '播客', icon: 'music-o' },
  { name: 'mall', label: '会员商城', icon: '', iconfont: 'icon-shangcheng' },
  { name: 'disk-share', label: '分享提取', icon: 'down' },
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
    <header class="cover cover--slim">
      <div class="page-head">
        <h1 class="page-title">首页</h1>
        <div class="home-head-side">
          <span v-if="totalCount" class="page-count num">{{ totalCount }} 条动态</span>
          <button type="button" class="home-bell" @click="openNotifications">
            <van-badge :dot="Boolean(unread)">
              <i class="iconfont icon-xiaoxi home-bell-icon" />
            </van-badge>
          </button>
        </div>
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
          <span class="magnet">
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
.home-head-side {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
}

/* 主色封面上的提醒点换成白色，否则和底色同色看不见 */
.home-bell {
  --van-badge-dot-color: var(--h5-on-cover);

  display: flex;
  align-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  margin-right: -6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--h5-on-cover);
}

.home-bell:active {
  opacity: 0.75;
}

.home-bell-icon {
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
