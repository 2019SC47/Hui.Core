<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { EditPen, Search } from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import Pagination from '@/components/Pagination.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import { getPosts, getTags } from '@/api/modules/blog';
import { useAuthStore } from '@/stores/auth';
import { formatCount, formatRelativeTime } from '@/utils/format';
import type { BlogPostDto, BlogTagDto } from '@/types/blog';

const PAGE_SIZE = 12;

const router = useRouter();
const auth = useAuthStore();

const posts = ref<BlogPostDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const loading = ref(true);
const failed = ref(false);

const keyword = ref('');
const tags = ref<BlogTagDto[]>([]);
const selectedTagId = ref('');
const failedCovers = ref(new Set<string>());

async function load(pageIndexValue: number) {
  loading.value = true;
  failed.value = false;
  try {
    const page = await getPosts({
      pageIndex: pageIndexValue,
      pageSize: PAGE_SIZE,
      keyword: keyword.value.trim() || undefined,
      tagId: selectedTagId.value || undefined,
    });
    posts.value = page.items;
    total.value = page.totalCount;
    pageIndex.value = page.pageIndex;
    failedCovers.value.clear();
  } catch {
    failed.value = true;
    posts.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  load(1);
}

function handleTagClick(tagId: string) {
  selectedTagId.value = selectedTagId.value === tagId ? '' : tagId;
  load(1);
}

function handleWriteBlog() {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后再发布博客');
    router.push({ path: '/login', query: { redirect: '/blog/edit' } });
    return;
  }
  router.push('/blog/edit');
}

function openDetail(id: string) {
  router.push(`/blog/${id}`);
}

onMounted(async () => {
  void load(1);
  try {
    tags.value = await getTags();
  } catch {
    tags.value = [];
  }
});
</script>

<template>
  <PageContainer>
    <div class="channel-header">
      <div class="header-left">
        <h1 class="page-title">专栏博客</h1>
        <span class="page-sub">深度阅读、技术探索与经验沉淀</span>
      </div>
      <button type="button" class="write-btn" @click="handleWriteBlog">
        <el-icon :size="15"><EditPen /></el-icon>
        <span>写博客</span>
      </button>
    </div>

    <!-- 搜索与标签栏 -->
    <div class="filter-bar">
      <div class="search-wrap">
        <el-input
          v-model="keyword"
          class="search-input"
          placeholder="搜索专栏文章与关键词..."
          clearable
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        >
          <template #prefix>
            <el-icon :size="14"><Search /></el-icon>
          </template>
        </el-input>
      </div>

      <div v-if="tags.length" class="tag-chips">
        <button
          type="button"
          class="cat-chip"
          :class="{ active: !selectedTagId }"
          @click="handleTagClick('')"
        >
          全部
        </button>
        <button
          v-for="tag in tags"
          :key="tag.id"
          type="button"
          class="cat-chip"
          :class="{ active: selectedTagId === tag.id }"
          @click="handleTagClick(tag.id)"
        >
          {{ tag.name }}
        </button>
      </div>
    </div>

    <StateLoading v-if="loading" :rows="8" />
    <StateError v-else-if="failed" message="博客列表加载失败，请检查网络" @retry="load(pageIndex)" />
    <StateEmpty v-else-if="!posts.length" description="暂无符合条件的专栏文章" />
    <template v-else>
      <div class="blog-list">
        <article
          v-for="post in posts"
          :key="post.id"
          class="blog-item"
          role="button"
          tabindex="0"
          @click="openDetail(post.id)"
          @keydown.enter="openDetail(post.id)"
        >
          <div class="blog-main">
            <h2 class="blog-title" :title="post.title">{{ post.title }}</h2>
            <p class="blog-summary">{{ post.summary || '暂无摘要，点击阅读全文' }}</p>
            <div class="blog-meta">
              <UserBadge :user-id="post.authorId" :size="22" />
              <span>{{ formatRelativeTime(post.publishedAt ?? post.createdAt) }}</span>
              <span>{{ formatCount(post.viewCount) }} 阅读</span>
              <span>{{ formatCount(post.likeCount) }} 点赞</span>
              <span>{{ formatCount(post.commentCount) }} 评论</span>
            </div>
            <div v-if="post.tags.length" class="blog-tags">
              <span v-for="tag in post.tags" :key="tag.id" class="tag-chip">{{ tag.name }}</span>
            </div>
          </div>
          <div v-if="post.cover && !failedCovers.has(post.id)" class="cover-wrap">
            <img
              class="blog-cover"
              :src="post.cover"
              loading="lazy"
              :alt="post.title"
              @error="failedCovers.add(post.id)"
            />
          </div>
        </article>
      </div>
      <div v-if="total > PAGE_SIZE" class="pagination-wrap">
        <Pagination :total="total" :page-index="pageIndex" :page-size="PAGE_SIZE" @change="load" />
      </div>
    </template>
  </PageContainer>
</template>

<style scoped>
.channel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.header-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-sub {
  font-size: 13px;
  color: var(--text-secondary);
}

.write-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 20px;
  border-radius: 999px;
  border: none;
  background: var(--el-color-primary);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease;
}

.write-btn:hover {
  opacity: 0.9;
}

.filter-bar {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 22px;
}

.search-wrap {
  max-width: 360px;
}

.tag-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cat-chip {
  padding: 5px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 999px;
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.cat-chip:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary);
}

.cat-chip.active {
  background: var(--el-color-primary);
  border-color: var(--el-color-primary);
  color: #fff;
}

.blog-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.blog-item {
  display: flex;
  gap: 20px;
  padding: 20px 22px;
  background: var(--bg-card);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 12px;
  cursor: pointer;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.blog-item:hover {
  border-color: var(--el-color-primary-light-5);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
}

.blog-item:focus-visible {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 2px var(--el-color-primary-light-8);
}

.blog-main {
  flex: 1;
  min-width: 0;
}

.blog-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--text-primary);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.blog-item:hover .blog-title {
  color: var(--el-color-primary);
}

.blog-summary {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.blog-meta {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.blog-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}

.tag-chip {
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  font-size: 11px;
  line-height: 16px;
  color: var(--el-color-primary);
}

.cover-wrap {
  width: 160px;
  height: 100px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  background: var(--el-fill-color-light);
}

.blog-cover {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pagination-wrap {
  margin-top: 32px;
  display: flex;
  justify-content: center;
}

@media (max-width: 640px) {
  .channel-header {
    flex-direction: column;
    align-items: flex-start;
  }
  .blog-item {
    flex-direction: column-reverse;
  }
  .cover-wrap {
    width: 100%;
    height: 150px;
  }
}
</style>
