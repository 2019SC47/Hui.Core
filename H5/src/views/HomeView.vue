<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import * as notificationApi from '@/api/modules/notification';
import * as spaceApi from '@/api/modules/space';
import * as videoApi from '@/api/modules/video';
import PostCard from '@/components/PostCard.vue';
import StateBlock from '@/components/StateBlock.vue';
import { usePagedList } from '@/composables/usePagedList';
import { useExposureTrack, track } from '@/composables/useRecommendTrack';
import { useRequireLogin } from '@/composables/useRequireLogin';
import { useAuthStore } from '@/stores/auth';
import type { SpacePostDto } from '@/types/space';
import type { VideoDto } from '@/types/video';
import { formatCount, formatDuration } from '@/utils/format';
import { RECOMMEND_CONTENT_TYPE } from '@/utils/recommend-track';

const router = useRouter();
const auth = useAuthStore();
const requireLogin = useRequireLogin();

/** 首页功能宫格：两排 4 列，实色图标块 + 短标签（对齐参考图） */
interface HomeEntry {
  name: string;
  label: string;
  icon: string;
  iconfont?: string;
  color: string;
}

const entries: HomeEntry[] = [
  { name: 'chat', label: '聊天', icon: '', iconfont: 'icon-xiaoxi', color: 'app-icon--green' },
  { name: 'video', label: '视频', icon: 'video-o', color: 'app-icon--red' },
  { name: 'disk', label: '网盘', icon: 'apps-o', color: 'app-icon--blue' },
  { name: 'blog', label: '博客', icon: 'notes-o', color: 'app-icon--orange' },
  { name: 'podcast', label: '播客', icon: 'music-o', color: 'app-icon--purple' },
  { name: 'forum', label: '论坛', icon: 'comment-o', color: 'app-icon--teal' },
  { name: 'mall', label: '商城', icon: '', iconfont: 'icon-shangcheng', color: 'app-icon--pink' },
  { name: 'disk-share', label: '分享提取', icon: 'down', color: 'app-icon--cyan' },
];

const { items, loading, refreshing, finished, error, loaded, totalCount, load, reload, refresh } =
  usePagedList<SpacePostDto>((pageIndex, pageSize) => spaceApi.getPosts({ pageIndex, pageSize }));

/** 推荐视频：Core 无「继续观看」列表接口，首页这里取最新一批视频顶替参考图的横向卡片位 */
const videos = ref<VideoDto[]>([]);

function videoDuration(video: VideoDto): string {
  return formatDuration(video.durationSeconds);
}

async function loadVideos() {
  try {
    const page = await videoApi.getVideos({ pageIndex: 1, pageSize: 6 });
    videos.value = page.items;
  } catch {
    // 视频位是首页附加内容，失败直接不显示这一栏，不影响动态流
    videos.value = [];
  }
}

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
  void loadVideos();
});
</script>

<template>
  <div ref="pageEl" class="home-page">
    <header class="home-top">
      <div class="home-top__main">
        <h1 class="home-brand">PEMS</h1>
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
      <section class="home-banner cover-grad--banner">
        <div class="home-banner__body">
          <p class="home-banner__kicker">PEMS · 社区</p>
          <p class="home-banner__line">记录热爱的事</p>
          <p class="home-banner__line">遇见合拍的人</p>
        </div>
      </section>

      <nav class="app-grid home-tiles">
        <router-link
          v-for="entry in entries"
          :key="entry.name"
          class="tile"
          :to="{ name: entry.name }"
        >
          <span class="app-icon" :class="entry.color">
            <van-icon v-if="entry.icon" :name="entry.icon" />
            <i v-else class="iconfont" :class="entry.iconfont" />
          </span>
          <span class="tile__label">{{ entry.label }}</span>
        </router-link>
      </nav>

      <template v-if="videos.length">
        <h2 class="section-head home-sec-head">
          推荐视频
          <router-link class="section-more" :to="{ name: 'video' }">
            更多
            <van-icon name="arrow" />
          </router-link>
        </h2>
        <div class="v-scroll">
          <router-link
            v-for="video in videos"
            :key="video.id"
            class="v-card"
            :to="{ name: 'video-detail', params: { id: video.id } }"
          >
            <div class="v-card__thumb">
              <van-image v-if="video.cover" class="v-card__img" :src="video.cover" fit="cover" />
              <span v-else class="v-card__img v-card__img--empty">
                <i class="iconfont icon-shipin" />
              </span>
              <span v-if="videoDuration(video) !== '00:00'" class="v-card__time num">
                {{ videoDuration(video) }}
              </span>
            </div>
            <p class="v-card__title">{{ video.title }}</p>
            <p class="v-card__meta">
              <van-icon name="play" />
              <span class="num">{{ formatCount(video.playCount) }}</span>
            </p>
          </router-link>
        </div>
      </template>

      <h2 class="section-head home-sec-head">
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
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 1px;
  line-height: 32px;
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

/* 渐变 banner 顶着参考图的照片位：反白文案压左，底部自带暗角 */
.home-banner {
  display: flex;
  align-items: flex-end;
  min-height: 132px;
  padding: var(--h5-gap-lg);
  border-radius: var(--h5-radius-card);
}

.home-banner__kicker {
  margin: 0 0 var(--h5-gap-sm);
  color: rgb(255 255 255 / 76%);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 2px;
}

.home-banner__line {
  margin: 0;
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
  text-shadow: 0 1px 8px rgb(0 0 0 / 26%);
}

.home-tiles {
  margin-top: var(--h5-gap-lg);
  margin-bottom: var(--h5-gap-lg);
}

.home-sec-head {
  margin: 0 0 var(--h5-gap-md);
}

/* 横向卡片带：负边距吃掉页面内边距，让卡片贴屏边滚动 */
.v-scroll {
  display: flex;
  gap: var(--h5-gap-md);
  margin: 0 calc(-1 * var(--h5-gap-lg)) var(--h5-gap-lg);
  padding: 0 var(--h5-gap-lg) 2px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  -webkit-overflow-scrolling: touch;
}

.v-scroll::-webkit-scrollbar {
  display: none;
}

.v-card {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--h5-gap-sm);
  width: 152px;
  color: inherit;
  scroll-snap-align: start;
  text-decoration: none;
}

.v-card:active {
  opacity: 0.7;
}

.v-card__thumb {
  position: relative;
  overflow: hidden;
  border-radius: var(--h5-radius-btn);
}

.v-card__img {
  display: block;
  width: 152px;
  height: 86px;
  background: var(--h5-fill);
}

.v-card__img--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--h5-text-tertiary);
  font-size: 24px;
}

.v-card__time {
  position: absolute;
  right: 6px;
  bottom: 6px;
  padding: 0 5px;
  border-radius: var(--h5-radius-chip);
  background: rgb(24 25 28 / 62%);
  color: #fff;
  font-size: 11px;
  line-height: 16px;
}

.v-card__title {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 13px;
  line-height: 18px;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.v-card__meta {
  display: flex;
  align-items: center;
  gap: 3px;
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 16px;
}
</style>
