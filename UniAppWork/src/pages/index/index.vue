<template>
  <view class="bench">
    <view class="hui-cover bench__cover">
      <view class="hui-cover__row">
        <text class="hui-cover__title">Hui Work</text>
        <text class="hui-cover__sub">{{ ENV_TEXT }}</text>
      </view>
      <text class="hui-cover__sub bench__greeting">{{ greeting }}</text>
    </view>

    <view class="hui-sheet bench__sheet">
      <view v-if="authStore.isLogin" class="who">
        <view class="hui-magnet">
          <view class="hui-icon hui-icon--primary-user" />
        </view>
        <view class="who__meta">
          <text class="who__name">{{ identityName }}</text>
          <text class="who__sub">账号 {{ authStore.account }}{{ identityTag }}</text>
        </view>
      </view>
      <view v-else class="who">
        <view class="hui-magnet hui-magnet--muted">
          <view class="hui-icon hui-icon--user" />
        </view>
        <view class="who__meta">
          <text class="who__name">未登录</text>
          <text class="who__sub">登录后使用生产管理功能</text>
        </view>
        <button class="who__login" hover-class="hui-press" size="mini" @tap="gotoLogin()">去登录</button>
      </view>

      <view v-if="dashboard || workItemSummary" class="dash">
        <view class="dash__stats">
          <view class="dash__stat" hover-class="hui-press" @tap="goPending">
            <text class="dash__num">{{ workItemSummary?.totalCount ?? dashboard?.pendingTaskCount ?? 0 }}</text>
            <text class="dash__label">我的待办</text>
          </view>
          <view class="dash__stat" hover-class="hui-press" @tap="goMine">
            <text class="dash__num">{{ dashboard?.initiatedCount ?? 0 }}</text>
            <text class="dash__label">我发起</text>
          </view>
          <view class="dash__stat" hover-class="hui-press" @tap="goMine">
            <text class="dash__num">{{ dashboard?.pendingRequestCount ?? 0 }}</text>
            <text class="dash__label">处理中申请</text>
          </view>
        </view>
        <view
          v-for="task in recentWorkItems"
          :key="task.id"
          class="dash__task hui-row-line"
          hover-class="hui-press"
          @tap="goPending"
        >
          <text class="dash__task-title hui-ellipsis">{{ task.title }}</text>
          <view class="hui-icon is-xs hui-icon--chevron-right" />
        </view>
        <view
          v-for="item in todaySchedules"
          :key="item.id"
          class="dash__task hui-row-line"
          hover-class="hui-press"
          @tap="openSchedule(item.id)"
        >
          <text class="dash__task-title hui-ellipsis">{{ item.title }}</text>
          <text class="hui-chip">{{ item.scheduleType }}</text>
        </view>
      </view>

      <view class="health hui-row-line">
        <text class="health__label">服务状态</text>
        <view class="health__state" @tap="probeHealth">
          <text class="health__value" :class="{ 'is-ok': health === 'ok', 'is-bad': health === 'down' }">
            {{ HEALTH_TEXT[health] }}
          </text>
          <view class="hui-icon is-xs hui-icon--refresh" />
        </view>
      </view>

      <view class="tiles hui-tile-grid">
        <view
          v-for="entry in ENTRIES"
          :key="entry.label"
          class="hui-tile"
          hover-class="hui-press"
          @tap="openEntry(entry)"
        >
          <view class="hui-magnet is-relative" :class="{ 'hui-magnet--muted': !entry.ready }">
            <view class="hui-icon" :class="entry.ready ? `hui-icon--primary-${entry.icon}` : `hui-icon--${entry.icon}`" />
          </view>
          <text class="hui-tile__label">{{ entry.label }}</text>
          <text v-if="entry.badge" class="tile__badge">{{ entry.badge > 99 ? '99+' : entry.badge }}</text>
        </view>
      </view>
      <text class="bench__hint">现场扫码业务随 UW5 批次接入</text>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { checkHealth, getAuthMe, type AuthMe } from '@/api/system';
import { getOaDashboard, type OaDashboard } from '@/api/oa';
import { getUnreadCount } from '@/api/notification';
import { getWorkItemSummary, listPendingWorkItems, type WorkItem, type WorkItemSummary } from '@/api/work-items';
import { ENV_NAME } from '@/config';
import { gotoLogin, navigateTo } from '@/utils/navigate';
import { requireLogin } from '@/utils/auth-guard';
import { showToast } from '@/utils/ui';
import { useAuthStore } from '@/stores/auth';

const authStore = useAuthStore();

type HealthState = 'probing' | 'ok' | 'down';

const health = ref<HealthState>('probing');
const unreadCount = ref(0);
const me = ref<AuthMe | null>(null);
const dashboard = ref<OaDashboard | null>(null);
const workItemSummary = ref<WorkItemSummary | null>(null);
const recentWorkItems = ref<WorkItem[]>([]);
const todaySchedules = computed(() => (dashboard.value?.todaySchedules ?? []).slice(0, 3));

const ENV_TEXT = computed(() => (ENV_NAME === 'production' ? '生产环境' : ENV_NAME === 'test' ? '测试环境' : '开发环境'));
const greeting = computed(() =>
  authStore.isLogin ? `${identityName.value}，今天也从现场开始` : '生产管理移动工作台'
);

/** 姓名（未填时退回账号）；挂了员工身份就在副标题里标出来。 */
const identityName = computed(() => me.value?.name || authStore.account);
const identityTag = computed(() => (me.value?.employeeId ? ' · 员工身份' : ''));

const HEALTH_TEXT: Record<HealthState, string> = {
  probing: '检测中',
  ok: '已连接',
  down: '不可达',
};

/** 待办与 OA 申请已接通；其余入口保留占位，业务就绪一批点亮一批。 */
const ENTRIES_BASE: Array<{ label: string; icon: string; ready: boolean; url: string; badgeKey: string }> = [
  { label: '待办', icon: 'doc', ready: true, url: '/pages/workflow/tasks', badgeKey: '' },
  { label: '我的申请', icon: 'edit', ready: true, url: '/pages/oa/index', badgeKey: '' },
  { label: '公告', icon: 'doc', ready: true, url: '/pages/oa/notices', badgeKey: '' },
  { label: '会议', icon: 'doc', ready: true, url: '/pages/oa/meetings', badgeKey: '' },
  { label: '日程', icon: 'clock', ready: true, url: '/pages/oa/schedules', badgeKey: '' },
  { label: '传阅', icon: 'doc', ready: true, url: '/pages/oa/circulations', badgeKey: '' },
  { label: '知识', icon: 'folder', ready: true, url: '/pages/oa/knowledge', badgeKey: '' },
  { label: '通知', icon: 'bell', ready: true, url: '/pages/notification/index', badgeKey: 'notification' },
  { label: '校园', icon: 'users', ready: true, url: '/pages/school/index', badgeKey: '' },
  { label: '仓储', icon: 'folder', ready: true, url: '/pages/erp/index', badgeKey: '' },
  { label: '服务台', icon: 'doc', ready: true, url: '/pages/service-desk/index', badgeKey: '' },
];

const ENTRIES = computed(() =>
  ENTRIES_BASE.map((entry) => ({
    ...entry,
    badge: entry.badgeKey === 'notification' ? unreadCount.value : 0,
  }))
);

function openEntry(entry: { label: string; ready: boolean; url: string }): void {
  if (!entry.ready) {
    showToast('该功能尚未接入');
    return;
  }
  if (!requireLogin()) {
    return;
  }
  navigateTo(entry.url);
}

async function probeHealth(): Promise<void> {
  health.value = 'probing';
  try {
    await checkHealth();
    health.value = 'ok';
  } catch {
    health.value = 'down';
  }
}

async function loadIdentity(): Promise<void> {
  if (!authStore.isLogin) {
    me.value = null;
    dashboard.value = null;
    workItemSummary.value = null;
    recentWorkItems.value = [];
    return;
  }
  const [identity, oaDashboard, todoSummary, todoPage] = await Promise.all([
    getAuthMe().catch(() => null),
    getOaDashboard().catch(() => null),
    getWorkItemSummary().catch(() => null),
    listPendingWorkItems({}, 1, 2).catch(() => null),
  ]);
  me.value = identity;
  dashboard.value = oaDashboard;
  workItemSummary.value = todoSummary;
  recentWorkItems.value = todoPage?.items ?? [];
}

function goPending(): void {
  if (requireLogin()) {
    navigateTo('/pages/workflow/tasks');
  }
}

function goMine(): void {
  if (requireLogin()) {
    navigateTo('/pages/oa/index');
  }
}

function openSchedule(id: string): void {
  if (requireLogin()) {
    navigateTo(`/pages/oa/schedule-form?id=${id}`);
  }
}

onShow(() => {
  void probeHealth();
  void loadIdentity();
});
</script>

<style lang="scss" scoped>
.bench {
  min-height: 100vh;
  padding-bottom: calc($hui-spacing-xl + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;

  &__cover {
    padding-top: calc($hui-spacing-lg + env(safe-area-inset-top));
  }

  &__greeting {
    margin-top: $hui-spacing-sm;
  }

  &__sheet {
    padding: $hui-spacing-md;
  }

  &__hint {
    display: block;
    margin-top: $hui-spacing-sm;
    font-size: $hui-font-size-xs;
    line-height: 36rpx;
    color: $hui-text-color-secondary;
  }
}

.who {
  display: flex;
  align-items: center;
  gap: $hui-spacing-sm;
  margin-bottom: $hui-spacing-md;

  &__meta {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4rpx;
    min-width: 0;
  }

  &__name {
    overflow: hidden;
    font-size: $hui-font-size-md;
    font-weight: $hui-font-weight-medium;
    line-height: 44rpx;
    color: $hui-text-color;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__sub {
    overflow: hidden;
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__login {
    flex-shrink: 0;
    margin: 0;
    padding: 0 $hui-spacing-base;
    height: 64rpx;
    line-height: 64rpx;
    font-size: $hui-font-size-sm;
    color: $hui-text-color-inverse;
    background-color: $hui-color-primary;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }
  }
}

.health {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-sm 0;

  &__label {
    font-size: $hui-font-size-sm;
    color: $hui-text-color-secondary;
  }

  &__state {
    display: flex;
    align-items: center;
    gap: $hui-spacing-xs;
  }

  &__value {
    font-size: $hui-font-size-sm;

    &.is-ok {
      color: $hui-color-success;
    }

    &.is-bad {
      color: $hui-color-danger;
    }
  }
}

/* OA 聚合卡：三个计数 + 最近待办两行 */
.dash {
  margin-top: $hui-spacing-sm;

  &__stats {
    display: flex;
    justify-content: space-between;
    padding: $hui-spacing-sm 0;
  }

  &__stat {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 4rpx;
  }

  &__num {
    font-size: $hui-font-size-xl;
    font-weight: $hui-font-weight-semibold;
    line-height: 56rpx;
    color: $hui-text-color;
  }

  &__label {
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }

  &__task {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: $hui-spacing-sm;
    padding: $hui-spacing-xs 0;
  }

  &__task-title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }
}

.tiles {
  margin-top: $hui-spacing-base;
}
</style>
