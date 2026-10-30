<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import {
  ChatDotRound,
  ChatSquare,
  CircleCheck,
  Delete,
  EditPen,
  Picture,
  Promotion,
  Share,
  User,
} from '@element-plus/icons-vue';

import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import Pagination from '@/components/Pagination.vue';
import MentionInput from '@/components/MentionInput.vue';
import MentionText from '@/components/MentionText.vue';
import {
  addComment,
  deletePost,
  getComments,
  getPosts,
  savePost,
  toggleLike,
} from '@/api/modules/space';
import type { SpaceCommentDto, SpacePostDto } from '@/types/space';
import type { MentionInput as MentionInputDto } from '@/types/mention';
import { useAuthStore } from '@/stores/auth';
import { DEFAULT_AVATAR } from '@/constants/avatar';
import { formatRelativeTime } from '@/utils/format';

const router = useRouter();
const auth = useAuthStore();

const loading = ref(false);
const errorMsg = ref('');
const posts = ref<SpacePostDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const pageSize = ref(15);

// 发布动态
const publishContent = ref('');
const publishMentions = ref<MentionInputDto[]>([]);
const publishing = ref(false);

// 评论展开与交互
const expandedPostId = ref<string | null>(null);
const commentsMap = ref<Record<string, SpaceCommentDto[]>>({});
const commentsLoading = ref<Record<string, boolean>>({});
const commentsError = ref<Record<string, string>>({});
const commentInputMap = ref<Record<string, string>>({});
const commentMentionsMap = ref<Record<string, MentionInputDto[]>>({});
const commentSubmitting = ref<Record<string, boolean>>({});

// 点赞状态本地追踪
const likedMap = ref<Record<string, boolean>>({});
const likingMap = ref<Record<string, boolean>>({});

async function loadPosts() {
  loading.value = true;
  errorMsg.value = '';

  try {
    const res = await getPosts({
      pageIndex: pageIndex.value,
      pageSize: pageSize.value,
    });
    if (res) {
      posts.value = res.items || [];
      total.value = res.totalCount || 0;
    }
  } catch (err: any) {
    errorMsg.value = err?.message || '获取动态列表失败，请稍后重试';
    posts.value = [];
  } finally {
    loading.value = false;
  }
}

async function handlePublish() {
  if (publishing.value) return;
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后再发表动态');
    return;
  }

  const content = publishContent.value.trim();
  if (!content) {
    ElMessage.warning('请输入想要分享的内容');
    return;
  }

  publishing.value = true;
  try {
    await savePost({
      content,
      visibility: 0,
      images: [],
      mentions: publishMentions.value,
    });
    ElMessage.success('发布成功');
    publishContent.value = '';
    publishMentions.value = [];
    pageIndex.value = 1;
    await loadPosts();
  } finally {
    publishing.value = false;
  }
}

async function handleLike(item: SpacePostDto) {
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后再点赞');
    return;
  }
  if (likingMap.value[item.id]) return;

  likingMap.value[item.id] = true;
  try {
    const res = await toggleLike(item.id);
    if (res) {
      likedMap.value[item.id] = res.active;
      item.likeCount = res.count;
    }
  } finally {
    likingMap.value[item.id] = false;
  }
}

async function toggleComments(postId: string) {
  if (expandedPostId.value === postId) {
    expandedPostId.value = null;
    return;
  }

  expandedPostId.value = postId;
  if (!commentsMap.value[postId]) {
    await loadComments(postId);
  }
}

async function loadComments(postId: string) {
  if (commentsLoading.value[postId]) return;
  commentsLoading.value[postId] = true;
  commentsError.value[postId] = '';
  try {
    const res = await getComments(postId, 1, 30);
    if (res) {
      commentsMap.value[postId] = res.items || [];
    }
  } catch {
    // 加载失败不能当成「没有评论」，保留已有内容并提供重试
    commentsError.value[postId] = '评论加载失败，请重试';
  } finally {
    commentsLoading.value[postId] = false;
  }
}

async function handleAddComment(item: SpacePostDto) {
  if (commentSubmitting.value[item.id]) return;
  if (!auth.isLogin) {
    ElMessage.warning('请先登录后再评论');
    return;
  }

  const content = (commentInputMap.value[item.id] || '').trim();
  if (!content) {
    ElMessage.warning('请输入评论内容');
    return;
  }

  commentSubmitting.value[item.id] = true;
  try {
    await addComment(item.id, { content, mentions: commentMentionsMap.value[item.id] || [] });
    ElMessage.success('评论已发布');
    commentInputMap.value[item.id] = '';
    commentMentionsMap.value[item.id] = [];
    item.commentCount += 1;
    await loadComments(item.id);
  } finally {
    commentSubmitting.value[item.id] = false;
  }
}

function handlePageChange(page: number) {
  pageIndex.value = page;
  loadPosts();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goSpace(userId?: string) {
  if (userId) {
    router.push(`/space/${userId}`);
  }
}

onMounted(() => {
  loadPosts();
});
</script>

<template>
  <div class="dynamic-page">
    <div class="dynamic-container">
      <!-- 主内容流 -->
      <main class="dynamic-main">
        <!-- 发布动态卡片 -->
        <div class="publish-card">
          <div class="publish-header">
            <img
              :src="auth.displayAvatar"
              class="user-avatar"
              :alt="auth.displayName"
              @error="($event.target as HTMLImageElement).src = DEFAULT_AVATAR"
            />
            <span class="user-greeting">有什么新鲜事想和大家分享？</span>
          </div>

          <MentionInput
            v-model="publishContent"
            v-model:mentions="publishMentions"
            type="textarea"
            :rows="3"
            placeholder="分享生活、技术、心得，开启美好讨论..."
            :maxlength="1000"
            show-word-limit
            class="publish-textarea"
          />

          <div class="publish-footer">
            <div class="publish-tools">
              <span class="tool-tag">公开可见</span>
            </div>
            <button
              type="button"
              class="publish-btn"
              :disabled="publishing || !publishContent.trim()"
              @click="handlePublish"
            >
              <el-icon :size="14"><Promotion /></el-icon>
              <span>{{ publishing ? '发布中...' : '发布动态' }}</span>
            </button>
          </div>
        </div>

        <!-- 状态处理 -->
        <StateLoading v-if="loading" text="加载动态流中..." />
        <StateError v-else-if="errorMsg" :description="errorMsg" @retry="loadPosts" />
        <StateEmpty
          v-else-if="!posts.length"
          title="暂无动态内容"
          description="快来发布第一条动态，成为社区焦点吧！"
        />

        <!-- 动态卡片列表 -->
        <template v-else>
          <div class="post-list">
            <div v-for="post in posts" :key="post.id" class="post-card">
              <!-- 作者头部 -->
              <div class="post-author-row">
                <img
                  :src="DEFAULT_AVATAR"
                  class="author-avatar"
                  alt="作者头像"
                  @click="goSpace(post.userId)"
                />
                <div class="author-meta">
                  <div class="author-name" @click="goSpace(post.userId)">
                    用户 {{ post.userId.slice(0, 8) }}
                  </div>
                  <div class="post-time">{{ formatRelativeTime(post.createdAt) }}</div>
                </div>
              </div>

              <!-- 动态正文 -->
              <div class="post-body">
                <p class="post-text"><MentionText :content="post.content" :mentions="post.mentions" @click-mention="goSpace" /></p>

                <!-- 配图 -->
                <div v-if="post.images && post.images.length" class="post-images">
                  <img
                    v-for="(img, idx) in post.images"
                    :key="idx"
                    :src="img"
                    class="post-img"
                    alt="动态配图"
                  />
                </div>
              </div>

              <!-- 底部互动操作栏 -->
              <div class="post-actions-row">
                <button
                  type="button"
                  class="action-item"
                  :class="{ 'is-liked': likedMap[post.id] }"
                  :disabled="likingMap[post.id]"
                  @click="handleLike(post)"
                >
                  <el-icon :size="16"><CircleCheck /></el-icon>
                  <span>{{ post.likeCount || '点赞' }}</span>
                </button>
                <button
                  type="button"
                  class="action-item"
                  :class="{ 'is-active': expandedPostId === post.id }"
                  @click="toggleComments(post.id)"
                >
                  <el-icon :size="16"><ChatSquare /></el-icon>
                  <span>{{ post.commentCount || '评论' }}</span>
                </button>
              </div>

              <!-- 展开的评论区 -->
              <div v-if="expandedPostId === post.id" class="post-comments-panel">
                <div class="comment-input-box">
                  <MentionInput
                    v-model="commentInputMap[post.id]"
                    v-model:mentions="commentMentionsMap[post.id]"
                    placeholder="发表你的真知灼见..."
                    size="small"
                    submit-on-enter
                    @submit="handleAddComment(post)"
                  />
                  <button
                    type="button"
                    class="send-comment-btn"
                    :disabled="commentSubmitting[post.id]"
                    @click="handleAddComment(post)"
                  >
                    发送
                  </button>
                </div>

                <div v-if="commentsLoading[post.id]" class="comments-loading">
                  加载评论中...
                </div>
                <div v-else-if="commentsError[post.id]" class="comments-empty">
                  <span>{{ commentsError[post.id] }}</span>
                  <button type="button" class="retry-comments-btn" @click="loadComments(post.id)">重试</button>
                </div>
                <div
                  v-else-if="!commentsMap[post.id] || !commentsMap[post.id].length"
                  class="comments-empty"
                >
                  暂无评论，来坐第一个沙发~
                </div>
                <div v-else class="comments-list">
                  <div
                    v-for="comm in commentsMap[post.id]"
                    :key="comm.id"
                    class="comment-row"
                  >
                    <span class="comm-user" @click="goSpace(comm.userId)">
                      用户{{ comm.userId.slice(0, 6) }}:
                    </span>
                    <span class="comm-text"><MentionText :content="comm.content" :mentions="comm.mentions" @click-mention="goSpace" /></span>
                    <span class="comm-time">{{ formatRelativeTime(comm.createdAt) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div v-if="total > pageSize" class="pagination-wrap">
            <Pagination
              :page-index="pageIndex"
              :page-size="pageSize"
              :total="total"
              @change="handlePageChange"
            />
          </div>
        </template>
      </main>

      <!-- 右侧辅助信息栏 -->
      <aside class="dynamic-aside">
        <!-- 个人资料卡 -->
        <div class="profile-card">
          <div class="profile-cover"></div>
          <div class="profile-body">
            <img
              :src="auth.displayAvatar"
              class="profile-avatar"
              :alt="auth.displayName"
              @click="goSpace(auth.userId || undefined)"
            />
            <div class="profile-name" @click="goSpace(auth.userId || undefined)">
              {{ auth.displayName || '未登录' }}
            </div>
            <p class="profile-bio">{{ auth.profile?.bio || '分享点滴，记录生活' }}</p>

            <div class="profile-stats">
              <div class="stat-item" @click="router.push('/friends')">
                <span class="stat-num">{{ auth.followingCount }}</span>
                <span class="stat-lbl">关注</span>
              </div>
              <div class="stat-item" @click="router.push('/friends')">
                <span class="stat-num">{{ auth.followerCount }}</span>
                <span class="stat-lbl">粉丝</span>
              </div>
              <div class="stat-item">
                <span class="stat-num">{{ auth.dynamicCount }}</span>
                <span class="stat-lbl">动态</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 社区公约与指引 -->
        <div class="guideline-card">
          <h4 class="card-head">社区倡议</h4>
          <p class="guideline-text">
            营造友善、深度、真实的创作与交流氛围。尊重知识产权，鼓励原创与深度思考。
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.dynamic-page {
  min-height: calc(100vh - 64px);
  padding: 24px 0 60px;
  background: var(--bg-page);
}

.dynamic-container {
  display: flex;
  gap: 24px;
  max-width: 1040px;
  margin: 0 auto;
  padding: 0 24px;
  box-sizing: border-box;
}

.dynamic-main {
  flex: 1;
  min-width: 0;
}

.publish-card {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  margin-bottom: 20px;
}

.publish-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.user-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
}

.user-greeting {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}

.publish-textarea :deep(.el-textarea__inner) {
  border-radius: 8px;
  padding: 10px 12px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
}

.publish-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
}

.tool-tag {
  font-size: 12px;
  color: var(--text-secondary);
}

.publish-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 20px;
  border-radius: 20px;
  border: none;
  background: #00aeec;
  color: #ffffff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.publish-btn:hover:not(:disabled) {
  background: #009cd6;
}

.publish-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.post-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.post-card {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.post-author-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.author-avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  cursor: pointer;
}

.author-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.author-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.author-name:hover {
  color: #00aeec;
}

.post-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.post-body {
  margin-bottom: 16px;
}

.post-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.post-images {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 8px;
  margin-top: 12px;
}

.post-img {
  width: 100%;
  height: 140px;
  object-fit: cover;
  border-radius: 6px;
}

.post-actions-row {
  display: flex;
  align-items: center;
  gap: 24px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.action-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.action-item:hover {
  color: #00aeec;
}

.action-item.is-liked {
  color: #ff4d4f;
}

.action-item.is-active {
  color: #00aeec;
}

.post-comments-panel {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--border-color);
}

.comment-input-box {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.send-comment-btn {
  padding: 0 16px;
  border-radius: 6px;
  border: none;
  background: #00aeec;
  color: #ffffff;
  font-size: 13px;
  cursor: pointer;
}

.comments-loading,
.comments-empty {
  font-size: 12px;
  color: var(--text-secondary);
  padding: 10px 0;
  text-align: center;
}

.retry-comments-btn {
  margin-left: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #00aeec;
  font-size: 12px;
  cursor: pointer;
}

.action-item:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.comments-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.comment-row {
  font-size: 13px;
  line-height: 1.5;
}

.comm-user {
  font-weight: 500;
  color: var(--text-primary);
  cursor: pointer;
  margin-right: 6px;
}

.comm-user:hover {
  color: #00aeec;
}

.comm-text {
  color: var(--text-secondary);
}

.comm-time {
  font-size: 11px;
  color: var(--text-secondary);
  margin-left: 8px;
}

.dynamic-aside {
  flex: 0 0 280px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.profile-card {
  background: var(--bg-card);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.profile-cover {
  height: 64px;
  background: linear-gradient(135deg, #00aeec 0%, #0077fa 100%);
}

.profile-body {
  padding: 0 16px 16px;
  text-align: center;
  position: relative;
}

.profile-avatar {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: 3px solid var(--bg-card);
  margin-top: -28px;
  cursor: pointer;
  object-fit: cover;
}

.profile-name {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.profile-bio {
  margin: 4px 0 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.profile-stats {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.stat-item {
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.stat-num {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.stat-lbl {
  font-size: 11px;
  color: var(--text-secondary);
}

.guideline-card {
  background: var(--bg-card);
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.card-head {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.guideline-text {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.pagination-wrap {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}

@media (max-width: 860px) {
  .dynamic-container {
    flex-direction: column;
  }
  .dynamic-aside {
    display: none;
  }
}
</style>
