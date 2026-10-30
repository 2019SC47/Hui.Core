<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import UserBadge from '@/components/UserBadge.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import MentionInput from '@/components/MentionInput.vue';
import MentionText from '@/components/MentionText.vue';
import { formatRelativeTime } from '@/utils/format';
import { useAuthStore } from '@/stores/auth';
import type { MentionDto, MentionInput as MentionInputDto } from '@/types/mention';

interface CommentItem {
  id: string;
  userId: string;
  parentId: string | null;
  replyUserId: string | null;
  content: string;
  createdAt: string;
  mentions?: MentionDto[];
}

const props = defineProps<{
  comments: CommentItem[];
  /** 输入框关闭时置 true（如主题已关闭） */
  readonly?: boolean;
}>();

const emit = defineEmits<{
  add: [
    payload: { parentId: string | null; replyUserId: string | null; content: string; mentions: MentionInputDto[] },
    done: (succeeded: boolean) => void,
  ];
  remove: [commentId: string];
}>();

const auth = useAuthStore();
const router = useRouter();

const content = ref('');
const mentions = ref<MentionInputDto[]>([]);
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
    // 父级请求成功后才回传 true；失败或未登录时保留草稿与回复对象
    const succeeded = await new Promise<boolean>((resolve) => {
      // 两层结构：parentId 恒指根评论，replyUserId 指被回复人
      emit(
        'add',
        {
          parentId: replyTarget.value ? (replyTarget.value.parentId ?? replyTarget.value.id) : null,
          replyUserId: replyTarget.value?.userId ?? null,
          content: text,
          mentions: mentions.value,
        },
        resolve,
      );
    });
    if (!succeeded) return;
    content.value = '';
    mentions.value = [];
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
              <MentionText :content="comment.content" :mentions="comment.mentions" @click-mention="(id) => router.push(`/space/${id}`)" />
            </div>
            <div class="comment-meta">
              <span>{{ formatRelativeTime(comment.createdAt) }}</span>
              <button type="button" class="link-btn" @click="setReplyTarget(comment)">回复</button>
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
                <MentionText :content="child.content" :mentions="child.mentions" @click-mention="(id) => router.push(`/space/${id}`)" />
              </div>
              <div class="comment-meta">
                <span>{{ formatRelativeTime(child.createdAt) }}</span>
                <button type="button" class="link-btn" @click="setReplyTarget(child)">回复</button>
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
      <MentionInput
        v-model="content"
        v-model:mentions="mentions"
        type="textarea"
        :rows="3"
        :maxlength="1000"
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
