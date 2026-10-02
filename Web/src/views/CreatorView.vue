<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  Document,
  EditPen,
  Files,
  Headset,
  Plus,
  VideoCameraFilled,
  View,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { getMineVideos } from '@/api/modules/video';
import { getPosts as getBlogPosts } from '@/api/modules/blog';
import { getDraftCounts } from '@/api/modules/activity';
import type { VideoDto } from '@/types/video';
import type { BlogPostDto } from '@/types/blog';
import { useAuthStore } from '@/stores/auth';
import { formatRelativeTime } from '@/utils/format';

const router = useRouter();
const auth = useAuthStore();

const loading = ref(false);
const errorMsg = ref('');

const videoCount = ref(0);
const blogCount = ref(0);
const draftCount = ref(0);

interface WorkItem {
  id: string;
  type: 'video' | 'blog';
  title: string;
  cover: string | null;
  status: string;
  time: string;
  views: number;
}

const recentWorks = ref<WorkItem[]>([]);

const subNav = [
  { to: '/creator', label: '内容管理' },
  { to: '/creator/drafts', label: '草稿箱' },
  { to: '/creator/replies', label: '我的回复' },
];

async function loadCreatorData() {
  loading.value = true;
  errorMsg.value = '';

  try {
    const promises: Promise<any>[] = [
      getMineVideos({ pageIndex: 1, pageSize: 10 }),
      getDraftCounts().catch(() => ({ totalCount: 0 })),
    ];

    if (auth.userId) {
      promises.push(
        getBlogPosts({ authorId: auth.userId, pageIndex: 1, pageSize: 10 }).catch(() => ({
          items: [],
          totalCount: 0,
        })),
      );
    }

    const results = await Promise.all(promises);
    const videoRes = results[0];
    const draftRes = results[1];
    const blogRes = results[2];

    if (videoRes) {
      videoCount.value = videoRes.totalCount || 0;
    }
    if (draftRes) {
      draftCount.value = draftRes.totalCount || 0;
    }
    if (blogRes) {
      blogCount.value = blogRes.totalCount || 0;
    }

    const works: WorkItem[] = [];

    if (videoRes && videoRes.items) {
      videoRes.items.forEach((v: VideoDto) => {
        works.push({
          id: v.id,
          type: 'video',
          title: v.title,
          cover: v.cover || null,
          status: '已发布',
          time: v.publishedAt || '',
          views: v.playCount,
        });
      });
    }

    if (blogRes && blogRes.items) {
      blogRes.items.forEach((b: BlogPostDto) => {
        works.push({
          id: b.id,
          type: 'blog',
          title: b.title,
          cover: b.cover || null,
          status: '已发布',
          time: b.publishedAt || b.createdAt,
          views: b.viewCount,
        });
      });
    }

    works.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
    recentWorks.value = works;
  } catch (err: any) {
    errorMsg.value = err?.message || '获取创作数据失败，请重试';
  } finally {
    loading.value = false;
  }
}

function handleViewWork(work: WorkItem) {
  if (work.type === 'video') {
    router.push(`/video/${work.id}`);
  } else {
    router.push(`/blog/${work.id}`);
  }
}

function handleEditWork(work: WorkItem) {
  if (work.type === 'video') {
    router.push(`/video/edit/${work.id}`);
  } else {
    router.push(`/blog/edit/${work.id}`);
  }
}

onMounted(() => {
  loadCreatorData();
});
</script>

<template>
  <PageContainer>
    <div class="creator-header">
      <div>
        <h1 class="page-title">创作中心</h1>
        <p class="page-sub">管理并查看你创作的视频、博客和草稿</p>
      </div>

      <div class="quick-create-actions">
        <button type="button" class="create-btn primary" @click="router.push('/video/edit')">
          <el-icon :size="15"><VideoCameraFilled /></el-icon>
          <span>投稿视频</span>
        </button>
        <button type="button" class="create-btn outline" @click="router.push('/blog/edit')">
          <el-icon :size="15"><EditPen /></el-icon>
          <span>写博客</span>
        </button>
        <button type="button" class="create-btn outline" @click="router.push('/podcast/edit')">
          <el-icon :size="15"><Headset /></el-icon>
          <span>发布播客</span>
        </button>
        <button type="button" class="create-btn secondary" @click="router.push('/creator/drafts')">
          <el-icon :size="15"><Files /></el-icon>
          <span>草稿箱</span>
        </button>
      </div>
    </div>

    <!-- 子导航 -->
    <nav class="sub-nav">
      <router-link
        v-for="item in subNav"
        :key="item.to"
        :to="item.to"
        class="sub-link"
        :class="{ 'is-active': $route.path === item.to }"
      >
        {{ item.label }}
      </router-link>
    </nav>

    <!-- 真实内容统计卡片 -->
    <div class="stat-grid">
      <div class="stat-card">
        <span class="stat-icon video-icon">
          <el-icon :size="22"><VideoCameraFilled /></el-icon>
        </span>
        <div class="stat-info">
          <div class="stat-value">{{ videoCount }}</div>
          <div class="stat-label">视频投稿</div>
        </div>
      </div>

      <div class="stat-card">
        <span class="stat-icon blog-icon">
          <el-icon :size="22"><Document /></el-icon>
        </span>
        <div class="stat-info">
          <div class="stat-value">{{ blogCount }}</div>
          <div class="stat-label">专栏博客</div>
        </div>
      </div>

      <div class="stat-card" @click="router.push('/creator/drafts')">
        <span class="stat-icon draft-icon">
          <el-icon :size="22"><Files /></el-icon>
        </span>
        <div class="stat-info">
          <div class="stat-value">{{ draftCount }}</div>
          <div class="stat-label">本地与云草稿</div>
        </div>
      </div>
    </div>

    <!-- 作品列表与三态 -->
    <div class="content-card">
      <div class="card-head">
        <span class="head-title">最近作品</span>
        <span class="head-count">共 {{ recentWorks.length }} 篇展示</span>
      </div>

      <StateLoading v-if="loading" text="加载作品管理中..." />
      <StateError v-else-if="errorMsg" :description="errorMsg" @retry="loadCreatorData" />
      <StateEmpty
        v-else-if="!recentWorks.length"
        title="暂无已发布作品"
        description="点击右上角「写博客」开启你的数字创作之旅吧"
      />

      <div v-else class="table-container">
        <div class="table-head">
          <span class="col-title">标题与类型</span>
          <span class="col-views">浏览/播放</span>
          <span class="col-status">状态</span>
          <span class="col-time">更新时间</span>
          <span class="col-op">操作</span>
        </div>

        <div
          v-for="work in recentWorks"
          :key="`${work.type}-${work.id}`"
          class="table-row"
          @click="handleViewWork(work)"
        >
          <div class="col-title work-title-cell">
            <span class="work-badge" :class="work.type === 'video' ? 'badge-video' : 'badge-blog'">
              {{ work.type === 'video' ? '视频' : '专栏' }}
            </span>
            <span class="work-title" :title="work.title">{{ work.title }}</span>
          </div>

          <div class="col-views">
            <span class="views-text">{{ work.views }}</span>
          </div>

          <div class="col-status">
            <span class="status-pill published">已发布</span>
          </div>

          <div class="col-time">
            <span class="time-text">{{ formatRelativeTime(work.time) }}</span>
          </div>

          <div class="col-op">
            <button
              type="button"
              class="btn-edit-work"
              @click.stop="handleEditWork(work)"
            >
              编辑
            </button>
          </div>
        </div>
      </div>
    </div>
  </PageContainer>
</template>

<style scoped>
.creator-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20px;
}

.page-title {
  margin: 0 0 4px;
  font-size: 24px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
}

.quick-create-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.create-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  border: none;
}

.create-btn.primary {
  background: #00aeec;
  color: #ffffff;
}

.create-btn.primary:hover {
  background: #009cd6;
}

.create-btn.secondary {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  color: var(--text-primary);
}

.create-btn.secondary:hover {
  border-color: #00aeec;
  color: #00aeec;
}

.sub-nav {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.sub-link {
  padding: 6px 18px;
  border: 1px solid var(--border-color);
  border-radius: 20px;
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 13px;
  text-decoration: none;
  transition: all 0.2s ease;
}

.sub-link:hover {
  border-color: #00aeec;
  color: #00aeec;
}

.sub-link.is-active {
  background: #00aeec;
  color: #ffffff;
  border-color: #00aeec;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
  border-radius: 12px;
  background: var(--bg-card);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
}

.video-icon {
  background: rgba(0, 174, 236, 0.1);
  color: #00aeec;
}

.blog-icon {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.draft-icon {
  background: rgba(245, 158, 11, 0.1);
  color: #f59e0b;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.content-card {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 12px;
}

.head-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.head-count {
  font-size: 12px;
  color: var(--text-secondary);
}

.table-head {
  display: flex;
  align-items: center;
  padding: 10px 14px;
  font-size: 13px;
  color: var(--text-secondary);
  background: var(--bg-page);
  border-radius: 8px;
}

.table-row {
  display: flex;
  align-items: center;
  padding: 14px;
  border-bottom: 1px solid var(--border-color);
  cursor: pointer;
  transition: background 0.15s ease;
  font-size: 14px;
}

.table-row:last-child {
  border-bottom: none;
}

.table-row:hover {
  background: var(--hover-mask);
}

.col-title {
  flex: 1;
  min-width: 0;
}

.work-title-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.work-badge {
  flex-shrink: 0;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 500;
  color: #ffffff;
}

.badge-video {
  background: #00aeec;
}

.badge-blog {
  background: #10b981;
}

.work-title {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text-primary);
}

.col-views {
  flex: 0 0 100px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
}

.col-status {
  flex: 0 0 90px;
  text-align: center;
}

.status-pill {
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 500;
}

.status-pill.published {
  background: rgba(16, 185, 129, 0.1);
  color: #10b981;
}

.col-time {
  flex: 0 0 110px;
  text-align: right;
  color: var(--text-secondary);
  font-size: 12px;
}

.create-btn.outline {
  background: var(--bg-card);
  border: 1px solid #00aeec;
  color: #00aeec;
}

.create-btn.outline:hover {
  background: rgba(0, 174, 236, 0.08);
}

.col-op {
  flex: 0 0 70px;
  text-align: center;
}

.btn-edit-work {
  padding: 3px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-color, #e5e6eb);
  background: transparent;
  color: var(--text-regular, #4e5969);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-edit-work:hover {
  border-color: #00aeec;
  color: #00aeec;
}
</style>
