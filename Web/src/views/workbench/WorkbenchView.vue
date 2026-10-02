<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Bell,
  Calendar,
  Check,
  CircleCheck,
  Clock,
  Compass,
  Delete,
  Document,
  FolderOpened,
  Money,
  OfficeBuilding,
  Plus,
  Right,
  Suitcase,
  Warning,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  cancelOaExpense,
  cancelOaLeave,
  cancelOaMeeting,
  cancelOaTrip,
  completeOaMeeting,
  deleteOaSchedule,
  getOaDashboard,
  getOaExpenses,
  getOaLeaves,
  getOaMeetingRooms,
  getOaMeetings,
  getOaNotice,
  getOaSchedules,
  getOaTrips,
  markOaNoticeRead,
  saveOaExpense,
  saveOaLeave,
  saveOaMeeting,
  saveOaSchedule,
  saveOaTrip,
  submitOaExpense,
  submitOaLeave,
  submitOaTrip,
} from '@/api/modules/oa';
import { useAuthStore } from '@/stores/auth';
import type {
  OaDashboardDto,
  OaExpenseDto,
  OaLeaveDto,
  OaMeetingDto,
  OaMeetingRoomDto,
  OaNoticeDetailDto,
  OaNoticeDto,
  OaScheduleDto,
  OaTripDto,
} from '@/types/oa';

const router = useRouter();
const auth = useAuthStore();

const activeTab = ref<'overview' | 'schedules' | 'meetings' | 'requests'>('overview');

// 概览
const loadingDashboard = ref(false);
const dashboard = ref<OaDashboardDto | null>(null);

// 日程
const schedules = ref<OaScheduleDto[]>([]);
const schedulesLoading = ref(false);
const scheduleModalVisible = ref(false);
const scheduleSaving = ref(false);
const scheduleForm = reactive({
  title: '',
  scheduleType: 'WORK',
  startAt: '',
  endAt: '',
  isAllDay: false,
  description: '',
});

// 会议
const meetings = ref<OaMeetingDto[]>([]);
const meetingsLoading = ref(false);
const meetingRooms = ref<OaMeetingRoomDto[]>([]);
const meetingModalVisible = ref(false);
const meetingSaving = ref(false);
const meetingForm = reactive({
  title: '',
  roomId: '' as string | null,
  startAt: '',
  endAt: '',
  description: '',
});

// 审批
const requestType = ref<'leave' | 'trip' | 'expense'>('leave');
const leaves = ref<OaLeaveDto[]>([]);
const trips = ref<OaTripDto[]>([]);
const expenses = ref<OaExpenseDto[]>([]);
const requestsLoading = ref(false);

const leaveModalVisible = ref(false);
const leaveSaving = ref(false);
const leaveForm = reactive({
  leaveType: '事假',
  startAt: '',
  endAt: '',
  durationHours: 8,
  reason: '',
});

const tripModalVisible = ref(false);
const tripSaving = ref(false);
const tripForm = reactive({
  destination: '',
  startAt: '',
  endAt: '',
  estimatedAmount: 0,
  reason: '',
});

const expenseModalVisible = ref(false);
const expenseSaving = ref(false);
const expenseForm = reactive({
  expenseType: '日常报销',
  amount: 0,
  reason: '',
});

// 公告弹窗
const noticeModalVisible = ref(false);
const currentNotice = ref<OaNoticeDetailDto | null>(null);

const REQUEST_STATUS_MAP: Record<number, { label: string; type: string }> = {
  0: { label: '草稿', type: 'info' },
  1: { label: '审批中', type: 'warning' },
  2: { label: '已通过', type: 'success' },
  3: { label: '已驳回', type: 'danger' },
  4: { label: '已撤销', type: 'info' },
};

const MEETING_STATUS_MAP: Record<number, { label: string; type: string }> = {
  0: { label: '待开始', type: 'primary' },
  1: { label: '进行中', type: 'warning' },
  2: { label: '已结束', type: 'info' },
  3: { label: '已取消', type: 'danger' },
};

const SCHEDULE_TYPE_MAP: Record<string, { label: string; color: string }> = {
  WORK: { label: '工作', color: '#2f54eb' },
  MEETING: { label: '会议', color: '#722ed1' },
  PERSONAL: { label: '个人', color: '#13c2c2' },
  REMINDER: { label: '提醒', color: '#fa8c16' },
};

const currentDateStr = computed(() => {
  const d = new Date();
  const weekDays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`;
});

async function loadDashboardData() {
  if (!auth.isLogin) return;
  loadingDashboard.value = true;
  try {
    dashboard.value = await getOaDashboard();
  } catch {
    dashboard.value = null;
  } finally {
    loadingDashboard.value = false;
  }
}

async function loadSchedulesData() {
  if (!auth.isLogin) return;
  schedulesLoading.value = true;
  try {
    schedules.value = await getOaSchedules();
  } catch {
    schedules.value = [];
  } finally {
    schedulesLoading.value = false;
  }
}

async function loadMeetingsData() {
  if (!auth.isLogin) return;
  meetingsLoading.value = true;
  try {
    const [meetRes, roomsRes] = await Promise.all([
      getOaMeetings({ pageIndex: 1, pageSize: 50 }),
      getOaMeetingRooms(),
    ]);
    meetings.value = meetRes.items || [];
    meetingRooms.value = roomsRes || [];
  } catch {
    meetings.value = [];
    meetingRooms.value = [];
  } finally {
    meetingsLoading.value = false;
  }
}

async function loadRequestsData() {
  if (!auth.isLogin) return;
  requestsLoading.value = true;
  try {
    if (requestType.value === 'leave') {
      const res = await getOaLeaves({ pageIndex: 1, pageSize: 50 });
      leaves.value = res.items || [];
    } else if (requestType.value === 'trip') {
      const res = await getOaTrips({ pageIndex: 1, pageSize: 50 });
      trips.value = res.items || [];
    } else {
      const res = await getOaExpenses({ pageIndex: 1, pageSize: 50 });
      expenses.value = res.items || [];
    }
  } catch {
    leaves.value = [];
    trips.value = [];
    expenses.value = [];
  } finally {
    requestsLoading.value = false;
  }
}

function handleTabChange(tab: 'overview' | 'schedules' | 'meetings' | 'requests') {
  activeTab.value = tab;
  if (tab === 'overview') void loadDashboardData();
  else if (tab === 'schedules') void loadSchedulesData();
  else if (tab === 'meetings') void loadMeetingsData();
  else if (tab === 'requests') void loadRequestsData();
}

// 站内通知点击
async function handleViewNotice(notice: OaNoticeDto) {
  try {
    const detail = await getOaNotice(notice.id);
    currentNotice.value = detail;
    noticeModalVisible.value = true;
    if (!notice.isRead) {
      await markOaNoticeRead(notice.id);
      notice.isRead = true;
    }
  } catch {
    ElMessage.error('获取通知详情失败');
  }
}

// 日程新建
function openAddSchedule() {
  const now = new Date();
  const later = new Date(now.getTime() + 60 * 60 * 1000);
  scheduleForm.title = '';
  scheduleForm.scheduleType = 'WORK';
  scheduleForm.startAt = now.toISOString().slice(0, 16);
  scheduleForm.endAt = later.toISOString().slice(0, 16);
  scheduleForm.isAllDay = false;
  scheduleForm.description = '';
  scheduleModalVisible.value = true;
}

async function handleSaveSchedule() {
  if (!scheduleForm.title.trim()) {
    ElMessage.warning('请输入日程主题');
    return;
  }
  scheduleSaving.value = true;
  try {
    await saveOaSchedule({
      title: scheduleForm.title.trim(),
      scheduleType: scheduleForm.scheduleType,
      startAt: new Date(scheduleForm.startAt).toISOString(),
      endAt: new Date(scheduleForm.endAt).toISOString(),
      isAllDay: scheduleForm.isAllDay,
      description: scheduleForm.description.trim() || null,
    });
    ElMessage.success('日程添加成功');
    scheduleModalVisible.value = false;
    await Promise.all([loadSchedulesData(), loadDashboardData()]);
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存日程失败');
  } finally {
    scheduleSaving.value = false;
  }
}

async function handleDeleteSchedule(schedule: OaScheduleDto) {
  try {
    await ElMessageBox.confirm(`确定删除日程「${schedule.title}」吗？`, '删除日程', {
      type: 'warning',
    });
    await deleteOaSchedule(schedule.id);
    ElMessage.success('日程已删除');
    await Promise.all([loadSchedulesData(), loadDashboardData()]);
  } catch {
    // Cancelled
  }
}

// 会议新建与操作
function openAddMeeting() {
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const later = new Date(now.getTime() + 60 * 60 * 1000);
  meetingForm.title = '';
  meetingForm.roomId = meetingRooms.value[0]?.id || null;
  meetingForm.startAt = now.toISOString().slice(0, 16);
  meetingForm.endAt = later.toISOString().slice(0, 16);
  meetingForm.description = '';
  meetingModalVisible.value = true;
}

async function handleSaveMeeting() {
  if (!meetingForm.title.trim()) {
    ElMessage.warning('请输入会议主题');
    return;
  }
  meetingSaving.value = true;
  try {
    await saveOaMeeting({
      title: meetingForm.title.trim(),
      roomId: meetingForm.roomId || null,
      startAt: new Date(meetingForm.startAt).toISOString(),
      endAt: new Date(meetingForm.endAt).toISOString(),
      description: meetingForm.description.trim() || null,
    });
    ElMessage.success('会议预定成功');
    meetingModalVisible.value = false;
    await Promise.all([loadMeetingsData(), loadDashboardData()]);
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '预定会议失败');
  } finally {
    meetingSaving.value = false;
  }
}

async function handleCancelMeeting(meeting: OaMeetingDto) {
  try {
    await ElMessageBox.confirm(`确定取消会议「${meeting.title}」吗？`, '取消会议', {
      type: 'warning',
    });
    await cancelOaMeeting(meeting.id);
    ElMessage.success('会议已取消');
    await Promise.all([loadMeetingsData(), loadDashboardData()]);
  } catch {
    // Cancelled
  }
}

async function handleCompleteMeeting(meeting: OaMeetingDto) {
  try {
    await completeOaMeeting(meeting.id);
    ElMessage.success('会议已标记结束');
    await Promise.all([loadMeetingsData(), loadDashboardData()]);
  } catch {
    // Cancelled
  }
}

// 审批操作
function openAddLeave() {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  leaveForm.leaveType = '事假';
  leaveForm.startAt = now.toISOString().slice(0, 10);
  leaveForm.endAt = tomorrow.toISOString().slice(0, 10);
  leaveForm.durationHours = 8;
  leaveForm.reason = '';
  leaveModalVisible.value = true;
}

async function handleSaveLeave() {
  if (!leaveForm.reason.trim()) {
    ElMessage.warning('请输入请假原因');
    return;
  }
  leaveSaving.value = true;
  try {
    await saveOaLeave({
      leaveType: leaveForm.leaveType,
      startAt: new Date(leaveForm.startAt).toISOString(),
      endAt: new Date(leaveForm.endAt).toISOString(),
      durationHours: Number(leaveForm.durationHours) || 8,
      reason: leaveForm.reason.trim(),
    });
    ElMessage.success('请假申请已保存为草稿');
    leaveModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存失败');
  } finally {
    leaveSaving.value = false;
  }
}

async function handleSubmitLeave(item: OaLeaveDto) {
  try {
    await submitOaLeave(item.id);
    ElMessage.success('请假申请已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelLeave(item: OaLeaveDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此请假申请吗？', '撤回申请', { type: 'warning' });
    await cancelOaLeave(item.id);
    ElMessage.success('申请已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

function openAddTrip() {
  const now = new Date();
  const later = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  tripForm.destination = '';
  tripForm.startAt = now.toISOString().slice(0, 10);
  tripForm.endAt = later.toISOString().slice(0, 10);
  tripForm.estimatedAmount = 1000;
  tripForm.reason = '';
  tripModalVisible.value = true;
}

async function handleSaveTrip() {
  if (!tripForm.destination.trim() || !tripForm.reason.trim()) {
    ElMessage.warning('请填写出差目的地与事由');
    return;
  }
  tripSaving.value = true;
  try {
    await saveOaTrip({
      destination: tripForm.destination.trim(),
      startAt: new Date(tripForm.startAt).toISOString(),
      endAt: new Date(tripForm.endAt).toISOString(),
      estimatedAmount: Number(tripForm.estimatedAmount) || 0,
      reason: tripForm.reason.trim(),
    });
    ElMessage.success('出差申请已保存为草稿');
    tripModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存失败');
  } finally {
    tripSaving.value = false;
  }
}

async function handleSubmitTrip(item: OaTripDto) {
  try {
    await submitOaTrip(item.id);
    ElMessage.success('出差申请已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelTrip(item: OaTripDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此出差申请吗？', '撤回申请', { type: 'warning' });
    await cancelOaTrip(item.id);
    ElMessage.success('申请已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

function openAddExpense() {
  expenseForm.expenseType = '日常办公报销';
  expenseForm.amount = 100;
  expenseForm.reason = '';
  expenseModalVisible.value = true;
}

async function handleSaveExpense() {
  if (!expenseForm.reason.trim() || expenseForm.amount <= 0) {
    ElMessage.warning('请填写报销事由与有效报销金额');
    return;
  }
  expenseSaving.value = true;
  try {
    await saveOaExpense({
      expenseType: expenseForm.expenseType,
      reason: expenseForm.reason.trim(),
      items: [
        {
          expenseDate: new Date().toISOString(),
          expenseType: expenseForm.expenseType,
          amount: Number(expenseForm.amount),
          description: expenseForm.reason.trim(),
        },
      ],
    });
    ElMessage.success('报销单已保存为草稿');
    expenseModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存失败');
  } finally {
    expenseSaving.value = false;
  }
}

async function handleSubmitExpense(item: OaExpenseDto) {
  try {
    await submitOaExpense(item.id);
    ElMessage.success('报销单已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelExpense(item: OaExpenseDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此报销单吗？', '撤回申请', { type: 'warning' });
    await cancelOaExpense(item.id);
    ElMessage.success('报销单已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

function formatTime(iso: string): string {
  return iso ? iso.replace('T', ' ').slice(0, 16) : '';
}

onMounted(() => {
  void loadDashboardData();
  void loadMeetingsData();
});
</script>

<template>
  <PageContainer>
    <div class="workbench-page">
      <!-- 顶部工作台 Header -->
      <header class="wb-header">
        <div class="wb-title-box">
          <div class="user-greeting">
            <h1 class="page-title">
              {{ auth.displayName }}，欢迎使用工作台
            </h1>
            <span class="date-chip">{{ currentDateStr }}</span>
          </div>
          <p class="page-sub">个人事务与协同中心 · 待办处理、日程管理、会议预定与流程申请</p>
        </div>

        <div class="wb-quick-actions">
          <button type="button" class="wb-btn primary" @click="openAddSchedule">
            <el-icon><Calendar /></el-icon>
            <span>新建日程</span>
          </button>
          <button type="button" class="wb-btn outline" @click="openAddMeeting">
            <el-icon><OfficeBuilding /></el-icon>
            <span>预定会议</span>
          </button>
          <button type="button" class="wb-btn secondary" @click="openAddLeave">
            <el-icon><Suitcase /></el-icon>
            <span>发起审批</span>
          </button>
        </div>
      </header>

      <!-- 核心工作台 Navigation Tabs -->
      <nav class="wb-tabs">
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'overview' }"
          @click="handleTabChange('overview')"
        >
          <el-icon><Compass /></el-icon>
          <span>事务概览</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'schedules' }"
          @click="handleTabChange('schedules')"
        >
          <el-icon><Calendar /></el-icon>
          <span>个人日程</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'meetings' }"
          @click="handleTabChange('meetings')"
        >
          <el-icon><OfficeBuilding /></el-icon>
          <span>会议中心</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'requests' }"
          @click="handleTabChange('requests')"
        >
          <el-icon><Document /></el-icon>
          <span>我的申请</span>
        </button>
      </nav>

      <!-- 未登录提示 -->
      <StateEmpty v-if="!auth.isLogin" description="请先登录后使用个人工作台" />

      <!-- Tab 1: 事务概览 -->
      <section v-else-if="activeTab === 'overview'" class="tab-content">
        <StateLoading v-if="loadingDashboard" :rows="6" />

        <template v-else-if="dashboard">
          <!-- 3大核心指标卡片 -->
          <div class="kpi-grid">
            <div class="kpi-card pending-card">
              <div class="kpi-icon-wrap pending">
                <el-icon :size="24"><Clock /></el-icon>
              </div>
              <div class="kpi-info">
                <span class="kpi-label">待办审批与任务</span>
                <span class="kpi-val">{{ dashboard.pendingTaskCount }}</span>
              </div>
            </div>

            <div class="kpi-card request-card">
              <div class="kpi-icon-wrap request">
                <el-icon :size="24"><Document /></el-icon>
              </div>
              <div class="kpi-info">
                <span class="kpi-label">我发起的申请</span>
                <span class="kpi-val">{{ dashboard.initiatedCount }}</span>
              </div>
            </div>

            <div class="kpi-card approval-card">
              <div class="kpi-icon-wrap approval">
                <el-icon :size="24"><CircleCheck /></el-icon>
              </div>
              <div class="kpi-info">
                <span class="kpi-label">处理中的申请</span>
                <span class="kpi-val">{{ dashboard.pendingRequestCount }}</span>
              </div>
            </div>
          </div>

          <!-- 左右双栏结构 -->
          <div class="overview-grid">
            <!-- 左栏：今日日程与会议 -->
            <div class="col-left">
              <!-- 今日日程 -->
              <div class="card-box">
                <div class="box-head">
                  <div class="head-title">
                    <el-icon><Calendar /></el-icon>
                    <h2>今日日程</h2>
                  </div>
                  <button type="button" class="btn-text-link" @click="handleTabChange('schedules')">
                    <span>全部日程</span>
                    <el-icon><Right /></el-icon>
                  </button>
                </div>

                <div v-if="!dashboard.todaySchedules?.length" class="empty-inline">
                  <span>今日暂无排期日程，点击右上角快速新建</span>
                </div>
                <ul v-else class="schedule-mini-list">
                  <li v-for="sch in dashboard.todaySchedules" :key="sch.id" class="schedule-mini-item">
                    <span
                      class="type-dot"
                      :style="{ backgroundColor: SCHEDULE_TYPE_MAP[sch.scheduleType]?.color || '#2f54eb' }"
                    />
                    <div class="mini-main">
                      <span class="mini-title">{{ sch.title }}</span>
                      <span class="mini-time">{{ formatTime(sch.startAt) }} - {{ formatTime(sch.endAt) }}</span>
                    </div>
                  </li>
                </ul>
              </div>

              <!-- 待参加会议 -->
              <div class="card-box">
                <div class="box-head">
                  <div class="head-title">
                    <el-icon><OfficeBuilding /></el-icon>
                    <h2>近期会议</h2>
                  </div>
                  <button type="button" class="btn-text-link" @click="handleTabChange('meetings')">
                    <span>全部会议</span>
                    <el-icon><Right /></el-icon>
                  </button>
                </div>

                <div v-if="!dashboard.upcomingMeetings?.length" class="empty-inline">
                  <span>近期暂无会议安排</span>
                </div>
                <ul v-else class="meeting-mini-list">
                  <li v-for="meet in dashboard.upcomingMeetings" :key="meet.id" class="meeting-mini-item">
                    <div class="meet-main">
                      <span class="meet-title">{{ meet.title }}</span>
                      <span class="meet-meta">
                        <span class="room-chip">{{ meet.roomName || '未指定会议室' }}</span>
                        <span>{{ formatTime(meet.startAt) }}</span>
                      </span>
                    </div>
                    <el-tag size="small" :type="(MEETING_STATUS_MAP[meet.status]?.type as any) || 'info'">
                      {{ MEETING_STATUS_MAP[meet.status]?.label }}
                    </el-tag>
                  </li>
                </ul>
              </div>
            </div>

            <!-- 右栏：待办任务与企业公告 -->
            <div class="col-right">
              <!-- 待办工作流任务 -->
              <div class="card-box">
                <div class="box-head">
                  <div class="head-title">
                    <el-icon><Clock /></el-icon>
                    <h2>待办事项（{{ dashboard.pendingTasks?.length || 0 }}）</h2>
                  </div>
                </div>

                <div v-if="!dashboard.pendingTasks?.length" class="empty-inline">
                  <el-icon :size="20" color="#52c41a"><Check /></el-icon>
                  <span>太棒了，所有待办任务已处理完毕！</span>
                </div>
                <ul v-else class="task-mini-list">
                  <li v-for="task in dashboard.pendingTasks" :key="task.id" class="task-mini-item">
                    <div class="task-info">
                      <span class="task-title">{{ task.title }}</span>
                      <span class="task-sub">
                        <span>当前步骤：{{ task.currentStep || '审批中' }}</span>
                        <span>{{ formatTime(task.createdAt) }}</span>
                      </span>
                    </div>
                    <el-tag size="small" type="warning">{{ task.priority || '普通' }}</el-tag>
                  </li>
                </ul>
              </div>

              <!-- 站内通知公告 -->
              <div class="card-box">
                <div class="box-head">
                  <div class="head-title">
                    <el-icon><Bell /></el-icon>
                    <h2>通知公告</h2>
                  </div>
                </div>

                <div v-if="!dashboard.latestNotices?.length" class="empty-inline">
                  <span>暂无新发布的公告通知</span>
                </div>
                <ul v-else class="notice-mini-list">
                  <li
                    v-for="notice in dashboard.latestNotices"
                    :key="notice.id"
                    class="notice-mini-item"
                    @click="handleViewNotice(notice)"
                  >
                    <span v-if="!notice.isRead" class="unread-dot" title="未读" />
                    <span v-if="notice.isTop" class="top-tag">置顶</span>
                    <span class="notice-title ellipsis-1">{{ notice.title }}</span>
                    <span class="notice-date">{{ notice.publishAt?.slice(0, 10) || notice.createdAt.slice(0, 10) }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </template>
      </section>

      <!-- Tab 2: 个人日程 -->
      <section v-else-if="activeTab === 'schedules'" class="tab-content">
        <div class="schedules-header">
          <div class="sh-left">
            <h2>日程清单</h2>
            <span class="sh-sub">规划工作事项、会议排期与个人备忘</span>
          </div>
          <button type="button" class="wb-btn primary" @click="openAddSchedule">
            <el-icon><Plus /></el-icon>
            <span>新建日程</span>
          </button>
        </div>

        <StateLoading v-if="schedulesLoading" :rows="4" />
        <StateEmpty v-else-if="!schedules.length" description="暂无排期日程，点击右上角新建" />
        <div v-else class="schedules-list">
          <article v-for="sch in schedules" :key="sch.id" class="schedule-card">
            <div
              class="sch-color-bar"
              :style="{ backgroundColor: SCHEDULE_TYPE_MAP[sch.scheduleType]?.color || '#2f54eb' }"
            />
            <div class="sch-content">
              <div class="sch-head">
                <div class="sch-head-meta">
                  <span
                    class="sch-type-badge"
                    :style="{ color: SCHEDULE_TYPE_MAP[sch.scheduleType]?.color || '#2f54eb' }"
                  >
                    {{ SCHEDULE_TYPE_MAP[sch.scheduleType]?.label || sch.scheduleType }}
                  </span>
                  <span v-if="sch.isAllDay" class="allday-badge">全天</span>
                  <h3 class="sch-title">{{ sch.title }}</h3>
                </div>
                <button
                  type="button"
                  class="btn-icon-del"
                  title="删除日程"
                  @click="handleDeleteSchedule(sch)"
                >
                  <el-icon><Delete /></el-icon>
                </button>
              </div>
              <p v-if="sch.description" class="sch-desc">{{ sch.description }}</p>
              <div class="sch-time">
                <el-icon :size="13"><Clock /></el-icon>
                <span>{{ formatTime(sch.startAt) }} ~ {{ formatTime(sch.endAt) }}</span>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- Tab 3: 会议中心 -->
      <section v-else-if="activeTab === 'meetings'" class="tab-content">
        <div class="meetings-header">
          <div class="sh-left">
            <h2>会议安排与会议室</h2>
            <span class="sh-sub">查看正在进行或预定中的会议活动</span>
          </div>
          <button type="button" class="wb-btn primary" @click="openAddMeeting">
            <el-icon><OfficeBuilding /></el-icon>
            <span>预定会议</span>
          </button>
        </div>

        <StateLoading v-if="meetingsLoading" :rows="4" />
        <StateEmpty v-else-if="!meetings.length" description="暂无会议安排，点击右上角快速预定" />
        <div v-else class="meetings-grid">
          <article v-for="meet in meetings" :key="meet.id" class="meet-card">
            <div class="meet-card-head">
              <h3 class="meet-card-title">{{ meet.title }}</h3>
              <el-tag size="small" :type="(MEETING_STATUS_MAP[meet.status]?.type as any) || 'info'">
                {{ MEETING_STATUS_MAP[meet.status]?.label }}
              </el-tag>
            </div>
            <div class="meet-card-body">
              <div class="meet-row">
                <span class="meet-k">会议室：</span>
                <strong class="meet-v">{{ meet.roomName || '未指定或线上会议' }}</strong>
              </div>
              <div class="meet-row">
                <span class="meet-k">时间：</span>
                <span class="meet-v">{{ formatTime(meet.startAt) }} - {{ formatTime(meet.endAt) }}</span>
              </div>
            </div>
            <div v-if="meet.organizerUserId === auth.userId && meet.status <= 1" class="meet-card-foot">
              <button
                type="button"
                class="btn-action-outline danger"
                @click="handleCancelMeeting(meet)"
              >
                取消会议
              </button>
              <button
                v-if="meet.status === 1"
                type="button"
                class="btn-action-outline success"
                @click="handleCompleteMeeting(meet)"
              >
                结束会议
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- Tab 4: 我的申请 -->
      <section v-else-if="activeTab === 'requests'" class="tab-content">
        <div class="requests-top-bar">
          <div class="request-sub-tabs">
            <button
              type="button"
              class="sub-tab"
              :class="{ active: requestType === 'leave' }"
              @click="requestType = 'leave'; loadRequestsData()"
            >
              请假申请
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: requestType === 'trip' }"
              @click="requestType = 'trip'; loadRequestsData()"
            >
              出差申请
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: requestType === 'expense' }"
              @click="requestType = 'expense'; loadRequestsData()"
            >
              报销申请
            </button>
          </div>

          <div class="request-actions">
            <button
              v-if="requestType === 'leave'"
              type="button"
              class="wb-btn primary"
              @click="openAddLeave"
            >
              <el-icon><Plus /></el-icon>
              <span>发起请假</span>
            </button>
            <button
              v-else-if="requestType === 'trip'"
              type="button"
              class="wb-btn primary"
              @click="openAddTrip"
            >
              <el-icon><Plus /></el-icon>
              <span>发起出差</span>
            </button>
            <button
              v-else
              type="button"
              class="wb-btn primary"
              @click="openAddExpense"
            >
              <el-icon><Plus /></el-icon>
              <span>发起报销</span>
            </button>
          </div>
        </div>

        <StateLoading v-if="requestsLoading" :rows="4" />

        <!-- 请假列表 -->
        <template v-if="requestType === 'leave'">
          <StateEmpty v-if="!leaves.length" description="暂无请假申请记录" />
          <div v-else class="requests-list">
            <article v-for="item in leaves" :key="item.id" class="request-card-item">
              <div class="req-head">
                <span class="req-no">单号：{{ item.requestNo }}</span>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">类型与时长：</span>
                  <strong class="req-v">{{ item.leaveType }} · {{ item.durationHours }} 小时</strong>
                </div>
                <div class="req-row">
                  <span class="req-k">时间区间：</span>
                  <span class="req-v">{{ formatTime(item.startAt) }} 至 {{ formatTime(item.endAt) }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">请假事由：</span>
                  <span class="req-v">{{ item.reason }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitLeave(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelLeave(item)"
                >
                  撤回申请
                </button>
              </div>
            </article>
          </div>
        </template>

        <!-- 出差列表 -->
        <template v-else-if="requestType === 'trip'">
          <StateEmpty v-if="!trips.length" description="暂无出差申请记录" />
          <div v-else class="requests-list">
            <article v-for="item in trips" :key="item.id" class="request-card-item">
              <div class="req-head">
                <span class="req-no">单号：{{ item.requestNo }}</span>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">目的地：</span>
                  <strong class="req-v">{{ item.destination }}</strong>
                </div>
                <div class="req-row">
                  <span class="req-k">预计预算：</span>
                  <span class="req-v price">¥{{ item.estimatedAmount }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">起止时间：</span>
                  <span class="req-v">{{ formatTime(item.startAt) }} 至 {{ formatTime(item.endAt) }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">事由：</span>
                  <span class="req-v">{{ item.reason }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitTrip(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelTrip(item)"
                >
                  撤回申请
                </button>
              </div>
            </article>
          </div>
        </template>

        <!-- 报销列表 -->
        <template v-else>
          <StateEmpty v-if="!expenses.length" description="暂无报销单记录" />
          <div v-else class="requests-list">
            <article v-for="item in expenses" :key="item.id" class="request-card-item">
              <div class="req-head">
                <span class="req-no">单号：{{ item.requestNo }}</span>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">报销金额：</span>
                  <strong class="req-v price">¥{{ item.totalAmount }}</strong>
                </div>
                <div class="req-row">
                  <span class="req-k">报销类型：</span>
                  <span class="req-v">{{ item.expenseType }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">事由：</span>
                  <span class="req-v">{{ item.reason }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitExpense(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelExpense(item)"
                >
                  撤回申请
                </button>
              </div>
            </article>
          </div>
        </template>
      </section>

      <!-- 弹窗 1: 查看通知公告 -->
      <el-dialog
        v-model="noticeModalVisible"
        title="通知公告详情"
        width="600px"
      >
        <div v-if="currentNotice" class="notice-detail-body">
          <h2 class="nd-title">{{ currentNotice.title }}</h2>
          <div class="nd-meta">
            <span>发布日期：{{ currentNotice.publishAt?.slice(0, 10) || currentNotice.createdAt.slice(0, 10) }}</span>
            <el-tag size="small">{{ currentNotice.noticeType }}</el-tag>
          </div>
          <div class="nd-content">{{ currentNotice.content }}</div>
        </div>
      </el-dialog>

      <!-- 弹窗 2: 新建日程 -->
      <el-dialog
        v-model="scheduleModalVisible"
        title="新建个人日程"
        width="520px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">日程主题</label>
            <el-input v-model="scheduleForm.title" placeholder="例如：产品技术方案评审" maxlength="100" />
          </div>
          <div class="form-group">
            <label class="form-label">日程分类</label>
            <el-select v-model="scheduleForm.scheduleType" class="w-full">
              <el-option label="工作事项" value="WORK" />
              <el-option label="团队会议" value="MEETING" />
              <el-option label="个人备忘" value="PERSONAL" />
              <el-option label="重要提醒" value="REMINDER" />
            </el-select>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">开始时间</label>
              <el-input v-model="scheduleForm.startAt" type="datetime-local" />
            </div>
            <div class="form-group">
              <label class="form-label">结束时间</label>
              <el-input v-model="scheduleForm.endAt" type="datetime-local" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">补充说明</label>
            <el-input v-model="scheduleForm.description" type="textarea" :rows="3" placeholder="填写日程相关的备注或准备材料..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="scheduleModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="scheduleSaving" @click="handleSaveSchedule">保存日程</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 3: 预定会议 -->
      <el-dialog
        v-model="meetingModalVisible"
        title="预定内部会议"
        width="540px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">会议主题</label>
            <el-input v-model="meetingForm.title" placeholder="例如：Q4 业务迭代与需求对齐" maxlength="150" />
          </div>
          <div class="form-group">
            <label class="form-label">选择会议室</label>
            <el-select v-model="meetingForm.roomId" placeholder="请选择会议室" class="w-full" clearable>
              <el-option
                v-for="room in meetingRooms"
                :key="room.id"
                :label="`${room.name} (${room.location}, 容纳${room.capacity}人)`"
                :value="room.id"
              />
            </el-select>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">开始时间</label>
              <el-input v-model="meetingForm.startAt" type="datetime-local" />
            </div>
            <div class="form-group">
              <label class="form-label">结束时间</label>
              <el-input v-model="meetingForm.endAt" type="datetime-local" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">议题与说明</label>
            <el-input v-model="meetingForm.description" type="textarea" :rows="3" placeholder="简要说明本次会议核心讨论议程..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="meetingModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="meetingSaving" @click="handleSaveMeeting">立即预定</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 4: 请假申请 -->
      <el-dialog
        v-model="leaveModalVisible"
        title="发起请假申请"
        width="500px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label">请假类型</label>
            <el-select v-model="leaveForm.leaveType" class="w-full">
              <el-option label="事假" value="事假" />
              <el-option label="年假" value="年假" />
              <el-option label="病假" value="病假" />
              <el-option label="调休" value="调休" />
            </el-select>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">开始日期</label>
              <el-input v-model="leaveForm.startAt" type="date" />
            </div>
            <div class="form-group">
              <label class="form-label">结束日期</label>
              <el-input v-model="leaveForm.endAt" type="date" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">请假时长（小时）</label>
            <el-input-number v-model="leaveForm.durationHours" :min="1" :max="360" />
          </div>
          <div class="form-group">
            <label class="form-label required">请假事由</label>
            <el-input v-model="leaveForm.reason" type="textarea" :rows="3" placeholder="请如实详细填写请假原因..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="leaveModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="leaveSaving" @click="handleSaveLeave">保存申请</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 5: 出差申请 -->
      <el-dialog
        v-model="tripModalVisible"
        title="发起出差申请"
        width="500px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">出差目的地</label>
            <el-input v-model="tripForm.destination" placeholder="例如：上海市徐汇区客户现场" />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">出发日期</label>
              <el-input v-model="tripForm.startAt" type="date" />
            </div>
            <div class="form-group">
              <label class="form-label">返回日期</label>
              <el-input v-model="tripForm.endAt" type="date" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">预计预算金额 (元)</label>
            <el-input-number v-model="tripForm.estimatedAmount" :min="0" :step="100" />
          </div>
          <div class="form-group">
            <label class="form-label required">出差事由</label>
            <el-input v-model="tripForm.reason" type="textarea" :rows="3" placeholder="详细说明出差工作内容与目标..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="tripModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="tripSaving" @click="handleSaveTrip">保存申请</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 6: 报销申请 -->
      <el-dialog
        v-model="expenseModalVisible"
        title="发起费用报销"
        width="500px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label">报销类型</label>
            <el-select v-model="expenseForm.expenseType" class="w-full">
              <el-option label="日常办公报销" value="日常办公报销" />
              <el-option label="差旅交通费" value="差旅交通费" />
              <el-option label="业务招待费" value="业务招待费" />
              <el-option label="技术采购费" value="技术采购费" />
            </el-select>
          </div>
          <div class="form-group">
            <label class="form-label required">报销总金额 (元)</label>
            <el-input-number v-model="expenseForm.amount" :min="0.01" :precision="2" :step="50" />
          </div>
          <div class="form-group">
            <label class="form-label required">费用明细与说明</label>
            <el-input v-model="expenseForm.reason" type="textarea" :rows="3" placeholder="详细列出报销项目明细与票据说明..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="expenseModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="expenseSaving" @click="handleSaveExpense">保存报销单</el-button>
          </div>
        </template>
      </el-dialog>
    </div>
  </PageContainer>
</template>

<style scoped>
.workbench-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.wb-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  padding: 24px 28px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 12px;
}

.wb-title-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.user-greeting {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.date-chip {
  padding: 3px 10px;
  background: var(--bg-secondary, #f2f3f5);
  border-radius: 999px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.page-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.wb-quick-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.wb-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.wb-btn.primary {
  background: var(--primary-color, #2f54eb);
  border: 1px solid var(--primary-color, #2f54eb);
  color: #fff;
}

.wb-btn.primary:hover {
  background: #597ef7;
  border-color: #597ef7;
}

.wb-btn.outline {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #dcdfe6);
  color: var(--text-regular, #4e5969);
}

.wb-btn.outline:hover {
  border-color: var(--primary-color, #2f54eb);
  color: var(--primary-color, #2f54eb);
}

.wb-btn.secondary {
  background: var(--bg-secondary, #f2f3f5);
  border: 1px solid transparent;
  color: var(--text-primary, #1f2329);
}

.wb-btn.secondary:hover {
  background: #e5e6eb;
}

.wb-tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--border-line, #ebeef5);
  padding-bottom: 8px;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border-radius: 6px;
  background: transparent;
  border: none;
  color: var(--text-secondary, #86909c);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tab-btn:hover {
  color: var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.05);
}

.tab-btn.active {
  color: var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.08);
  font-weight: 600;
}

.tab-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 16px;
}

.kpi-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 24px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
}

.kpi-icon-wrap {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.kpi-icon-wrap.pending {
  background: #fff7e6;
  color: #fa8c16;
}

.kpi-icon-wrap.request {
  background: #e6f7ff;
  color: #1890ff;
}

.kpi-icon-wrap.approval {
  background: #f6ffed;
  color: #52c41a;
}

.kpi-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-label {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.kpi-val {
  font-size: 26px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
  line-height: 1;
}

.overview-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.col-left,
.col-right {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-box {
  padding: 20px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
}

.box-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-primary, #1f2329);
}

.head-title h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.btn-text-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: transparent;
  border: none;
  color: var(--primary-color, #2f54eb);
  font-size: 12px;
  cursor: pointer;
}

.empty-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 24px 0;
  justify-content: center;
  color: var(--text-secondary, #86909c);
  font-size: 13px;
}

.schedule-mini-list,
.meeting-mini-list,
.task-mini-list,
.notice-mini-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.schedule-mini-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  background: var(--bg-secondary, #fafafa);
  border-radius: 6px;
}

.type-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.mini-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.mini-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary, #1f2329);
}

.mini-time {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.meeting-mini-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--bg-secondary, #fafafa);
  border-radius: 6px;
}

.meet-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.meet-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary, #1f2329);
}

.meet-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.room-chip {
  padding: 1px 6px;
  background: #e6f7ff;
  color: #1890ff;
  border-radius: 4px;
}

.task-mini-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--bg-secondary, #fafafa);
  border-radius: 6px;
}

.task-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.task-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary, #1f2329);
}

.task-sub {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.notice-mini-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
}

.notice-mini-item:hover {
  background: var(--bg-secondary, #f2f3f5);
}

.unread-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f5222d;
  flex-shrink: 0;
}

.top-tag {
  padding: 1px 4px;
  border-radius: 3px;
  background: #fff1f0;
  color: #f5222d;
  font-size: 11px;
  flex-shrink: 0;
}

.notice-title {
  flex: 1;
  font-size: 13px;
  color: var(--text-primary, #1f2329);
}

.notice-date {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
  flex-shrink: 0;
}

.schedules-header,
.meetings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sh-left h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.sh-sub {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.schedules-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.schedule-card {
  display: flex;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  overflow: hidden;
}

.sch-color-bar {
  width: 5px;
  flex-shrink: 0;
}

.sch-content {
  flex: 1;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.sch-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sch-head-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sch-type-badge {
  font-size: 12px;
  font-weight: 600;
}

.allday-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: #f0f5ff;
  color: #2f54eb;
}

.sch-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.btn-icon-del {
  background: transparent;
  border: none;
  color: var(--text-secondary, #86909c);
  cursor: pointer;
  font-size: 14px;
}

.btn-icon-del:hover {
  color: #f5222d;
}

.sch-desc {
  margin: 0;
  font-size: 13px;
  color: var(--text-regular, #4e5969);
  line-height: 1.5;
}

.sch-time {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.meetings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.meet-card {
  padding: 18px 20px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.meet-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-line, #f0f0f0);
  padding-bottom: 8px;
}

.meet-card-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.meet-card-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.meet-row {
  display: flex;
  gap: 6px;
}

.meet-k {
  color: var(--text-secondary, #86909c);
  flex-shrink: 0;
}

.meet-v {
  color: var(--text-primary, #1f2329);
}

.meet-card-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border-line, #f0f0f0);
}

.btn-action-outline {
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  background: transparent;
  transition: all 0.15s;
}

.btn-action-outline.danger {
  border: 1px solid #ffa39e;
  color: #f5222d;
}

.btn-action-outline.danger:hover {
  background: #fff1f0;
}

.btn-action-outline.success {
  border: 1px solid #b7eb8f;
  color: #52c41a;
}

.btn-action-outline.success:hover {
  background: #f6ffed;
}

.requests-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-line, #ebeef5);
  padding-bottom: 12px;
}

.request-sub-tabs {
  display: flex;
  gap: 8px;
}

.sub-tab {
  padding: 6px 16px;
  border-radius: 999px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: var(--bg-card, #ffffff);
  color: var(--text-regular, #4e5969);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}

.sub-tab:hover {
  color: var(--primary-color, #2f54eb);
  border-color: var(--primary-color, #2f54eb);
}

.sub-tab.active {
  background: var(--primary-color, #2f54eb);
  color: #fff;
  border-color: var(--primary-color, #2f54eb);
}

.requests-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.request-card-item {
  padding: 16px 20px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.req-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-line, #f0f0f0);
  padding-bottom: 8px;
}

.req-no {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.req-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.req-row {
  display: flex;
  gap: 6px;
}

.req-k {
  color: var(--text-secondary, #86909c);
  flex-shrink: 0;
}

.req-v {
  color: var(--text-primary, #1f2329);
}

.req-v.price {
  color: #f5222d;
  font-weight: 600;
}

.req-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border-line, #f0f0f0);
}

.btn-req-action {
  padding: 4px 14px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-req-action.primary {
  background: var(--primary-color, #2f54eb);
  border: 1px solid var(--primary-color, #2f54eb);
  color: #fff;
}

.btn-req-action.danger {
  background: transparent;
  border: 1px solid #ffa39e;
  color: #f5222d;
}

.btn-req-action.danger:hover {
  background: #fff1f0;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.form-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.form-label.required::after {
  content: ' *';
  color: #f5222d;
}

.w-full {
  width: 100%;
}

.dialog-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.notice-detail-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.nd-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.nd-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-line, #f0f0f0);
}

.nd-content {
  font-size: 14px;
  color: var(--text-regular, #4e5969);
  line-height: 1.8;
  white-space: pre-wrap;
}

@media (max-width: 768px) {
  .overview-grid {
    grid-template-columns: 1fr;
  }
  .form-row-2 {
    grid-template-columns: 1fr;
  }
}
</style>
