<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Refresh } from '@element-plus/icons-vue';

import * as spaceApi from '@/api/modules/space';
import * as userApi from '@/api/modules/user';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserAvatar from '@/components/UserAvatar.vue';
import { useAuthStore } from '@/stores/auth';
import type { SpacePostDto } from '@/types/space';
import type { UserBriefDto } from '@/types/user';
import { formatRelativeTime } from '@/utils/format';

const PAGE_SIZE = 10;

const auth = useAuthStore();
const posts = ref<SpacePostDto[]>([]);
const authors = ref<Record<string, UserBriefDto>>({});
const likeState = ref<Record<string, boolean>>({});
const pageIndex = ref(1);
const total = ref(0);
const loading = ref(false);
const loadingMore = ref(false);
const error = ref('');

const draft = ref('');
const visibility = ref(0);
const publishing = ref(false);

const hasMore = computed(() => posts.value.length < total.value);

function authorName(userId: string): string {
  const user = authors.value[userId];
  return user?.nickname || user?.account || '未知用户';
}

function authorAvatar(userId: string): string {
  return authors.value[userId]?.avatar ?? '';
}

function visibilityText(value: number): string {
  if (value === 1) {
    return '仅自己可见';
  }
  if (value === 2) {
    return '好友可见';
  }
  return '公开';
}

/** 动态只返回 userId，按 docs 约定批量补齐作者昵称与头像 */
async function loadAuthors(items: SpacePostDto[]) {
  const missing = [...new Set(items.map((item) => item.userId))].filter((id) => !authors.value[id]);
  if (!missing.length) {
    return;
  }
  try {
    const list = await userApi.getUsersBatch(missing);
    const merged = { ...authors.value };
    for (const user of list) {
      merged[user.id] = user;
    }
    authors.value = merged;
  } catch {
    // 作者信息失败时列表仍可浏览，只是显示占位名
  }
}

async function loadPosts(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  error.value = '';
  try {
    const page = await spaceApi.getPosts(pageIndex.value, PAGE_SIZE);
    posts.value = pageIndex.value === 1 ? page.items : [...posts.value, ...page.items];
    total.value = page.totalCount;
    await loadAuthors(page.items);
  } catch {
    error.value = '动态加载失败，请检查网络后重试';
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

async function loadMore() {
  pageIndex.value += 1;
  await loadPosts();
}

async function publish() {
  const content = draft.value.trim();
  if (!content) {
    ElMessage.warning('请输入动态内容');
    return;
  }
  publishing.value = true;
  try {
    await spaceApi.savePost({ content, visibility: visibility.value, images: [] });
    draft.value = '';
    ElMessage.success('已发布');
    await loadPosts(true);
  } finally {
    publishing.value = false;
  }
}

async function toggleLike(post: SpacePostDto) {
  const result = await spaceApi.toggleLike(post.id);
  post.likeCount = result.count;
  likeState.value = { ...likeState.value, [post.id]: result.active };
}

async function removePost(post: SpacePostDto) {
  await ElMessageBox.confirm('删除后无法恢复，确定删除这条动态？', '删除动态', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
  });
  await spaceApi.deletePost(post.id);
  ElMessage.success('已删除');
  await loadPosts(true);
}

onMounted(() => {
  void loadPosts(true);
});
</script>

<template>
  <div class="dynamic">
    <div class="inner">
      <header class="head">
        <div>
          <h2 class="page-title">好友动态</h2>
          <p class="page-subtitle">公开动态与好友可见动态按时间倒序展示</p>
        </div>
        <el-button :icon="Refresh" :loading="loading" @click="loadPosts(true)">刷新</el-button>
      </header>

      <section class="composer glass-effect">
        <el-input
          v-model="draft"
          type="textarea"
          :rows="3"
          resize="none"
          maxlength="500"
          show-word-limit
          placeholder="分享点什么…"
        />
        <div class="composer-actions">
          <el-select v-model="visibility" size="small" class="visibility">
            <el-option label="公开" :value="0" />
            <el-option label="仅自己可见" :value="1" />
            <el-option label="好友可见" :value="2" />
          </el-select>
          <el-button type="primary" :loading="publishing" @click="publish">发布</el-button>
        </div>
      </section>

      <StateLoading v-if="loading" :rows="6" />
      <StateError v-else-if="error" :description="error" @retry="loadPosts(true)" />
      <StateEmpty v-else-if="!posts.length" description="还没有动态，发布第一条吧" />

      <ul v-else class="feed">
        <li v-for="post in posts" :key="post.id" class="post glass-effect">
          <header class="post-head">
            <UserAvatar :name="authorName(post.userId)" :avatar="authorAvatar(post.userId)" :size="38" brand />
            <div class="post-author">
              <span class="author-name">{{ authorName(post.userId) }}</span>
              <span class="post-meta">{{ formatRelativeTime(post.createdAt) }} · {{ visibilityText(post.visibility) }}</span>
            </div>
            <el-button
              v-if="post.userId === auth.userId"
              text
              size="small"
              class="delete"
              @click="removePost(post)"
            >
              删除
            </el-button>
          </header>

          <p class="post-content selectable">{{ post.content }}</p>

          <div v-if="post.images.length" class="post-images">
            <img v-for="image in post.images" :key="image" :src="image" alt="动态图片" loading="lazy" />
          </div>

          <footer class="post-actions">
            <el-button text size="small" @click="toggleLike(post)">
              {{ likeState[post.id] ? '已赞' : '点赞' }} · {{ post.likeCount }}
            </el-button>
            <span class="comment-count">评论 {{ post.commentCount }}</span>
          </footer>
        </li>
      </ul>

      <div v-if="posts.length && hasMore" class="load-more">
        <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dynamic {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 720px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.composer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 14px;
  box-shadow: var(--shadow-sm);
}

.composer-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.visibility {
  width: 132px;
}

.feed {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.post {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 14px;
  box-shadow: var(--shadow-sm);
  transition: transform 0.18s var(--ease-smooth), box-shadow 0.18s var(--ease-smooth);
}

.post:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.post-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.post-author {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.author-name {
  font-size: 13px;
  font-weight: 600;
}

.post-meta {
  font-size: 11px;
  color: var(--text-secondary);
}

.delete {
  flex: none;
  color: var(--text-secondary);
}

.post-content {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.post-images {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 8px;
}

.post-images img {
  width: 100%;
  height: 120px;
  object-fit: cover;
  border-radius: 6px;
}

.post-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  border-top: 1px solid var(--border-subtle);
  padding-top: 8px;
}

.comment-count {
  font-size: 12px;
  color: var(--text-secondary);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 4px 0 8px;
}
</style>
