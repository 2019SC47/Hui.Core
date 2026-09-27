<script setup lang="ts">
import { computed, ref } from 'vue';
import { Pointer } from '@element-plus/icons-vue';

import UserBadge from '@/components/UserBadge.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import { formatCount, formatRelativeTime } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';

interface CommentItem {
  id: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  /** 视频评论带互动字段；Blog / Forum 评论缺省，此时不渲染点赞与置顶 */
  likeCount?: number;
  liked?: boolean;
  isTop?: boolean;
  isAuthor?: boolean;
}

const props = withDefaults(
  defineProps<{
    comments: CommentItem[];
    /** 输入框关闭时置 true（如主题已关闭） */
    readonly?: boolean;
    /** 观者是内容作者，可置顶 / 取消置顶 */
    canTop?: boolean;
  }>(),
  { readonly: false, canTop: false },
);

const emit = defineEmits<{
  add: [payload: { parentId: string | null; replyUserId: string | null; content: string }];
  remove: [commentId: string];
  like: [commentId: string];
  top: [payload: { commentId: string; isTop: boolean }];
  report: [commentId: string];
}>();

const auth = useAuthStore();

const content = ref('');
const replyTarget = ref<CommentItem | null>(null);
const submitting = ref(false);

const rootComments = computed(() => props.comments.filter((item) => !item.parentId));

function childComments(parentId: string) {
  return props.comments.filter((item) => item.parentId === parentId);
}

function setReplyTarget(comment: CommentItem) {
  replyTarget.value = comment;
}

function clearReplyTarget() {
  replyTarget.value = null;
}

async function submit() {
  if (submitting.value) return;
  const text = content.value.trim();
  if (!text) return;
  submitting.value = true;
  try {
    // 两层结构：parentId 恒指根评论，replyUserId 指被回复人
    emit('add', {
      parentId: replyTarget.value ? (replyTarget.value.parentId ?? replyTarget.value.id) : null,
      replyUserId: replyTarget.value?.userId ?? null,
      content: text,
    });
    content.value = '';
    replyTarget.value = null;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="comment-list">
    <StateEmpty v-if="!comments.length" description="还没有评论" />

    <ul v-else class="comment-root">
      <li v-for="comment in rootComments" :key="comment.id" class="comment-block">
        <div class="comment-item">
          <UserBadge :user-id="comment.userId" :size="30" />
          <div class="comment-main">
            <div class="comment-content">
              <span v-if="comment.isTop" class="flag top">置顶</span>
              <span v-if="comment.isAuthor" class="flag up">UP</span>
              {{ comment.content }}
            </div>
            <div class="comment-meta">
              <span>{{ formatRelativeTime(comment.createdAt) }}</span>
              <button
                v-if="typeof comment.likeCount === 'number'"
                type="button"
                class="link-btn"
                :class="{ liked: comment.liked }"
                @click="emit('like', comment.id)"
              >
                <el-icon><Pointer /></el-icon>
                <span>{{ comment.likeCount ? formatCount(comment.likeCount) : '赞' }}</span>
              </button>
              <button
                v-if="canTop"
                type="button"
                class="link-btn"
                @click="emit('top', { commentId: comment.id, isTop: !comment.isTop })"
              >
                {{ comment.isTop ? '取消置顶' : '置顶' }}
              </button>
              <button type="button" class="link-btn" @click="setReplyTarget(comment)">回复</button>
              <button
                v-if="auth.userId !== comment.userId"
                type="button"
                class="link-btn"
                @click="emit('report', comment.id)"
              >
                举报
              </button>
              <button
                v-if="auth.userId === comment.userId"
                type="button"
                class="link-btn danger"
                @click="emit('remove', comment.id)"
              >
                删除
              </button>
            </div>
          </div>
        </div>
        <div v-if="childComments(comment.id).length" class="comment-children">
          <div v-for="child in childComments(comment.id)" :key="child.id" class="comment-item">
            <UserBadge :user-id="child.userId" :size="26" />
            <div class="comment-main">
              <div class="comment-content">
                <template v-if="child.replyUserId">
                  <span class="reply-to">回复</span>
                  <UserBadge :user-id="child.replyUserId" :size="18" />
                  <span class="reply-to">：</span>
                </template>
                {{ child.content }}
              </div>
              <div class="comment-meta">
                <span>{{ formatRelativeTime(child.createdAt) }}</span>
                <button
                  v-if="typeof child.likeCount === 'number'"
                  type="button"
                  class="link-btn"
                  :class="{ liked: child.liked }"
                  @click="emit('like', child.id)"
                >
                  <el-icon><Pointer /></el-icon>
                  <span>{{ child.likeCount ? formatCount(child.likeCount) : '赞' }}</span>
                </button>
                <button type="button" class="link-btn" @click="setReplyTarget(child)">回复</button>
                <button
                  v-if="auth.userId !== child.userId"
                  type="button"
                  class="link-btn"
                  @click="emit('report', child.id)"
                >
                  举报
                </button>
                <button
                  v-if="auth.userId === child.userId"
                  type="button"
                  class="link-btn danger"
                  @click="emit('remove', child.id)"
                >
                  删除
                </button>
              </div>
            </div>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="!readonly" class="comment-editor">
      <div v-if="replyTarget" class="reply-target">
        <span>回复</span>
        <UserBadge :user-id="replyTarget.userId" :size="20" />
        <button type="button" class="link-btn" @click="clearReplyTarget">取消</button>
      </div>
      <el-input
        v-model="content"
        type="textarea"
        :rows="3"
        maxlength="1000"
        show-word-limit
        placeholder="写下你的评论"
      />
      <div class="editor-actions">
        <el-button type="primary" :loading="submitting" @click="submit">发布评论</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.comment-list {
  width: 100%;
}

.comment-root {
  margin: 0;
  padding: 0;
  list-style: none;
}

.comment-block {
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.comment-block:last-child {
  border-bottom: none;
}

.comment-children {
  margin-left: 42px;
  padding: 2px 0 6px 14px;
  border-left: 2px solid var(--el-border-color-lighter);
}

.comment-item {
  display: flex;
  gap: 12px;
  padding: 14px 0;
}

.comment-main {
  flex: 1;
  min-width: 0;
}

.comment-content {
  font-size: 14px;
  line-height: 1.7;
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

/* UP 标记与置顶标记只在接口返回对应字段时出现（视频评论） */
.flag {
  display: inline-block;
  margin-right: 6px;
  padding: 0 5px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 17px;
  vertical-align: 1px;
}

.flag.up {
  background: var(--el-color-primary);
  color: #fff;
}

.flag.top {
  background: var(--bg-active);
  color: var(--el-color-primary);
}

.reply-to {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0 2px;
  font-size: 12px;
  color: var(--text-secondary);
  vertical-align: -2px;
}

.comment-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.link-btn {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  border: none;
  background: transparent;
  font-size: 12px;
  color: var(--text-regular);
  cursor: pointer;
}

.link-btn:hover {
  color: var(--el-color-primary);
}

.link-btn.liked {
  color: var(--el-color-primary);
}

.link-btn.danger {
  margin-left: auto;
}

.link-btn.danger:hover {
  color: var(--el-color-danger);
}

.comment-editor {
  margin-top: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.reply-target {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--text-secondary);
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
