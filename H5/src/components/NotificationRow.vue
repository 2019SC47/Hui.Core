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
    <div class="row notif-item" :class="{ 'notif-item--unread': !item.isRead }" @click="emit('open')">
      <span class="magnet magnet--sm" :class="{ 'magnet--muted': item.isRead }">
        <i class="iconfont notif-icon" :class="icon" />
      </span>
      <div class="row__main">
        <div class="notif-title-row">
          <p class="row__title">{{ item.title }}</p>
          <span v-if="!item.isRead" class="notif-dot" />
          <span class="notif-time num">{{ formatTime(item.createdAt) }}</span>
        </div>
        <p v-if="item.content" class="notif-content">{{ item.content }}</p>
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
        </div>
      </div>
      <van-icon v-if="linkable" name="arrow" class="row-arrow" />
    </div>
    <template #right>
      <van-button square type="danger" class="notif-del" @click="emit('remove')">删除</van-button>
    </template>
  </van-swipe-cell>
</template>

<style scoped>
/* 通知行走全局 .row 语汇；外层是 van-swipe-cell，hairline 由行自己承担而不是 .row + .row
   左右内边距取 16px，与所在卡片里的段标题、其它记录行对齐 */
.notif-item {
  align-items: flex-start;
  padding: var(--h5-gap-md) var(--h5-gap-lg);
  border-bottom: 1px solid var(--h5-hairline);
}

.notif-item:active {
  background: var(--h5-fill);
}

.notif-item .magnet {
  margin-top: 2px;
}

.notif-title-row {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
}

.notif-title-row .row__title {
  /* 标题按内容伸缩，未读点紧跟标题、时间固定贴右，长标题才省略 */
  flex: 0 1 auto;
  min-width: 0;
  /* 已读降一档字重与对比度，未读才用正文主色 + 600 */
  font-weight: 500;
  color: var(--h5-text-secondary);
}

.notif-item--unread .notif-title-row .row__title {
  font-weight: 600;
  color: var(--h5-text);
}

/* 图标色块本身已经区分已读/未读，这里再补一个点，状态不只靠颜色 */
.notif-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--h5-primary);
}

.notif-time {
  flex: none;
  margin-left: auto;
  color: var(--h5-text-tertiary);
  font-size: 12px;
}

/* 通知正文按纯文本渲染，两行截断 */
.notif-content {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  margin: 2px 0 0;
  color: var(--h5-text-secondary);
  font-size: 13px;
  line-height: 20px;
}

.notif-foot {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-sm);
  min-width: 0;
  margin-top: var(--h5-gap-xs);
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

/* .iconfont 基类固定 16px，通知行图标单独定档 */
.notif-icon {
  font-size: 17px;
  line-height: 1;
}

.notif-del {
  height: 100%;
}
</style>
