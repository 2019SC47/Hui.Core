<script setup lang="ts">
import { computed } from 'vue';

import type { NotificationDto } from '@/types/notification';
import { notificationIcon, notificationTypeLabel } from '@/utils/notification';
import { formatTime } from '@/utils/format';
import AuthorLine from './AuthorLine.vue';

const props = defineProps<{
  item: NotificationDto;
  /** 有详情页可去时才显示右箭头，点了只标记已读的行不给可跳转的暗示 */
  linkable?: boolean;
}>();
const emit = defineEmits<{
  open: [];
  remove: [];
}>();

const icon = computed(() => notificationIcon(props.item.type));
const hasActor = computed(() => Boolean(props.item.actorUserId));
</script>

<template>
  <van-swipe-cell>
    <div class="notif-item" :class="{ 'notif-item--unread': !item.isRead }" @click="emit('open')">
      <span class="notif-badge">
        <i class="iconfont notif-icon" :class="icon" />
      </span>
      <div class="notif-main">
        <div class="notif-head">
          <span class="notif-title">{{ item.title }}</span>
          <span v-if="!item.isRead" class="notif-dot" />
        </div>
        <span v-if="item.content" class="notif-content">{{ item.content }}</span>
        <div class="notif-foot">
          <AuthorLine
            v-if="hasActor"
            :user-id="item.actorUserId ?? ''"
            :name="item.actorNickname"
            :avatar="item.actorAvatar"
            :link="false"
          />
          <span v-else class="notif-actor">系统通知</span>
          <span class="chip notif-type">{{ notificationTypeLabel(item.type) }}</span>
          <span class="notif-time">{{ formatTime(item.createdAt) }}</span>
        </div>
      </div>
      <van-icon v-if="linkable" name="arrow" class="notif-arrow" />
    </div>
    <template #right>
      <van-button square type="danger" class="notif-del" @click="emit('remove')">删除</van-button>
    </template>
  </van-swipe-cell>
</template>

<style scoped>
.notif-item {
  display: flex;
  align-items: flex-start;
  gap: var(--h5-gap-md);
  width: 100%;
  min-height: 68px;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
  background: var(--h5-card);
}

.notif-item:active {
  background: var(--h5-fill);
}

.notif-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 32px;
  height: 32px;
  margin-top: 2px;
  border-radius: 50%;
  background: var(--h5-fill);
  color: var(--h5-text-secondary);
}

/* 未读只把图标底换成主色浅底，不额外加发光或粗边 */
.notif-item--unread .notif-badge {
  background: var(--h5-primary-soft);
  color: var(--h5-primary);
}

/* .iconfont 基类固定 16px，通知行图标单独定档 */
.notif-icon {
  font-size: 17px;
  line-height: 1;
}

.notif-main {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: var(--h5-gap-xs);
}

.notif-head {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.notif-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--h5-text-secondary);
  font-size: 15px;
  font-weight: 500;
  line-height: 22px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notif-item--unread .notif-title {
  color: var(--h5-text);
  font-weight: 600;
}

.notif-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--h5-primary);
}

/* 通知正文按纯文本渲染，两行截断 */
.notif-content {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.notif-foot {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.notif-foot :deep(.author-line) {
  flex: 1;
  min-width: 0;
}

.notif-actor {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.notif-type {
  flex: none;
}

.notif-time {
  flex: none;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

.notif-arrow {
  flex: none;
  align-self: center;
  color: var(--van-gray-7);
  font-size: 14px;
}

.notif-del {
  height: 100%;
}
</style>
