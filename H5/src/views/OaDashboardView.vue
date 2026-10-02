<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import * as oaApi from '@/api/modules/oa';
import StateBlock from '@/components/StateBlock.vue';
import { useNavBack } from '@/composables/useNavBack';
import type { OaDashboardDto } from '@/types/oa';
import { formatTime } from '@/utils/format';
import {
  dashboardCounts,
  meetingStatusText,
  meetingTimeText,
  scheduleTimeText,
  scheduleTypeText,
  taskLineOf,
  taskPriorityText,
} from '@/utils/oa';

const goBack = useNavBack();

const dashboard = ref<OaDashboardDto | null>(null);
const loading = ref(false);
const error = ref(false);
const refreshing = ref(false);

async function load() {
  loading.value = true;
  error.value = false;
  try {
    dashboard.value = await oaApi.getDashboard();
  } catch {
    // 服务端整块取不到才进错误态，不做半屏假数据
    error.value = true;
  } finally {
    loading.value = false;
    refreshing.value = false;
  }
}

onMounted(load);

async function refresh() {
  refreshing.value = true;
  await load();
}

const counts = computed(() => (dashboard.value ? dashboardCounts(dashboard.value) : []));
const schedules = computed(() => dashboard.value?.todaySchedules ?? []);
const meetings = computed(() => dashboard.value?.upcomingMeetings ?? []);
const notices = computed(() => dashboard.value?.latestNotices ?? []);
const tasks = computed(() => dashboard.value?.pendingTasks ?? []);
</script>

<template>
  <div class="oa-page">
    <van-nav-bar title="工作台" left-arrow fixed placeholder @click-left="goBack" />

    <StateBlock :loading="loading && !dashboard" :error="error" :empty="!loading && !error && !dashboard" @retry="load">
      <template v-if="dashboard">
        <section class="hero hero--brand oa-metrics">
          <div v-for="item in counts" :key="item.label" class="oa-metric">
            <b class="num oa-metric-value">{{ item.value }}</b>
            <span class="oa-metric-label">{{ item.label }}</span>
            <span class="oa-metric-hint">{{ item.hint }}</span>
          </div>
        </section>

        <div class="oa-entries card-list">
          <router-link class="row" :to="{ name: 'oa-notices' }">
            <van-icon class="row-icon" name="volume-o" />
            <div class="row__main">
              <p class="row__title">公告</p>
              <p class="row__desc">发给我的公司通知，读过会自动标记</p>
            </div>
            <van-icon name="arrow" class="row-arrow" />
          </router-link>
          <router-link class="row" :to="{ name: 'oa-schedules' }">
            <van-icon class="row-icon" name="calendar-o" />
            <div class="row__main">
              <p class="row__title">日程</p>
              <p class="row__desc">自己的安排，可新增与删除</p>
            </div>
            <van-icon name="arrow" class="row-arrow" />
          </router-link>
          <router-link class="row" :to="{ name: 'oa-meetings' }">
            <van-icon class="row-icon" name="friends-o" />
            <div class="row__main">
              <p class="row__title">会议</p>
              <p class="row__desc">我组织或受邀的会议</p>
            </div>
            <van-icon name="arrow" class="row-arrow" />
          </router-link>
        </div>

        <van-pull-refresh v-model="refreshing" @refresh="refresh">
          <section class="oa-block card">
            <h2 class="section-head">今天日程</h2>
            <div v-if="!schedules.length" class="oa-empty">今天没有安排</div>
            <div v-for="item in schedules" v-else :key="item.id" class="oa-item">
              <div class="oa-item-main">
                <p class="oa-item-title">{{ item.title }}</p>
                <p class="oa-item-sub">{{ scheduleTimeText(item) }} · {{ scheduleTypeText(item.scheduleType) || '日程' }}</p>
              </div>
              <span v-if="item.remindAt" class="badge badge--state-muted">提醒 {{ formatTime(item.remindAt) }}</span>
            </div>
          </section>

          <section class="oa-block card">
            <div class="oa-block-head">
              <h2 class="section-head">未来 7 天会议</h2>
              <router-link class="oa-more" :to="{ name: 'oa-meetings' }">全部</router-link>
            </div>
            <div v-if="!meetings.length" class="oa-empty">这几天没有排期中的会议</div>
            <router-link
              v-for="item in meetings"
              :key="item.id"
              class="oa-item oa-item--link"
              :to="{ name: 'oa-meeting-detail', params: { id: item.id } }"
            >
              <div class="oa-item-main">
                <p class="oa-item-title">{{ item.title }}</p>
                <p class="oa-item-sub">{{ meetingTimeText(item.startAt, item.endAt) }}</p>
                <p v-if="item.roomName" class="oa-item-sub">{{ item.roomName }}{{ item.roomLocation ? ` · ${item.roomLocation}` : '' }}</p>
              </div>
              <span class="badge badge--state-doing">{{ meetingStatusText(item.status) }}</span>
            </router-link>
          </section>

          <section class="oa-block card">
            <div class="oa-block-head">
              <h2 class="section-head">最新公告</h2>
              <router-link class="oa-more" :to="{ name: 'oa-notices' }">全部</router-link>
            </div>
            <div v-if="!notices.length" class="oa-empty">暂时没有被推送给我的公告</div>
            <router-link
              v-for="item in notices"
              :key="item.id"
              class="oa-item oa-item--link"
              :to="{ name: 'oa-notice-detail', params: { id: item.id } }"
            >
              <span v-if="!item.isRead" class="oa-dot" />
              <div class="oa-item-main">
                <p class="oa-item-title">{{ item.title }}</p>
                <p class="oa-item-sub">{{ item.noticeType || '公告' }} · {{ formatTime(item.publishAt || item.createdAt) }}</p>
              </div>
              <span v-if="item.isTop" class="badge badge--state-warn">置顶</span>
            </router-link>
          </section>

          <section class="oa-block card">
            <h2 class="section-head">待我处理</h2>
            <div v-if="!tasks.length" class="oa-empty">没有等你办理的待办</div>
            <div v-for="item in tasks" :key="item.id" class="oa-item">
              <div class="oa-item-main">
                <p class="oa-item-title">{{ taskLineOf(item) }}</p>
                <p class="oa-item-sub">
                  当前环节：{{ item.currentStep || '—' }} · {{ formatTime(item.createdAt) }}
                </p>
              </div>
              <span v-if="taskPriorityText(item.priority)" class="badge badge--state-muted">
                {{ taskPriorityText(item.priority) }}
              </span>
            </div>
            <!-- 服务端没有给用户端的办理动作接口，办理在管理端完成，这里不造入口 -->
            <p v-if="tasks.length" class="oa-note">待办的办理由管理员在后台完成，H5 只展示进度。</p>
          </section>
        </van-pull-refresh>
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

.oa-metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--h5-gap-sm);
  padding: var(--h5-gap-lg) var(--h5-gap-md);
}

.oa-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
}

.oa-metric-value {
  font-size: 24px;
  font-weight: 700;
  line-height: 30px;
}

.oa-metric-label {
  font-size: 12px;
  line-height: 17px;
}

/* 口径说明是三级信息，压到半透明白避免抢过数字 */
.oa-metric-hint {
  font-size: 10px;
  line-height: 14px;
  opacity: 0.72;
}

.oa-entries {
  margin-top: var(--h5-gap-md);
}

.oa-block {
  margin-top: var(--h5-gap-md);
  padding: var(--h5-gap-md) var(--h5-gap-lg);
}

.oa-block-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.oa-more {
  color: var(--h5-primary);
  font-size: 12px;
}

.oa-item {
  display: flex;
  align-items: center;
  gap: var(--h5-gap-md);
  padding: var(--h5-gap-sm) 0;
  border-bottom: var(--h5-hairline) solid var(--h5-border);
  color: inherit;
  text-decoration: none;
}

.oa-item:last-child {
  border-bottom: 0;
}

.oa-item--link:active {
  opacity: 0.7;
}

.oa-item-main {
  flex: 1;
  min-width: 0;
}

.oa-item-title {
  margin: 0;
  overflow: hidden;
  color: var(--h5-text);
  font-size: 14px;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.oa-item-sub {
  margin: 2px 0 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 17px;
}

.oa-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--h5-danger);
}

.oa-empty {
  padding: var(--h5-gap-md) 0;
  color: var(--h5-text-tertiary);
  font-size: 12px;
  line-height: 18px;
}

.oa-note {
  margin: var(--h5-gap-sm) 0 0;
  color: var(--h5-text-tertiary);
  font-size: 11px;
  line-height: 16px;
}
</style>
