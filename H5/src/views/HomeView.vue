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
      <router-link class="row-list home-entry" :to="{ name: 'search' }">
        <van-icon name="search" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">全站搜索</p>
          <p class="row__desc">搜索用户、视频、博客、论坛与播客</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'blog' }">
        <van-icon name="notes-o" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">博客</p>
          <p class="row__desc">看长文章，也可按标签和关键词检索</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'video' }">
        <van-icon name="video-o" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">视频</p>
          <p class="row__desc">看视频发弹幕，支持最热与点赞排序</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'podcast' }">
        <van-icon name="music-o" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">播客</p>
          <p class="row__desc">按专辑听单集，可订阅追更</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'mall' }">
        <i class="iconfont icon-shangcheng home-entry-icon" />
        <div class="row__main">
          <p class="row__title">会员商城</p>
          <p class="row__desc">IP 好物与预售定金，余额积分一站结算</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

      <router-link class="row-list home-entry" :to="{ name: 'disk-share' }">
        <van-icon name="down" size="20" class="home-entry-icon" />
        <div class="row__main">
          <p class="row__title">文件分享提取</p>
          <p class="row__desc">粘贴分享链接或提取码，无需登录即可下载</p>
        </div>
        <van-icon name="arrow" class="home-entry-arrow" />
      </router-link>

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

/* 博客专区入口：复用全局 row 基元，和动态列表保持同一行高语言 */
.home-entry {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  margin-bottom: var(--h5-gap-md);
  padding: 10px var(--h5-gap-md);
  color: inherit;
  text-decoration: none;
}

.home-entry:active {
  background: var(--h5-fill);
}

.home-entry-icon {
  flex: none;
  color: var(--h5-text-secondary);
}

i.iconfont.home-entry-icon {
  font-size: 20px;
}

.home-entry-arrow {
  flex: none;
  color: var(--van-gray-7);
  font-size: 14px;
}
</style>
