<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { showConfirmDialog, showToast } from 'vant';

import * as oaApi from '@/api/modules/oa';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import { useAuthorStore } from '@/stores/authors';
import { useAuthStore } from '@/stores/auth';
import type { OaMeetingDetailDto } from '@/types/oa';
import { formatDateTime } from '@/utils/format';
import { canFinishMeeting, meetingStatusText, meetingTimeText } from '@/utils/oa';

const route = useRoute();
const router = useRouter();
const goBack = useNavBack();
const authors = useAuthorStore();
const auth = useAuthStore();

const meetingId = String(route.params.id);
const meeting = ref<OaMeetingDetailDto | null>(null);
const loading = ref(false);
const error = ref(false);
const acting = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    const detail = await oaApi.getMeeting(meetingId);
    meeting.value = detail;
    // 成员只回 userId，昵称头像统一走批量接口缓存，失败不挡住会议正文
    const ids = [...new Set([detail.organizerUserId, ...detail.members.map((member) => member.userId)])];
    await authors.ensure(ids).catch(() => undefined);
  } catch {
    // 非发起人也非参会人时服务端返回 404，具体文案由拦截器给出
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const selfId = computed(() => auth.userId || null);
const manageable = computed(() => !!meeting.value && canFinishMeeting(meeting.value, selfId.value));
const roomText = computed(() => {
  const target = meeting.value;
  if (!target?.roomName) {
    return '未预定会议室';
  }
  return target.roomLocation ? `${target.roomName} · ${target.roomLocation}` : target.roomName;
});

function nameOf(userId: string): string {
  return authors.pick(userId)?.nickname || authors.pick(userId)?.account || userId.slice(0, 8);
}

function goUser(userId: string) {
  void router.push({ name: 'user-home', params: { userId } });
}

async function act(kind: 'cancel' | 'complete') {
  const target = meeting.value;
  if (!target || acting.value) {
    return;
  }
  if (kind === 'cancel') {
    try {
      await showConfirmDialog({
        title: '取消会议',
        message: `确定取消「${target.title}」吗？参会人会收到通知，取消后无法恢复。`,
        confirmButtonText: '取消会议',
        confirmButtonColor: '#f0413c',
      });
    } catch {
      return;
    }
  }

  acting.value = true;
  try {
    if (kind === 'cancel') {
      await oaApi.cancelMeeting(target.id);
      showToast('会议已取消');
    } else {
      await oaApi.completeMeeting(target.id);
      showToast('会议已标记完成');
    }
    await load();
  } finally {
    acting.value = false;
  }
}
</script>

<template>
  <div class="oa-page">
    <van-nav-bar title="会议详情" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock
      :loading="loading && !meeting"
      :error="error && !meeting"
      :empty="!loading && !error && !meeting"
      @retry="load"
    >
      <template v-if="meeting">
        <section class="oa-meet-head card">
          <div class="oa-meet-head-top">
            <h1 class="oa-meet-title">{{ meeting.title }}</h1>
            <span
              class="badge"
              :class="{
                'badge--state-doing': meeting.status === 0,
                'badge--state-muted': meeting.status === 1,
                'badge--state-done': meeting.status === 2,
              }"
            >
              {{ meetingStatusText(meeting.status) }}
            </span>
          </div>
          <p class="oa-meet-line">{{ meetingTimeText(meeting.startAt, meeting.endAt) }}</p>
          <p class="oa-meet-line">{{ roomText }}</p>
          <p class="oa-meet-meta">发起人 {{ nameOf(meeting.organizerUserId) }} · 创建于 {{ formatDateTime(meeting.createdAt) }}</p>
        </section>

        <section v-if="meeting.description" class="oa-block card">
          <h2 class="section-head">议题</h2>
          <p class="oa-text">{{ meeting.description }}</p>
        </section>

        <section class="oa-block card">
          <h2 class="section-head">参会人 {{ meeting.members.length }} 人</h2>
          <div v-for="member in meeting.members" :key="member.userId" class="row" @click="goUser(member.userId)">
            <div class="row__main">
              <p class="row__title">{{ nameOf(member.userId) }}</p>
            </div>
            <span class="badge badge--state-muted">
              {{ member.memberType === 'ORGANIZER' ? '组织者' : '参与人' }}
            </span>
          </div>
        </section>

        <section class="oa-block card">
          <h2 class="section-head">会议纪要</h2>
          <p v-if="meeting.minutes" class="oa-text">{{ meeting.minutes }}</p>
          <!-- 纪要由管理端写入，用户端没有提交入口，没有内容就直说 -->
          <p v-else class="oa-empty">还没有纪要，H5 暂不支持填写。</p>
        </section>

        <div v-if="manageable" class="oa-actions">
          <van-button block type="primary" :loading="acting" @click="act('complete')">标记完成</van-button>
          <van-button block type="danger" plain :loading="acting" @click="act('cancel')">取消会议</van-button>
        </div>
        <p v-else-if="meeting.status === 0" class="oa-footnote">只有会议发起人可以取消或标记完成。</p>
      </template>
    </StateBlock>
  </div>
</template>

<style scoped>
.oa-page {
  min-height: 100%;
  padding: var(--h5-gap-md) var(--h5-gap-lg) var(--h5-page-bottom);
  background: var(--h5-bg);
}

.oa-meet-head {
  padding: var(--h5-gap-lg);
}

.oa-meet-head-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--h5-gap-md);
}

.oa-meet-title {
  margin: 0;
  color: var(--h5-text);
  font-size: 18px;
  font-weight: 700;
  line-height: 26px;
}

.oa-meet-line {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text);
  font-size: 14px;
  line-height: 20px;
}

.oa-meet-meta {
  margin: var(--h5-gap-xs) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}

.oa-block {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.oa-text {
  margin: 0;
  color: var(--h5-text);
  font-size: 14px;
  line-height: 22px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.oa-empty {
  margin: 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.oa-actions {
  display: flex;
  gap: var(--h5-gap-md);
  margin-top: var(--h5-gap-lg);
}

.oa-footnote {
  margin: var(--h5-gap-md) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}
</style>
