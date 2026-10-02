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
  Reading,
  Right,
  School,
  Suitcase,
  Warning,
} from '@element-plus/icons-vue';

import PageContainer from '@/components/PageContainer.vue';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import {
  cancelOaAssetLoan,
  cancelOaCertificateLoan,
  cancelOaExpense,
  cancelOaLeave,
  cancelOaMeeting,
  cancelOaOvertime,
  cancelOaTrip,
  cancelOaVehicleRequest,
  completeOaMeeting,
  deleteOaSchedule,
  getOaAssetLoans,
  getOaAssetOptions,
  getOaCertificateLoans,
  getOaCertificates,
  getOaDashboard,
  getOaExpenses,
  getOaLeaves,
  getOaMeetingRooms,
  getOaMeetings,
  getOaNotice,
  getOaOvertimes,
  getOaSchedules,
  getOaTrips,
  getOaVehicleRequests,
  getOaVehicles,
  markOaNoticeRead,
  saveOaAssetLoan,
  saveOaCertificateLoan,
  saveOaExpense,
  saveOaLeave,
  saveOaMeeting,
  saveOaOvertime,
  saveOaSchedule,
  saveOaTrip,
  saveOaVehicleRequest,
  submitOaAssetLoan,
  submitOaCertificateLoan,
  submitOaExpense,
  submitOaLeave,
  submitOaOvertime,
  submitOaTrip,
  submitOaVehicleRequest,
} from '@/api/modules/oa';
import * as knowledgeApi from '@/api/modules/knowledge';
import * as schoolApi from '@/api/modules/school';
import * as collabApi from '@/api/modules/collaboration';
import * as circApi from '@/api/modules/circulation';
import { useAuthStore } from '@/stores/auth';
import type {
  OaAssetLoanDto,
  OaAssetOptionDto,
  OaCertificateLoanDto,
  OaCertificateOptionDto,
  OaDashboardDto,
  OaExpenseDto,
  OaLeaveDto,
  OaMeetingDto,
  OaMeetingRoomDto,
  OaNoticeDetailDto,
  OaNoticeDto,
  OaOvertimeDto,
  OaScheduleDto,
  OaTripDto,
  OaVehicleOptionDto,
  OaVehicleRequestDto,
} from '@/types/oa';
import type { OaKnowledgeDocumentDto, OaKnowledgeVersionDto } from '@/types/knowledge';
import type {
  SchoolIdentityDto,
  SchoolPortalScheduleDto,
  SchoolStudentAcademicChangeDto,
  SchoolStudentAwardDisciplineDto,
  SchoolStudentDashboardDto,
  SchoolTeacherDashboardDto,
} from '@/types/school';
import type { OaProjectDto, OaTaskDto } from '@/types/collaboration';
import type { OaCirculationDto } from '@/types/circulation';

const router = useRouter();
const auth = useAuthStore();

const activeTab = ref<'overview' | 'schedules' | 'meetings' | 'requests' | 'knowledge' | 'campus' | 'projects' | 'circulations'>('overview');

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
const requestType = ref<'leave' | 'overtime' | 'trip' | 'expense' | 'asset' | 'vehicle' | 'certificate'>('leave');
const leaves = ref<OaLeaveDto[]>([]);
const overtimes = ref<OaOvertimeDto[]>([]);
const trips = ref<OaTripDto[]>([]);
const expenses = ref<OaExpenseDto[]>([]);
const assetLoans = ref<OaAssetLoanDto[]>([]);
const vehicles = ref<OaVehicleRequestDto[]>([]);
const certificates = ref<OaCertificateLoanDto[]>([]);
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

const overtimeModalVisible = ref(false);
const overtimeSaving = ref(false);
const overtimeForm = reactive({
  durationMinutes: 120,
  settlementType: 'TIME_OFF' as 'TIME_OFF' | 'PAYMENT',
  startAt: '',
  endAt: '',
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

const assetLoanModalVisible = ref(false);
const assetLoanSaving = ref(false);
const assetOptionsLoading = ref(false);
const assetOptions = ref<OaAssetOptionDto[]>([]);
const assetLoanForm = reactive({
  assetId: '',
  purpose: '',
  expectedReturnAt: '',
});

const vehicleModalVisible = ref(false);
const vehicleSaving = ref(false);
const vehicleOptionsLoading = ref(false);
const vehicleOptions = ref<OaVehicleOptionDto[]>([]);
const vehicleForm = reactive({
  vehicleId: '',
  startAt: '',
  endAt: '',
  destination: '',
  passengerCount: 1,
  purpose: '',
});

const certificateModalVisible = ref(false);
const certificateSaving = ref(false);
const certificateOptionsLoading = ref(false);
const certificateOptions = ref<OaCertificateOptionDto[]>([]);
const certificateForm = reactive({
  certificateId: '',
  expectedReturnAt: '',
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

const SETTLEMENT_TYPE_MAP: Record<string, { label: string; type: string }> = {
  TIME_OFF: { label: '调休假', type: 'primary' },
  PAYMENT: { label: '加班费', type: 'success' },
};

const ASSET_LOAN_STATUS_MAP: Record<string, { label: string; type: string }> = {
  PENDING: { label: '待发放', type: 'info' },
  BORROWED: { label: '使用中', type: 'warning' },
  RETURNED: { label: '已归还', type: 'success' },
};

const CERT_LOAN_STATUS_MAP: Record<string, { label: string; type: string }> = {
  PENDING: { label: '待出借', type: 'info' },
  BORROWED: { label: '借用中', type: 'warning' },
  RETURNED: { label: '已归还', type: 'success' },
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
    } else if (requestType.value === 'overtime') {
      const res = await getOaOvertimes({ pageIndex: 1, pageSize: 50 });
      overtimes.value = res.items || [];
    } else if (requestType.value === 'trip') {
      const res = await getOaTrips({ pageIndex: 1, pageSize: 50 });
      trips.value = res.items || [];
    } else if (requestType.value === 'expense') {
      const res = await getOaExpenses({ pageIndex: 1, pageSize: 50 });
      expenses.value = res.items || [];
    } else if (requestType.value === 'asset') {
      const res = await getOaAssetLoans({ pageIndex: 1, pageSize: 50 });
      assetLoans.value = res.items || [];
    } else if (requestType.value === 'vehicle') {
      const res = await getOaVehicleRequests({ pageIndex: 1, pageSize: 50 });
      vehicles.value = res.items || [];
    } else if (requestType.value === 'certificate') {
      const res = await getOaCertificateLoans({ pageIndex: 1, pageSize: 50 });
      certificates.value = res.items || [];
    }
  } catch {
    leaves.value = [];
    overtimes.value = [];
    trips.value = [];
    expenses.value = [];
    assetLoans.value = [];
    vehicles.value = [];
    certificates.value = [];
  } finally {
    requestsLoading.value = false;
  }
}

function handleTabChange(tab: 'overview' | 'schedules' | 'meetings' | 'requests' | 'knowledge' | 'campus' | 'projects' | 'circulations') {
  activeTab.value = tab;
  if (tab === 'overview') void loadDashboardData();
  else if (tab === 'schedules') void loadSchedulesData();
  else if (tab === 'meetings') void loadMeetingsData();
  else if (tab === 'requests') void loadRequestsData();
  else if (tab === 'knowledge') void loadKnowledgeData();
  else if (tab === 'campus') void loadSchoolData();
  else if (tab === 'projects') void loadProjectsData();
  else if (tab === 'circulations') void loadCirculationsData();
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

// 加班操作
function openAddOvertime() {
  const now = new Date();
  const later = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  overtimeForm.durationMinutes = 120;
  overtimeForm.settlementType = 'TIME_OFF';
  overtimeForm.startAt = now.toISOString().slice(0, 16);
  overtimeForm.endAt = later.toISOString().slice(0, 16);
  overtimeForm.reason = '';
  overtimeModalVisible.value = true;
}

async function handleSaveOvertime() {
  if (!overtimeForm.reason.trim()) {
    ElMessage.warning('请输入加班事由');
    return;
  }
  if (overtimeForm.durationMinutes <= 0) {
    ElMessage.warning('加班时长必须大于0分钟');
    return;
  }
  overtimeSaving.value = true;
  try {
    await saveOaOvertime({
      durationMinutes: Number(overtimeForm.durationMinutes),
      settlementType: overtimeForm.settlementType,
      startAt: new Date(overtimeForm.startAt).toISOString(),
      endAt: new Date(overtimeForm.endAt).toISOString(),
      reason: overtimeForm.reason.trim(),
    });
    ElMessage.success('加班申请已保存为草稿');
    overtimeModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存加班申请失败');
  } finally {
    overtimeSaving.value = false;
  }
}

async function handleSubmitOvertime(item: OaOvertimeDto) {
  try {
    const commandId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    await submitOaOvertime(item.id, {
      commandId,
      expectedRevision: item.revision,
    });
    ElMessage.success('加班申请已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelOvertime(item: OaOvertimeDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此加班申请吗？', '撤回申请', { type: 'warning' });
    await cancelOaOvertime(item.id);
    ElMessage.success('加班申请已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

// 资产借用操作
async function openAddAssetLoan() {
  const now = new Date();
  const returnDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  assetLoanForm.assetId = '';
  assetLoanForm.purpose = '';
  assetLoanForm.expectedReturnAt = returnDate.toISOString().slice(0, 10);
  assetLoanModalVisible.value = true;
  assetOptionsLoading.value = true;
  try {
    const list = await getOaAssetOptions();
    assetOptions.value = list || [];
    if (assetOptions.value.length > 0) {
      assetLoanForm.assetId = assetOptions.value[0].id;
    }
  } catch {
    ElMessage.error('加载可借用资产列表失败');
  } finally {
    assetOptionsLoading.value = false;
  }
}

async function handleSaveAssetLoan() {
  if (!assetLoanForm.assetId) {
    ElMessage.warning('请选择需要借用的固定资产');
    return;
  }
  if (!assetLoanForm.purpose.trim()) {
    ElMessage.warning('请输入资产借用事由');
    return;
  }
  if (!assetLoanForm.expectedReturnAt) {
    ElMessage.warning('请选择预计归还日期');
    return;
  }
  assetLoanSaving.value = true;
  try {
    await saveOaAssetLoan({
      assetId: assetLoanForm.assetId,
      purpose: assetLoanForm.purpose.trim(),
      expectedReturnAt: new Date(assetLoanForm.expectedReturnAt).toISOString(),
    });
    ElMessage.success('资产借用申请已保存为草稿');
    assetLoanModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存资产借用申请失败');
  } finally {
    assetLoanSaving.value = false;
  }
}

async function handleSubmitAssetLoan(item: OaAssetLoanDto) {
  try {
    const commandId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    await submitOaAssetLoan(item.id, {
      commandId,
      expectedRevision: item.revision,
    });
    ElMessage.success('资产借用申请已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelAssetLoan(item: OaAssetLoanDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此资产借用申请吗？', '撤回申请', { type: 'warning' });
    await cancelOaAssetLoan(item.id);
    ElMessage.success('资产借用申请已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

// 用车操作
async function openAddVehicle() {
  const now = new Date();
  const start = new Date(now.getTime() + 60 * 60 * 1000);
  const end = new Date(now.getTime() + 4 * 60 * 60 * 1000);
  vehicleForm.vehicleId = '';
  vehicleForm.destination = '';
  vehicleForm.passengerCount = 1;
  vehicleForm.purpose = '';
  vehicleForm.startAt = start.toISOString().slice(0, 16);
  vehicleForm.endAt = end.toISOString().slice(0, 16);
  vehicleModalVisible.value = true;
  vehicleOptionsLoading.value = true;
  try {
    const list = await getOaVehicles();
    vehicleOptions.value = list || [];
  } catch {
    ElMessage.error('加载可用车辆列表失败');
  } finally {
    vehicleOptionsLoading.value = false;
  }
}

async function handleSaveVehicle() {
  if (!vehicleForm.destination.trim()) {
    ElMessage.warning('请输入目的地');
    return;
  }
  if (!vehicleForm.purpose.trim()) {
    ElMessage.warning('请输入用车事由');
    return;
  }
  if (!vehicleForm.startAt || !vehicleForm.endAt) {
    ElMessage.warning('请选择用车起止时间');
    return;
  }
  vehicleSaving.value = true;
  try {
    await saveOaVehicleRequest({
      vehicleId: vehicleForm.vehicleId || null,
      destination: vehicleForm.destination.trim(),
      passengerCount: Number(vehicleForm.passengerCount) || 1,
      purpose: vehicleForm.purpose.trim(),
      startAt: new Date(vehicleForm.startAt).toISOString(),
      endAt: new Date(vehicleForm.endAt).toISOString(),
    });
    ElMessage.success('用车申请已保存为草稿');
    vehicleModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存用车申请失败');
  } finally {
    vehicleSaving.value = false;
  }
}

async function handleSubmitVehicle(item: OaVehicleRequestDto) {
  try {
    const commandId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    await submitOaVehicleRequest(item.id, {
      commandId,
      expectedRevision: item.revision,
    });
    ElMessage.success('用车申请已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelVehicle(item: OaVehicleRequestDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此用车申请吗？', '撤回申请', { type: 'warning' });
    await cancelOaVehicleRequest(item.id);
    ElMessage.success('用车申请已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

// 证照借用操作
async function openAddCertificate() {
  const now = new Date();
  const returnDate = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  certificateForm.certificateId = '';
  certificateForm.expectedReturnAt = returnDate.toISOString().slice(0, 10);
  certificateModalVisible.value = true;
  certificateOptionsLoading.value = true;
  try {
    const list = await getOaCertificates();
    certificateOptions.value = list || [];
    if (certificateOptions.value.length > 0) {
      certificateForm.certificateId = certificateOptions.value[0].id;
    }
  } catch {
    ElMessage.error('加载可借用证照列表失败');
  } finally {
    certificateOptionsLoading.value = false;
  }
}

async function handleSaveCertificate() {
  if (!certificateForm.certificateId) {
    ElMessage.warning('请选择需要借用的证照');
    return;
  }
  if (!certificateForm.expectedReturnAt) {
    ElMessage.warning('请选择预计归还日期');
    return;
  }
  certificateSaving.value = true;
  try {
    await saveOaCertificateLoan({
      certificateId: certificateForm.certificateId,
      expectedReturnAt: new Date(certificateForm.expectedReturnAt).toISOString(),
    });
    ElMessage.success('证照借用申请已保存为草稿');
    certificateModalVisible.value = false;
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '保存证照借用申请失败');
  } finally {
    certificateSaving.value = false;
  }
}

async function handleSubmitCertificate(item: OaCertificateLoanDto) {
  try {
    const commandId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
    await submitOaCertificateLoan(item.id, {
      commandId,
      expectedRevision: item.revision,
    });
    ElMessage.success('证照借用申请已送审');
    await loadRequestsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '送审失败');
  }
}

async function handleCancelCertificate(item: OaCertificateLoanDto) {
  try {
    await ElMessageBox.confirm('确定要撤回此证照借用申请吗？', '撤回申请', { type: 'warning' });
    await cancelOaCertificateLoan(item.id);
    ElMessage.success('证照借用申请已撤回');
    await loadRequestsData();
  } catch {
    // Cancelled
  }
}

function formatTime(iso: string): string {
  return iso ? iso.replace('T', ' ').slice(0, 16) : '';
}

// ---- 知识文档 (Knowledge) ----
const docs = ref<OaKnowledgeDocumentDto[]>([]);
const docsLoading = ref(false);
const docKeyword = ref('');
const currentDoc = ref<OaKnowledgeDocumentDto | null>(null);
const docVersions = ref<OaKnowledgeVersionDto[]>([]);
const versionsLoading = ref(false);
const docDrawerVisible = ref(false);

const createDocModalVisible = ref(false);
const docSaving = ref(false);
const createDocForm = reactive({
  title: '',
  visibility: 'TEAM',
});

const createVersionModalVisible = ref(false);
const versionSaving = ref(false);
const createVersionForm = reactive({
  content: '',
  versionNote: '',
});

async function loadKnowledgeData() {
  docsLoading.value = true;
  try {
    const res = await knowledgeApi.getKnowledgeDocuments({ keyword: docKeyword.value.trim() || undefined });
    docs.value = res.items || [];
  } catch {
    docs.value = [];
  } finally {
    docsLoading.value = false;
  }
}

async function openDocDetail(doc: OaKnowledgeDocumentDto) {
  currentDoc.value = doc;
  docDrawerVisible.value = true;
  versionsLoading.value = true;
  try {
    const detail = await knowledgeApi.getKnowledgeDocument(doc.id);
    currentDoc.value = detail;
    const vRes = await knowledgeApi.getKnowledgeVersions(doc.id, 1, 20);
    docVersions.value = vRes.items || [];
  } catch {
    docVersions.value = [];
  } finally {
    versionsLoading.value = false;
  }
}

function openCreateDoc() {
  createDocForm.title = '';
  createDocForm.visibility = 'TEAM';
  createDocModalVisible.value = true;
}

async function handleSaveDoc() {
  if (!createDocForm.title.trim()) {
    ElMessage.warning('请输入文档标题');
    return;
  }
  docSaving.value = true;
  try {
    const id = await knowledgeApi.createKnowledgeDocument({
      title: createDocForm.title.trim(),
      visibility: createDocForm.visibility,
    });
    ElMessage.success('文档创建成功');
    createDocModalVisible.value = false;
    await loadKnowledgeData();
    const created = docs.value.find((d) => d.id === id);
    if (created) openDocDetail(created);
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '创建文档失败');
  } finally {
    docSaving.value = false;
  }
}

function openCreateVersion() {
  if (!currentDoc.value) return;
  createVersionForm.content = currentDoc.value.currentVersion?.content || '';
  createVersionForm.versionNote = '';
  createVersionModalVisible.value = true;
}

async function handleSaveVersion() {
  if (!currentDoc.value || !createVersionForm.content.trim()) {
    ElMessage.warning('版本内容不能为空');
    return;
  }
  versionSaving.value = true;
  try {
    await knowledgeApi.createKnowledgeVersion(currentDoc.value.id, {
      expectedRevision: currentDoc.value.revision,
      content: createVersionForm.content.trim(),
      versionNote: createVersionForm.versionNote.trim() || undefined,
    });
    ElMessage.success('新版本发布成功');
    createVersionModalVisible.value = false;
    await openDocDetail(currentDoc.value);
    await loadKnowledgeData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '发布版本失败');
  } finally {
    versionSaving.value = false;
  }
}

// ---- 智慧校园 (Campus) ----
const schoolLoading = ref(false);
const schoolIdentities = ref<SchoolIdentityDto[]>([]);
const currentRole = ref<'STUDENT' | 'TEACHER' | null>(null);
const studentDashboard = ref<SchoolStudentDashboardDto | null>(null);
const studentSchedule = ref<SchoolPortalScheduleDto[]>([]);
const studentAwards = ref<SchoolStudentAwardDisciplineDto[]>([]);
const studentChanges = ref<SchoolStudentAcademicChangeDto[]>([]);
const studentSubTab = ref<'schedule' | 'awards' | 'changes'>('schedule');
const teacherDashboard = ref<SchoolTeacherDashboardDto | null>(null);
const teacherSchedule = ref<SchoolPortalScheduleDto[]>([]);

async function loadSchoolData() {
  schoolLoading.value = true;
  try {
    const me = await schoolApi.getSchoolMe();
    schoolIdentities.value = me.identities || [];
    if (!schoolIdentities.value.length) {
      currentRole.value = null;
      return;
    }

    const first = schoolIdentities.value[0];
    const today = new Date().toISOString().slice(0, 10);
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    if (first.subjectType === 'STUDENT') {
      currentRole.value = 'STUDENT';
      const [d, s, aw, ch] = await Promise.all([
        schoolApi.getStudentDashboard(first.schoolId).catch(() => null),
        schoolApi.getStudentSchedule(today, nextWeek, first.schoolId).catch(() => []),
        schoolApi.getStudentAwardDisciplines(first.schoolId).catch(() => ({ items: [] })),
        schoolApi.getStudentAcademicChanges(first.schoolId).catch(() => ({ items: [] })),
      ]);
      studentDashboard.value = d;
      studentSchedule.value = s;
      studentAwards.value = aw.items || [];
      studentChanges.value = ch.items || [];
    } else if (first.subjectType === 'TEACHER') {
      currentRole.value = 'TEACHER';
      const [d, s] = await Promise.all([
        schoolApi.getTeacherDashboard(first.schoolId).catch(() => null),
        schoolApi.getTeacherSchedule(today, nextWeek, first.schoolId).catch(() => []),
      ]);
      teacherDashboard.value = d;
      teacherSchedule.value = s;
    }
  } catch {
    schoolIdentities.value = [];
    currentRole.value = null;
  } finally {
    schoolLoading.value = false;
  }
}

// ---- 项目与任务协同 (Projects & Tasks) ----
const projects = ref<OaProjectDto[]>([]);
const projectsLoading = ref(false);
const projectKeyword = ref('');
const projectStatus = ref('');
const currentProject = ref<OaProjectDto | null>(null);
const projectTasksDrawerVisible = ref(false);
const projectDrawerTab = ref<'tasks' | 'members'>('tasks');
const memberSaving = ref(false);
const projectTasks = ref<OaTaskDto[]>([]);
const tasksLoading = ref(false);

const isProjectOwner = computed(() => {
  return Boolean(currentProject.value && auth.userId && currentProject.value.ownerUserId === auth.userId);
});

const taskMap = computed(() => new Map(projectTasks.value.map((t) => [t.id, t])));
const rootTasks = computed(() => projectTasks.value.filter((t) => !t.parentId));

const createProjectModalVisible = ref(false);
const projectSaving = ref(false);
const createProjectForm = reactive({
  code: '',
  name: '',
  startDate: '',
  endDate: '',
});

const createTaskModalVisible = ref(false);
const taskSaving = ref(false);
const createTaskForm = reactive({
  parentId: '' as string | undefined,
  title: '',
  description: '',
  assigneeUserId: '' as string | undefined,
  dueAt: '',
});

async function loadProjectsData() {
  projectsLoading.value = true;
  try {
    const res = await collabApi.getProjects({
      keyword: projectKeyword.value.trim() || undefined,
      status: projectStatus.value || undefined,
      pageIndex: 1,
      pageSize: 50,
    });
    projects.value = res.items || [];
  } catch {
    projects.value = [];
  } finally {
    projectsLoading.value = false;
  }
}

async function openProjectTasks(proj: OaProjectDto) {
  currentProject.value = proj;
  projectDrawerTab.value = 'tasks';
  projectTasksDrawerVisible.value = true;
  await loadTasksData(proj.id);
}

async function loadTasksData(projectId: string) {
  tasksLoading.value = true;
  try {
    const res = await collabApi.getTasks(projectId, { pageIndex: 1, pageSize: 100 });
    projectTasks.value = res.items || [];
  } catch {
    projectTasks.value = [];
  } finally {
    tasksLoading.value = false;
  }
}

async function handleAddProjectMember() {
  if (!currentProject.value) return;
  try {
    const { value } = await ElMessageBox.prompt('成员用户 ID（Guid）', '添加项目成员', {
      inputPattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      inputErrorMessage: '请输入正确的用户 ID (Guid)',
    });
    const newUserId = value.trim();
    if (currentProject.value.members.some((m) => m.userId.toLowerCase() === newUserId.toLowerCase())) {
      ElMessage.warning('该用户已是项目成员');
      return;
    }
    memberSaving.value = true;
    const currentMemberIds = currentProject.value.members.map((m) => m.userId);
    await collabApi.updateProjectMembers(currentProject.value.id, {
      expectedRevision: currentProject.value.revision,
      memberUserIds: [...currentMemberIds, newUserId],
    });
    ElMessage.success('成员添加成功');
    const updated = await collabApi.getProject(currentProject.value.id);
    currentProject.value = updated;
    const idx = projects.value.findIndex((p) => p.id === updated.id);
    if (idx !== -1) projects.value[idx] = updated;
  } catch {
    // cancelled or error
  } finally {
    memberSaving.value = false;
  }
}

async function handleRemoveProjectMember(memberUserId: string) {
  if (!currentProject.value) return;
  try {
    await ElMessageBox.confirm('确定将该成员从项目中移除吗？', '移除成员', {
      type: 'warning',
      confirmButtonText: '确定移除',
      cancelButtonText: '取消',
    });
    memberSaving.value = true;
    const remaining = currentProject.value.members
      .filter((m) => m.userId !== memberUserId)
      .map((m) => m.userId);
    await collabApi.updateProjectMembers(currentProject.value.id, {
      expectedRevision: currentProject.value.revision,
      memberUserIds: remaining,
    });
    ElMessage.success('成员已移除');
    const updated = await collabApi.getProject(currentProject.value.id);
    currentProject.value = updated;
    const idx = projects.value.findIndex((p) => p.id === updated.id);
    if (idx !== -1) projects.value[idx] = updated;
  } catch {
    // cancelled
  } finally {
    memberSaving.value = false;
  }
}

function openCreateProject() {
  createProjectForm.code = `PRJ-${Date.now().toString().slice(-4)}`;
  createProjectForm.name = '';
  createProjectForm.startDate = '';
  createProjectForm.endDate = '';
  createProjectModalVisible.value = true;
}

async function handleSaveProject() {
  if (!createProjectForm.name.trim() || !createProjectForm.code.trim()) {
    ElMessage.warning('请填写项目代号与名称');
    return;
  }
  projectSaving.value = true;
  try {
    await collabApi.createProject({
      code: createProjectForm.code.trim(),
      name: createProjectForm.name.trim(),
      startDate: createProjectForm.startDate || undefined,
      endDate: createProjectForm.endDate || undefined,
    });
    ElMessage.success('项目创建成功');
    createProjectModalVisible.value = false;
    await loadProjectsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '创建项目失败');
  } finally {
    projectSaving.value = false;
  }
}

function openCreateTask(parentId?: string) {
  createTaskForm.parentId = parentId || '';
  createTaskForm.title = '';
  createTaskForm.description = '';
  createTaskForm.assigneeUserId = '';
  createTaskForm.dueAt = '';
  createTaskModalVisible.value = true;
}

async function handleSaveTask() {
  if (!currentProject.value || !createTaskForm.title.trim()) {
    ElMessage.warning('请输入任务标题');
    return;
  }
  taskSaving.value = true;
  try {
    await collabApi.createTask(currentProject.value.id, {
      parentId: createTaskForm.parentId || undefined,
      title: createTaskForm.title.trim(),
      description: createTaskForm.description.trim() || undefined,
      assigneeUserId: createTaskForm.assigneeUserId || undefined,
      dueAt: createTaskForm.dueAt ? new Date(createTaskForm.dueAt).toISOString() : undefined,
    });
    ElMessage.success('任务创建成功');
    createTaskModalVisible.value = false;
    await loadTasksData(currentProject.value.id);
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '创建任务失败');
  } finally {
    taskSaving.value = false;
  }
}

async function handleCompleteTask(task: OaTaskDto) {
  try {
    await ElMessageBox.confirm('确定将该任务标记为已完成吗？', '完成任务', { type: 'success' });
    await collabApi.completeTask(task.projectId, task.id, {
      commandId: crypto.randomUUID(),
      expectedRevision: task.revision,
    });
    ElMessage.success('任务已标记完成');
    if (currentProject.value) {
      await loadTasksData(currentProject.value.id);
    }
  } catch {
    // 取消
  }
}

// ---- 公文传阅与签收 (Circulation) ----
const circulations = ref<OaCirculationDto[]>([]);
const circulationsLoading = ref(false);
const circStatus = ref<'ALL' | 'PENDING' | 'ACKNOWLEDGED'>('ALL');
const currentCirculation = ref<OaCirculationDto | null>(null);
const circDrawerVisible = ref(false);
const ackComment = ref('');
const ackLoading = ref(false);

async function loadCirculationsData() {
  circulationsLoading.value = true;
  try {
    const res = await circApi.getCirculations({
      status: circStatus.value === 'ALL' ? undefined : circStatus.value,
      pageIndex: 1,
      pageSize: 50,
    });
    circulations.value = res.items || [];
  } catch {
    circulations.value = [];
  } finally {
    circulationsLoading.value = false;
  }
}

async function openCirculationDetail(c: OaCirculationDto) {
  currentCirculation.value = c;
  ackComment.value = '';
  circDrawerVisible.value = true;
  try {
    const detail = await circApi.getCirculation(c.id);
    currentCirculation.value = detail;
  } catch {
    // 降级使用当前列表对象
  }
}

async function handleAcknowledge() {
  if (!currentCirculation.value) return;
  ackLoading.value = true;
  try {
    await circApi.acknowledgeCirculation(currentCirculation.value.id, {
      revisionId: currentCirculation.value.revisionId,
      commandId: crypto.randomUUID(),
      comment: ackComment.value.trim() || undefined,
    });
    ElMessage.success('公文签收成功');
    circDrawerVisible.value = false;
    await loadCirculationsData();
  } catch (err: unknown) {
    ElMessage.error((err as Error)?.message || '签收失败');
  } finally {
    ackLoading.value = false;
  }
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
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'knowledge' }"
          @click="handleTabChange('knowledge')"
        >
          <el-icon><Reading /></el-icon>
          <span>知识文档</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'campus' }"
          @click="handleTabChange('campus')"
        >
          <el-icon><School /></el-icon>
          <span>智慧校园</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'projects' }"
          @click="handleTabChange('projects')"
        >
          <el-icon><FolderOpened /></el-icon>
          <span>项目任务</span>
        </button>
        <button
          type="button"
          class="tab-btn"
          :class="{ active: activeTab === 'circulations' }"
          @click="handleTabChange('circulations')"
        >
          <el-icon><Document /></el-icon>
          <span>公文传阅</span>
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
              :class="{ active: requestType === 'overtime' }"
              @click="requestType = 'overtime'; loadRequestsData()"
            >
              加班申请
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
            <button
              type="button"
              class="sub-tab"
              :class="{ active: requestType === 'asset' }"
              @click="requestType = 'asset'; loadRequestsData()"
            >
              资产借用
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: requestType === 'vehicle' }"
              @click="requestType = 'vehicle'; loadRequestsData()"
            >
              用车申请
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: requestType === 'certificate' }"
              @click="requestType = 'certificate'; loadRequestsData()"
            >
              证照借用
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
              v-else-if="requestType === 'overtime'"
              type="button"
              class="wb-btn primary"
              @click="openAddOvertime"
            >
              <el-icon><Plus /></el-icon>
              <span>发起加班</span>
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
              v-else-if="requestType === 'expense'"
              type="button"
              class="wb-btn primary"
              @click="openAddExpense"
            >
              <el-icon><Plus /></el-icon>
              <span>发起报销</span>
            </button>
            <button
              v-else-if="requestType === 'asset'"
              type="button"
              class="wb-btn primary"
              @click="openAddAssetLoan"
            >
              <el-icon><Plus /></el-icon>
              <span>申请借用</span>
            </button>
            <button
              v-else-if="requestType === 'vehicle'"
              type="button"
              class="wb-btn primary"
              @click="openAddVehicle"
            >
              <el-icon><Plus /></el-icon>
              <span>发起用车</span>
            </button>
            <button
              v-else-if="requestType === 'certificate'"
              type="button"
              class="wb-btn primary"
              @click="openAddCertificate"
            >
              <el-icon><Plus /></el-icon>
              <span>借用证照</span>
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

        <!-- 加班列表 -->
        <template v-else-if="requestType === 'overtime'">
          <StateEmpty v-if="!overtimes.length" description="暂无加班申请记录" />
          <div v-else class="requests-list">
            <article v-for="item in overtimes" :key="item.id" class="request-card-item">
              <div class="req-head">
                <div class="req-head-title">
                  <span class="req-no">单号：{{ item.requestNo }}</span>
                  <el-tag
                    size="small"
                    :type="(SETTLEMENT_TYPE_MAP[item.settlementType]?.type as any) || 'primary'"
                  >
                    {{ SETTLEMENT_TYPE_MAP[item.settlementType]?.label || item.settlementType }}
                  </el-tag>
                </div>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">加班时长：</span>
                  <strong class="req-v">{{ (item.durationMinutes / 60).toFixed(1) }} 小时（{{ item.durationMinutes }} 分钟）</strong>
                </div>
                <div class="req-row">
                  <span class="req-k">时间区间：</span>
                  <span class="req-v">{{ formatTime(item.startAt) }} 至 {{ formatTime(item.endAt) }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">加班事由：</span>
                  <span class="req-v">{{ item.reason }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitOvertime(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelOvertime(item)"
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
        <template v-else-if="requestType === 'expense'">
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

        <!-- 资产借用列表 -->
        <template v-else-if="requestType === 'asset'">
          <StateEmpty v-if="!assetLoans.length" description="暂无资产借用申请记录" />
          <div v-else class="requests-list">
            <article v-for="item in assetLoans" :key="item.id" class="request-card-item">
              <div class="req-head">
                <div class="req-head-title">
                  <span class="req-no">单号：{{ item.requestNo }}</span>
                  <el-tag
                    v-if="item.executionStatus"
                    size="small"
                    :type="(ASSET_LOAN_STATUS_MAP[item.executionStatus]?.type as any) || 'info'"
                  >
                    {{ ASSET_LOAN_STATUS_MAP[item.executionStatus]?.label || item.executionStatus }}
                  </el-tag>
                </div>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">借用资产：</span>
                  <strong class="req-v">【{{ item.assetNo }}】{{ item.assetName }}</strong>
                  <span v-if="item.specification" class="req-sub-spec">（{{ item.specification }}）</span>
                </div>
                <div class="req-row">
                  <span class="req-k">预计归还日期：</span>
                  <span class="req-v">{{ item.expectedReturnAt ? item.expectedReturnAt.slice(0, 10) : '-' }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">借用用途：</span>
                  <span class="req-v">{{ item.purpose }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitAssetLoan(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelAssetLoan(item)"
                >
                  撤回申请
                </button>
              </div>
            </article>
          </div>
        </template>

        <!-- 用车列表 -->
        <template v-else-if="requestType === 'vehicle'">
          <StateEmpty v-if="!vehicles.length" description="暂无用车申请记录" />
          <div v-else class="requests-list">
            <article v-for="item in vehicles" :key="item.id" class="request-card-item">
              <div class="req-head">
                <div class="req-head-title">
                  <span class="req-no">单号：{{ item.requestNo }}</span>
                  <el-tag
                    v-if="item.vehiclePlateNo"
                    size="small"
                    type="success"
                  >
                    {{ item.vehiclePlateNo }} · {{ item.vehicleName }}
                  </el-tag>
                  <el-tag v-else size="small" type="info">待调度派车</el-tag>
                </div>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">目的地与人数：</span>
                  <strong class="req-v">{{ item.destination }} · {{ item.passengerCount }} 人乘车</strong>
                </div>
                <div class="req-row">
                  <span class="req-k">用车时间：</span>
                  <span class="req-v">{{ formatTime(item.startAt) }} 至 {{ formatTime(item.endAt) }}</span>
                </div>
                <div class="req-row">
                  <span class="req-k">用车事由：</span>
                  <span class="req-v">{{ item.purpose }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitVehicle(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelVehicle(item)"
                >
                  撤回申请
                </button>
              </div>
            </article>
          </div>
        </template>

        <!-- 证照借用列表 -->
        <template v-else-if="requestType === 'certificate'">
          <StateEmpty v-if="!certificates.length" description="暂无证照借用申请记录" />
          <div v-else class="requests-list">
            <article v-for="item in certificates" :key="item.id" class="request-card-item">
              <div class="req-head">
                <div class="req-head-title">
                  <span class="req-no">单号：{{ item.requestNo }}</span>
                  <el-tag
                    v-if="item.executionStatus"
                    size="small"
                    :type="(CERT_LOAN_STATUS_MAP[item.executionStatus]?.type as any) || 'info'"
                  >
                    {{ CERT_LOAN_STATUS_MAP[item.executionStatus]?.label || item.executionStatus }}
                  </el-tag>
                </div>
                <el-tag size="small" :type="(REQUEST_STATUS_MAP[item.status]?.type as any) || 'info'">
                  {{ REQUEST_STATUS_MAP[item.status]?.label }}
                </el-tag>
              </div>
              <div class="req-body">
                <div class="req-row">
                  <span class="req-k">借用证照：</span>
                  <strong class="req-v">【{{ item.certificateCode }}】{{ item.certificateName }}</strong>
                </div>
                <div class="req-row">
                  <span class="req-k">预计归还日期：</span>
                  <span class="req-v">{{ item.expectedReturnAt ? item.expectedReturnAt.slice(0, 10) : '-' }}</span>
                </div>
                <div v-if="item.expiresOn" class="req-row">
                  <span class="req-k">证照有效截止期：</span>
                  <span class="req-v">{{ item.expiresOn.slice(0, 10) }}</span>
                </div>
              </div>
              <div v-if="item.status === 0 || item.status === 1" class="req-foot">
                <button
                  v-if="item.status === 0"
                  type="button"
                  class="btn-req-action primary"
                  @click="handleSubmitCertificate(item)"
                >
                  立即送审
                </button>
                <button
                  v-if="item.status === 1"
                  type="button"
                  class="btn-req-action danger"
                  @click="handleCancelCertificate(item)"
                >
                  撤回申请
                </button>
              </div>
            </article>
          </div>
        </template>
      </section>

      <!-- Tab 5: 知识文档 -->
      <section v-else-if="activeTab === 'knowledge'" class="tab-content">
        <div class="knowledge-toolbar">
          <div class="search-wrap">
            <el-input
              v-model="docKeyword"
              placeholder="搜索文档标题..."
              clearable
              @keyup.enter="loadKnowledgeData"
              @clear="loadKnowledgeData"
            />
            <el-button type="primary" @click="loadKnowledgeData">搜索</el-button>
          </div>
          <el-button type="primary" @click="openCreateDoc">
            <el-icon><Plus /></el-icon>
            <span>新建知识文档</span>
          </el-button>
        </div>

        <StateLoading v-if="docsLoading" :rows="6" />
        <StateEmpty v-else-if="!docs.length" description="暂无知识文档，点击上方按钮创建" />

        <div v-else class="knowledge-grid">
          <div
            v-for="item in docs"
            :key="item.id"
            class="knowledge-card"
            @click="openDocDetail(item)"
          >
            <div class="doc-card-head">
              <span class="doc-icon">📑</span>
              <h3 class="doc-title" :title="item.title">{{ item.title }}</h3>
            </div>
            <div class="doc-preview">
              {{ item.currentVersion?.content ? item.currentVersion.content.slice(0, 90) + '...' : '暂无正文内容，点击追加版本' }}
            </div>
            <div class="doc-card-foot">
              <span class="version-badge">修订版本 v{{ item.revision }}</span>
              <span class="doc-time">{{ item.updatedAt ? item.updatedAt.slice(0, 10) : item.createdAt.slice(0, 10) }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Tab 6: 智慧校园 -->
      <section v-else-if="activeTab === 'campus'" class="tab-content">
        <StateLoading v-if="schoolLoading" :rows="6" />
        <StateEmpty
          v-else-if="!schoolIdentities.length"
          description="当前账号未绑定校园学籍或教务身份"
        >
          <template #extra>
            <p class="school-empty-tip">绑定学生学号或教师教工号后，可在此查看课表、日程、考勤与成绩。</p>
          </template>
        </StateEmpty>

        <!-- 学生视角 -->
        <template v-else-if="currentRole === 'STUDENT'">
          <div v-if="studentDashboard" class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-icon-wrap pending">📚</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ studentDashboard.todayClassCount }}</div>
                <div class="kpi-label">今日课节</div>
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-icon-wrap initiated">📝</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ studentDashboard.pendingLeaveCount }}</div>
                <div class="kpi-label">待批假单</div>
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-icon-wrap danger">⚠️</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ studentDashboard.absenceCount }}</div>
                <div class="kpi-label">缺勤记录</div>
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-icon-wrap normal">🏠</div>
              <div class="kpi-info">
                <div class="kpi-val text-sm">{{ studentDashboard.dormitory || '未分配' }}</div>
                <div class="kpi-label">当前宿舍</div>
              </div>
            </div>
          </div>

          <div class="sub-card-box">
            <div class="box-head">
              <div class="filter-tabs">
                <button
                  type="button"
                  class="sub-tab"
                  :class="{ active: studentSubTab === 'schedule' }"
                  @click="studentSubTab = 'schedule'"
                >
                  本周课务与日程
                </button>
                <button
                  type="button"
                  class="sub-tab"
                  :class="{ active: studentSubTab === 'awards' }"
                  @click="studentSubTab = 'awards'"
                >
                  学生奖惩记录
                </button>
                <button
                  type="button"
                  class="sub-tab"
                  :class="{ active: studentSubTab === 'changes' }"
                  @click="studentSubTab = 'changes'"
                >
                  学籍异动记录
                </button>
              </div>
            </div>

            <!-- 子视角 1: 课务日程 -->
            <template v-if="studentSubTab === 'schedule'">
              <StateEmpty v-if="!studentSchedule.length" description="近期暂无课程安排" />
              <div v-else class="schedule-table">
                <div class="schedule-head">
                  <span>日期</span>
                  <span>节次</span>
                  <span>课程名称</span>
                  <span>授课教师</span>
                  <span>上课教室</span>
                </div>
                <div v-for="s in studentSchedule" :key="s.sessionId" class="schedule-row">
                  <span>{{ s.sessionDate }}</span>
                  <span>第 {{ s.startSection }}-{{ s.endSection }} 节</span>
                  <span class="course-name">{{ s.courseName }}</span>
                  <span>{{ s.teacherName }}</span>
                  <span>{{ s.classroomName }}</span>
                </div>
              </div>
            </template>

            <!-- 子视角 2: 奖惩记录 -->
            <template v-else-if="studentSubTab === 'awards'">
              <StateEmpty v-if="!studentAwards.length" description="暂无奖惩处分记录" />
              <div v-else class="awards-list">
                <div v-for="aw in studentAwards" :key="aw.id" class="award-item-card">
                  <div class="award-head">
                    <span class="award-title">{{ aw.title }}</span>
                    <el-tag size="small" :type="aw.recordType === 'AWARD' ? 'success' : 'danger'">
                      {{ aw.recordType === 'AWARD' ? '表彰奖励' : '纪律处分' }}
                    </el-tag>
                  </div>
                  <div class="award-reason">事由说明：{{ aw.reason }}</div>
                  <div class="award-foot">
                    <span>生效日期：{{ aw.effectiveDate }}</span>
                    <span>文号：{{ aw.code }}</span>
                    <span v-if="aw.revokedAt" class="revoked-tip">已于 {{ aw.revokedAt.slice(0, 10) }} 撤销</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 子视角 3: 学籍异动 -->
            <template v-else-if="studentSubTab === 'changes'">
              <StateEmpty v-if="!studentChanges.length" description="暂无学籍异动记录" />
              <div v-else class="changes-list">
                <div v-for="ch in studentChanges" :key="ch.id" class="change-item-card">
                  <div class="change-head">
                    <span class="change-title">类型：{{ ch.changeType }}</span>
                    <el-tag size="small" :type="ch.status === 'APPROVED' ? 'success' : 'info'">
                      {{ ch.status }}
                    </el-tag>
                  </div>
                  <div class="change-reason">申请原因：{{ ch.reason }}</div>
                  <div class="change-foot">
                    <span>状态变更：{{ ch.oldStatus }} → {{ ch.newStatus }}</span>
                    <span>申请时间：{{ ch.createdAt.slice(0, 10) }}</span>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </template>

        <!-- 教师视角 -->
        <template v-else-if="currentRole === 'TEACHER'">
          <div v-if="teacherDashboard" class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-icon-wrap pending">👥</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ teacherDashboard.activeTeachingClassCount }}</div>
                <div class="kpi-label">任教教学班</div>
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-icon-wrap initiated">📖</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ teacherDashboard.todayClassCount }}</div>
                <div class="kpi-label">今日授课</div>
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-icon-wrap danger">📋</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ teacherDashboard.pendingLeaveCount }}</div>
                <div class="kpi-label">待审学生请假</div>
              </div>
            </div>
            <div class="kpi-card">
              <div class="kpi-icon-wrap normal">🎯</div>
              <div class="kpi-info">
                <div class="kpi-val">{{ teacherDashboard.upcomingExamCount }}</div>
                <div class="kpi-label">近期考试安排</div>
              </div>
            </div>
          </div>

          <div class="sub-card-box">
            <h3 class="box-title">教师授课日程</h3>
            <StateEmpty v-if="!teacherSchedule.length" description="近期暂无授课安排" />
            <div v-else class="schedule-table">
              <div class="schedule-head">
                <span>日期</span>
                <span>节次</span>
                <span>授课班级</span>
                <span>课程名称</span>
                <span>教室</span>
              </div>
              <div v-for="s in teacherSchedule" :key="s.sessionId" class="schedule-row">
                <span>{{ s.sessionDate }}</span>
                <span>第 {{ s.startSection }}-{{ s.endSection }} 节</span>
                <span class="course-name">{{ s.teachingClassName }}</span>
                <span>{{ s.courseName }}</span>
                <span>{{ s.classroomName }}</span>
              </div>
            </div>
          </div>
        </template>
      </section>

      <!-- Tab 7: 项目任务协同 -->
      <section v-else-if="activeTab === 'projects'" class="tab-content">
        <div class="collab-toolbar">
          <div class="search-wrap">
            <el-input
              v-model="projectKeyword"
              placeholder="搜索项目代号或名称"
              clearable
              style="width: 240px"
              @keyup.enter="loadProjectsData"
              @clear="loadProjectsData"
            />
            <el-select v-model="projectStatus" placeholder="状态筛选" clearable style="width: 130px" @change="loadProjectsData">
              <el-option label="全部状态" value="" />
              <el-option label="进行中" value="IN_PROGRESS" />
              <el-option label="已归档" value="ARCHIVED" />
            </el-select>
            <el-button type="primary" @click="loadProjectsData">查询</el-button>
          </div>
          <el-button type="primary" @click="openCreateProject">
            <el-icon><Plus /></el-icon>
            <span>新建协同项目</span>
          </el-button>
        </div>

        <StateLoading v-if="projectsLoading" :rows="6" />
        <StateEmpty v-else-if="!projects.length" description="暂无参与的协同项目，点击上方创建" />

        <div v-else class="project-grid">
          <div
            v-for="item in projects"
            :key="item.id"
            class="project-card"
          >
            <div class="project-card-head">
              <span class="project-code">{{ item.code }}</span>
              <el-tag size="small" :type="item.status === 'ARCHIVED' ? 'info' : 'success'">
                {{ item.status === 'ARCHIVED' ? '已归档' : '进行中' }}
              </el-tag>
            </div>
            <h3 class="project-title" :title="item.name">{{ item.name }}</h3>
            <div class="project-meta">
              <span>周期：{{ item.startDate ? item.startDate.slice(0, 10) : '未设' }} ~ {{ item.endDate ? item.endDate.slice(0, 10) : '长期' }}</span>
              <span>成员数：{{ item.members?.length || 1 }} 人</span>
            </div>
            <div class="project-card-foot">
              <span class="revision-chip">v{{ item.revision }}</span>
              <el-button size="small" type="primary" plain @click="openProjectTasks(item)">
                查看任务清单
              </el-button>
            </div>
          </div>
        </div>
      </section>

      <!-- Tab 8: 公文传阅与签收 -->
      <section v-else-if="activeTab === 'circulations'" class="tab-content">
        <div class="circ-toolbar">
          <div class="filter-tabs">
            <button
              type="button"
              class="sub-tab"
              :class="{ active: circStatus === 'ALL' }"
              @click="circStatus = 'ALL'; loadCirculationsData()"
            >
              全部公文
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: circStatus === 'PENDING' }"
              @click="circStatus = 'PENDING'; loadCirculationsData()"
            >
              待我签收
            </button>
            <button
              type="button"
              class="sub-tab"
              :class="{ active: circStatus === 'ACKNOWLEDGED' }"
              @click="circStatus = 'ACKNOWLEDGED'; loadCirculationsData()"
            >
              已签收
            </button>
          </div>
        </div>

        <StateLoading v-if="circulationsLoading" :rows="6" />
        <StateEmpty v-else-if="!circulations.length" description="暂无传阅公文记录" />

        <div v-else class="circ-list">
          <div
            v-for="item in circulations"
            :key="item.id"
            class="circ-card"
            @click="openCirculationDetail(item)"
          >
            <div class="circ-card-head">
              <div class="circ-title-box">
                <el-tag size="small" :type="item.direction === 'SEND' ? 'warning' : 'primary'">
                  {{ item.direction === 'SEND' ? '发文' : '收文' }}
                </el-tag>
                <h3 class="circ-title">{{ item.title }}</h3>
              </div>
              <el-tag
                size="small"
                :type="item.status === 'ACKNOWLEDGED' ? 'success' : 'danger'"
              >
                {{ item.status === 'ACKNOWLEDGED' ? '已签收' : '待签收' }}
              </el-tag>
            </div>
            <div class="circ-card-meta">
              <span v-if="item.documentNo">字号：{{ item.documentNo }}</span>
              <span>版本：v{{ item.versionNo }}</span>
              <span>接收时间：{{ item.receivedAt ? item.receivedAt.slice(0, 16).replace('T', ' ') : item.createdAt.slice(0, 16).replace('T', ' ') }}</span>
              <span v-if="item.dueAt" class="circ-due">截止：{{ item.dueAt.slice(0, 10) }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 文档详情与版本记录抽屉 -->
      <el-drawer
        v-model="docDrawerVisible"
        :title="currentDoc?.title || '知识文档详情'"
        size="640px"
        append-to-body
      >
        <div v-if="currentDoc" class="doc-drawer-content">
          <div class="doc-drawer-header">
            <div class="doc-meta-tags">
              <el-tag size="small">修订版本 v{{ currentDoc.revision }}</el-tag>
              <el-tag size="small" type="info">{{ currentDoc.visibility }}</el-tag>
              <span class="doc-time">更新时间：{{ currentDoc.updatedAt ? currentDoc.updatedAt.slice(0, 10) : currentDoc.createdAt.slice(0, 10) }}</span>
            </div>
            <el-button type="primary" size="small" @click="openCreateVersion">
              追加新版本
            </el-button>
          </div>

          <el-divider />

          <!-- 正文内容 -->
          <div class="doc-body-box">
            <h4 class="section-title">当前版本正文</h4>
            <div v-if="currentDoc.currentVersion?.content" class="doc-markdown-content">
              {{ currentDoc.currentVersion.content }}
            </div>
            <StateEmpty v-else description="该文档暂无版本内容，点击上方追加版本开始撰写" />
          </div>

          <el-divider />

          <!-- 历史版本记录 -->
          <div class="doc-versions-box">
            <h4 class="section-title">版本历史记录</h4>
            <StateLoading v-if="versionsLoading" :rows="3" />
            <div v-else class="version-timeline">
              <div v-for="v in docVersions" :key="v.id" class="version-item">
                <div class="v-head">
                  <span class="v-tag">v{{ v.versionNo }}</span>
                  <span class="v-note">{{ v.versionNote || '无变更说明' }}</span>
                  <span class="v-time">{{ v.createdAt.slice(0, 16).replace('T', ' ') }}</span>
                </div>
                <div class="v-checksum">SHA-256: {{ v.checksum.slice(0, 16) }}...</div>
              </div>
            </div>
          </div>
        </div>
      </el-drawer>

      <!-- 新建知识文档弹窗 -->
      <el-dialog
        v-model="createDocModalVisible"
        title="新建知识文档"
        width="480px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">文档标题</label>
            <el-input v-model="createDocForm.title" placeholder="输入知识文档名称" maxlength="150" />
          </div>
          <div class="form-group">
            <label class="form-label">可见范围</label>
            <el-select v-model="createDocForm.visibility" class="w-full">
              <el-option label="团队内部可见 (TEAM)" value="TEAM" />
            </el-select>
          </div>
        </div>
        <template #footer>
          <el-button @click="createDocModalVisible = false">取消</el-button>
          <el-button type="primary" :loading="docSaving" @click="handleSaveDoc">创建文档</el-button>
        </template>
      </el-dialog>

      <!-- 追加版本弹窗 -->
      <el-dialog
        v-model="createVersionModalVisible"
        title="追加知识文档版本"
        width="640px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">文档内容</label>
            <el-input
              v-model="createVersionForm.content"
              type="textarea"
              :rows="8"
              placeholder="请输入新的文档正文内容..."
            />
          </div>
          <div class="form-group">
            <label class="form-label">版本说明 (可选)</label>
            <el-input
              v-model="createVersionForm.versionNote"
              placeholder="简要说明本次版本更新的内容或原因"
              maxlength="200"
            />
          </div>
        </div>
        <template #footer>
          <el-button @click="createVersionModalVisible = false">取消</el-button>
          <el-button type="primary" :loading="versionSaving" @click="handleSaveVersion">发布新版本</el-button>
        </template>
      </el-dialog>

      <!-- 项目协同抽屉：任务清单与项目成员双面板 -->
      <el-drawer
        v-model="projectTasksDrawerVisible"
        :title="currentProject ? `【${currentProject.code}】${currentProject.name}` : '项目协同管理'"
        size="680px"
        append-to-body
      >
        <div v-if="currentProject" class="drawer-inner-box">
          <!-- 标签切换 -->
          <div class="drawer-subtabs-row">
            <div class="d-tab-group">
              <button
                type="button"
                class="d-tab-chip"
                :class="{ active: projectDrawerTab === 'tasks' }"
                @click="projectDrawerTab = 'tasks'"
              >
                任务清单 ({{ projectTasks.length }})
              </button>
              <button
                type="button"
                class="d-tab-chip"
                :class="{ active: projectDrawerTab === 'members' }"
                @click="projectDrawerTab = 'members'"
              >
                项目成员 ({{ currentProject.members?.length || 0 }})
              </button>
            </div>
            <span class="drawer-sub-tip">修订版本 v{{ currentProject.revision }}</span>
          </div>

          <!-- 任务视图 -->
          <div v-if="projectDrawerTab === 'tasks'" class="drawer-panel-body">
            <div class="drawer-action-bar">
              <span class="pane-summary">协同执行项与父子任务推进</span>
              <el-button type="primary" size="small" @click="openCreateTask()">
                <el-icon><Plus /></el-icon>
                <span>新增主任务</span>
              </el-button>
            </div>

            <StateLoading v-if="tasksLoading" :rows="4" />
            <StateEmpty v-else-if="!projectTasks.length" description="该项目暂无任务，点击上方新增任务" />

            <div v-else class="task-items-list">
              <div
                v-for="task in projectTasks"
                :key="task.id"
                class="task-item-card"
                :class="{ completed: task.status === 'COMPLETED', isSubtask: !!task.parentId }"
              >
                <div class="task-head">
                  <div class="task-title-wrap">
                    <span v-if="task.parentId" class="subtask-indent-icon">↳</span>
                    <span class="task-title">{{ task.title }}</span>
                    <el-tag v-if="task.parentId" size="small" type="info" class="subtask-tag">
                      属于：{{ taskMap.get(task.parentId)?.title || '父级任务' }}
                    </el-tag>
                  </div>
                  <el-tag size="small" :type="task.status === 'COMPLETED' ? 'success' : 'warning'">
                    {{ task.status === 'COMPLETED' ? '已完成' : '进行中' }}
                  </el-tag>
                </div>
                <div v-if="task.description" class="task-desc">{{ task.description }}</div>
                <div class="task-foot">
                  <div class="task-foot-meta">
                    <span v-if="task.dueAt" class="task-due">截止：{{ task.dueAt.slice(0, 16).replace('T', ' ') }}</span>
                    <span v-else class="task-due">无截止时间</span>
                    <span v-if="task.assigneeUserId" class="task-assignee">负责人 ID：{{ task.assigneeUserId.slice(0, 8) }}...</span>
                  </div>
                  <div class="task-foot-actions">
                    <el-button
                      v-if="!task.parentId && task.status !== 'COMPLETED'"
                      size="small"
                      link
                      type="primary"
                      @click="openCreateTask(task.id)"
                    >
                      + 子任务
                    </el-button>
                    <el-button
                      v-if="task.status !== 'COMPLETED'"
                      type="success"
                      size="small"
                      plain
                      @click="handleCompleteTask(task)"
                    >
                      标记完成
                    </el-button>
                    <span v-else-if="task.completedAt" class="task-completed-time">
                      完成于 {{ task.completedAt.slice(0, 16).replace('T', ' ') }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 成员维护视图 -->
          <div v-else class="drawer-panel-body">
            <div class="drawer-action-bar">
              <span class="pane-summary">成员权责与协同列表</span>
              <el-button
                v-if="isProjectOwner"
                type="primary"
                size="small"
                :loading="memberSaving"
                @click="handleAddProjectMember"
              >
                <el-icon><Plus /></el-icon>
                <span>添加成员</span>
              </el-button>
            </div>

            <div class="members-table-wrap">
              <div
                v-for="member in currentProject.members"
                :key="member.userId"
                class="project-member-row"
              >
                <div class="pm-info">
                  <span class="pm-avatar">{{ (member.role || 'M').slice(0, 1).toUpperCase() }}</span>
                  <div class="pm-text">
                    <span class="pm-uid">{{ member.userId }}</span>
                    <span class="pm-role-tag" :class="{ owner: member.userId === currentProject.ownerUserId }">
                      {{ member.userId === currentProject.ownerUserId ? '项目负责人 (Owner)' : (member.role || '项目成员') }}
                    </span>
                  </div>
                </div>
                <div class="pm-actions">
                  <el-button
                    v-if="isProjectOwner && member.userId !== currentProject.ownerUserId"
                    size="small"
                    type="danger"
                    plain
                    :loading="memberSaving"
                    @click="handleRemoveProjectMember(member.userId)"
                  >
                    移除
                  </el-button>
                  <span v-else-if="member.userId === currentProject.ownerUserId" class="owner-pill">主导人</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </el-drawer>

      <!-- 新建项目弹窗 -->
      <el-dialog
        v-model="createProjectModalVisible"
        title="新建协同项目"
        width="480px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">项目代号</label>
            <el-input v-model="createProjectForm.code" placeholder="例如：PRJ-CORE" maxlength="50" />
          </div>
          <div class="form-group">
            <label class="form-label required">项目名称</label>
            <el-input v-model="createProjectForm.name" placeholder="输入项目名称" maxlength="200" />
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label">计划开始时间</label>
              <el-input v-model="createProjectForm.startDate" type="date" />
            </div>
            <div class="form-group">
              <label class="form-label">计划结束时间</label>
              <el-input v-model="createProjectForm.endDate" type="date" />
            </div>
          </div>
        </div>
        <template #footer>
          <el-button @click="createProjectModalVisible = false">取消</el-button>
          <el-button type="primary" :loading="projectSaving" @click="handleSaveProject">创建项目</el-button>
        </template>
      </el-dialog>

      <!-- 新建任务弹窗 -->
      <el-dialog
        v-model="createTaskModalVisible"
        :title="createTaskForm.parentId ? '新增协同子任务' : '新增协同任务'"
        width="500px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div v-if="createTaskForm.parentId" class="parent-hint-banner">
            <span>正在为父任务「{{ taskMap.get(createTaskForm.parentId)?.title || '父任务' }}」创建子任务</span>
          </div>
          <div class="form-group">
            <label class="form-label required">任务标题</label>
            <el-input v-model="createTaskForm.title" placeholder="输入任务名称" maxlength="200" />
          </div>
          <div class="form-group">
            <label class="form-label">所属父任务 (可选)</label>
            <el-select v-model="createTaskForm.parentId" placeholder="选择父任务或留空作为主任务" class="w-full" clearable>
              <el-option label="（无父任务 · 作为主任务）" value="" />
              <el-option
                v-for="t in rootTasks"
                :key="t.id"
                :label="t.title"
                :value="t.id"
              />
            </el-select>
          </div>
          <div class="form-group">
            <label class="form-label">指派负责人 (可选)</label>
            <el-select
              v-if="currentProject?.members?.length"
              v-model="createTaskForm.assigneeUserId"
              placeholder="选择项目成员"
              class="w-full"
              clearable
            >
              <el-option
                v-for="m in currentProject.members"
                :key="m.userId"
                :label="`${m.userId.slice(0, 8)}... (${m.role || '成员'})`"
                :value="m.userId"
              />
            </el-select>
            <el-input v-else v-model="createTaskForm.assigneeUserId" placeholder="输入成员用户 ID (Guid)" />
          </div>
          <div class="form-group">
            <label class="form-label">任务描述</label>
            <el-input v-model="createTaskForm.description" type="textarea" :rows="3" placeholder="任务详细要求或交付标准" />
          </div>
          <div class="form-group">
            <label class="form-label">截止时间</label>
            <el-input v-model="createTaskForm.dueAt" type="datetime-local" />
          </div>
        </div>
        <template #footer>
          <el-button @click="createTaskModalVisible = false">取消</el-button>
          <el-button type="primary" :loading="taskSaving" @click="handleSaveTask">添加任务</el-button>
        </template>
      </el-dialog>

      <!-- 公文传阅与签收详情抽屉 -->
      <el-drawer
        v-model="circDrawerVisible"
        :title="currentCirculation?.title || '公文传阅详情'"
        size="640px"
        append-to-body
      >
        <div v-if="currentCirculation" class="drawer-inner-box">
          <div class="doc-drawer-header">
            <div class="doc-meta-tags">
              <el-tag size="small" :type="currentCirculation.direction === 'SEND' ? 'warning' : 'primary'">
                {{ currentCirculation.direction === 'SEND' ? '发文' : '收文' }}
              </el-tag>
              <el-tag size="small" :type="currentCirculation.status === 'ACKNOWLEDGED' ? 'success' : 'danger'">
                {{ currentCirculation.status === 'ACKNOWLEDGED' ? '已签收' : '待签收' }}
              </el-tag>
              <span v-if="currentCirculation.documentNo" class="circ-doc-no">字号：{{ currentCirculation.documentNo }}</span>
            </div>
            <span class="circ-ver">v{{ currentCirculation.versionNo }}</span>
          </div>

          <el-divider />

          <!-- 正文 -->
          <div class="circ-content-box">
            <h4 class="section-title">公文正文内容</h4>
            <div class="doc-markdown-content">
              {{ currentCirculation.content || '（暂无公文正文内容）' }}
            </div>
          </div>

          <el-divider />

          <!-- 签收操作区 -->
          <div class="circ-ack-box">
            <h4 class="section-title">公文签收状态与意见</h4>
            <div v-if="currentCirculation.status === 'ACKNOWLEDGED'" class="ack-done-info">
              <div class="ack-row">
                <span class="ack-k">签收时间：</span>
                <span class="ack-v">{{ currentCirculation.acknowledgedAt?.slice(0, 16).replace('T', ' ') || '-' }}</span>
              </div>
              <div v-if="currentCirculation.comment" class="ack-row">
                <span class="ack-k">签收意见：</span>
                <span class="ack-v">{{ currentCirculation.comment }}</span>
              </div>
            </div>
            <div v-else class="ack-pending-form">
              <el-input
                v-model="ackComment"
                type="textarea"
                :rows="3"
                placeholder="请输入公文签收意见或批示（可选）"
                maxlength="500"
              />
              <div class="ack-action-row">
                <el-button
                  type="success"
                  :loading="ackLoading"
                  @click="handleAcknowledge"
                >
                  确认签收公文
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </el-drawer>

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

      <!-- 弹窗 7: 加班申请 -->
      <el-dialog
        v-model="overtimeModalVisible"
        title="发起加班申请"
        width="520px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label">补偿结算方式</label>
            <el-radio-group v-model="overtimeForm.settlementType">
              <el-radio-button label="TIME_OFF">调休假 (优先休息)</el-radio-button>
              <el-radio-button label="PAYMENT">计发加班费</el-radio-button>
            </el-radio-group>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label required">开始时间</label>
              <el-input v-model="overtimeForm.startAt" type="datetime-local" />
            </div>
            <div class="form-group">
              <label class="form-label required">结束时间</label>
              <el-input v-model="overtimeForm.endAt" type="datetime-local" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label required">加班时长 (分钟)</label>
            <el-input-number v-model="overtimeForm.durationMinutes" :min="30" :max="1440" :step="30" />
            <span class="form-hint" style="margin-left: 10px; font-size: 13px; color: var(--text-secondary, #86909c);">
              折合约 {{ (overtimeForm.durationMinutes / 60).toFixed(1) }} 小时
            </span>
          </div>
          <div class="form-group">
            <label class="form-label required">加班事由</label>
            <el-input v-model="overtimeForm.reason" type="textarea" :rows="3" placeholder="详细说明加班项目、紧急任务与产出内容..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="overtimeModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="overtimeSaving" @click="handleSaveOvertime">保存申请</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 8: 资产借用申请 -->
      <el-dialog
        v-model="assetLoanModalVisible"
        title="申请借用固定资产"
        width="520px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">选择借用资产</label>
            <el-select
              v-model="assetLoanForm.assetId"
              placeholder="选择可用固定资产"
              class="w-full"
              :loading="assetOptionsLoading"
            >
              <el-option
                v-for="opt in assetOptions"
                :key="opt.id"
                :label="`【${opt.assetNo}】${opt.name} ${opt.specification ? `(${opt.specification})` : ''}`"
                :value="opt.id"
              />
            </el-select>
          </div>
          <div class="form-group">
            <label class="form-label required">预计归还日期</label>
            <el-input v-model="assetLoanForm.expectedReturnAt" type="date" />
          </div>
          <div class="form-group">
            <label class="form-label required">借用用途与事由</label>
            <el-input v-model="assetLoanForm.purpose" type="textarea" :rows="3" placeholder="详细说明借用场景、使用地点与项目用途..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="assetLoanModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="assetLoanSaving" @click="handleSaveAssetLoan">保存申请</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 9: 用车申请 -->
      <el-dialog
        v-model="vehicleModalVisible"
        title="发起用车申请"
        width="540px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label">意向车辆 (可选，亦可由调度安排)</label>
            <el-select
              v-model="vehicleForm.vehicleId"
              placeholder="选择意向车辆或由调度中心分配"
              class="w-full"
              clearable
              :loading="vehicleOptionsLoading"
            >
              <el-option label="（不指定车辆 · 由调度中心自动派车）" value="" />
              <el-option
                v-for="v in vehicleOptions"
                :key="v.id"
                :label="`${v.plateNo} · ${v.name} (${v.capacity}座)`"
                :value="v.id"
              />
            </el-select>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label required">用车开始时间</label>
              <el-input v-model="vehicleForm.startAt" type="datetime-local" />
            </div>
            <div class="form-group">
              <label class="form-label required">用车预计结束时间</label>
              <el-input v-model="vehicleForm.endAt" type="datetime-local" />
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label required">目的地</label>
              <el-input v-model="vehicleForm.destination" placeholder="例如：软件产业基地一期" maxlength="150" />
            </div>
            <div class="form-group">
              <label class="form-label required">乘车人数</label>
              <el-input-number v-model="vehicleForm.passengerCount" :min="1" :max="60" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label required">用车事由</label>
            <el-input v-model="vehicleForm.purpose" type="textarea" :rows="3" placeholder="详细说明用车业务背景、接送路线与人员安排..." />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="vehicleModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="vehicleSaving" @click="handleSaveVehicle">保存申请</el-button>
          </div>
        </template>
      </el-dialog>

      <!-- 弹窗 10: 证照借用申请 -->
      <el-dialog
        v-model="certificateModalVisible"
        title="申请借用企业证照"
        width="500px"
        :close-on-click-modal="false"
      >
        <div class="modal-form">
          <div class="form-group">
            <label class="form-label required">选择借用证照</label>
            <el-select
              v-model="certificateForm.certificateId"
              placeholder="选择企业证照"
              class="w-full"
              :loading="certificateOptionsLoading"
            >
              <el-option
                v-for="cert in certificateOptions"
                :key="cert.id"
                :label="`【${cert.code}】${cert.name}`"
                :value="cert.id"
              />
            </el-select>
          </div>
          <div class="form-group">
            <label class="form-label required">预计归还日期</label>
            <el-input v-model="certificateForm.expectedReturnAt" type="date" />
          </div>
        </div>
        <template #footer>
          <div class="dialog-foot">
            <el-button @click="certificateModalVisible = false">取消</el-button>
            <el-button type="primary" :loading="certificateSaving" @click="handleSaveCertificate">保存申请</el-button>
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

.kpi-icon-wrap.initiated {
  background: #f0f5ff;
  color: #2f54eb;
}

.kpi-icon-wrap.danger {
  background: #fff1f0;
  color: #f5222d;
}

.kpi-icon-wrap.normal {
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

.kpi-val.text-sm {
  font-size: 18px;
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

.req-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.req-sub-spec {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
  font-weight: 400;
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

/* ---- 知识文档 (Knowledge) ---- */
.knowledge-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: var(--bg-card, #ffffff);
  padding: 16px 20px;
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
}

.search-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}

.knowledge-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.knowledge-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.knowledge-card:hover {
  transform: translateY(-2px);
  border-color: var(--primary-color, #2f54eb);
  box-shadow: 0 4px 12px rgba(47, 84, 235, 0.08);
}

.doc-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.doc-icon {
  font-size: 18px;
  line-height: 1;
}

.doc-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.doc-preview {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
  line-height: 1.5;
  min-height: 40px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.doc-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  border-top: 1px solid var(--border-line, #f0f0f0);
  font-size: 12px;
}

.version-badge {
  color: var(--primary-color, #2f54eb);
  font-weight: 500;
  background: rgba(47, 84, 235, 0.08);
  padding: 2px 8px;
  border-radius: 4px;
}

.doc-time {
  color: var(--text-secondary, #86909c);
}

.doc-drawer-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.doc-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.doc-meta-tags {
  display: flex;
  align-items: center;
  gap: 8px;
}

.section-title {
  margin: 0 0 10px 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.doc-markdown-content {
  background: var(--bg-secondary, #f8f9fa);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 6px;
  padding: 16px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-primary, #1f2329);
  white-space: pre-wrap;
  min-height: 120px;
}

.version-timeline {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.version-item {
  background: var(--bg-secondary, #f8f9fa);
  border-radius: 6px;
  padding: 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.v-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.v-tag {
  font-weight: 600;
  color: var(--primary-color, #2f54eb);
  background: #e6f0ff;
  padding: 1px 6px;
  border-radius: 3px;
  font-size: 12px;
}

.v-note {
  color: var(--text-primary, #1f2329);
  flex: 1;
}

.v-time {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.v-checksum {
  font-family: monospace;
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

/* ---- 智慧校园 (Campus) ---- */
.school-empty-tip {
  margin-top: 8px;
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.sub-card-box {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.box-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.schedule-table {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 6px;
  overflow: hidden;
}

.schedule-head {
  display: grid;
  grid-template-columns: 100px 100px 1.5fr 1fr 1fr;
  padding: 10px 16px;
  background: var(--bg-secondary, #fafafa);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary, #86909c);
  border-bottom: 1px solid var(--border-line, #ebeef5);
}

.schedule-row {
  display: grid;
  grid-template-columns: 100px 100px 1.5fr 1fr 1fr;
  padding: 12px 16px;
  font-size: 13px;
  color: var(--text-primary, #1f2329);
  align-items: center;
  border-bottom: 1px solid var(--border-line, #f0f0f0);
}

.schedule-row:last-child {
  border-bottom: none;
}

.schedule-row:hover {
  background: var(--bg-hover, #f7f8fa);
}

.course-name {
  font-weight: 600;
  color: var(--primary-color, #2f54eb);
}

/* ---- 项目任务协同 (Projects & Tasks) ---- */
.collab-toolbar,
.circ-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: var(--bg-card, #ffffff);
  padding: 16px 20px;
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
}

.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.project-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: all 0.2s ease;
}

.project-card:hover {
  transform: translateY(-2px);
  border-color: var(--primary-color, #2f54eb);
  box-shadow: 0 4px 12px rgba(47, 84, 235, 0.08);
}

.project-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.project-code {
  font-size: 13px;
  font-weight: 700;
  color: var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.08);
  padding: 2px 8px;
  border-radius: 4px;
}

.project-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.project-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 10px;
  border-top: 1px solid var(--border-line, #f0f0f0);
}

.revision-chip {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.drawer-inner-box {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.drawer-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-line, #ebeef5);
}

.drawer-sub-tip {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.drawer-subtabs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-line, #ebeef5);
}

.d-tab-group {
  display: flex;
  gap: 8px;
}

.d-tab-chip {
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--border-line, #dcdfe6);
  background: var(--bg-card, #ffffff);
  color: var(--text-secondary, #606266);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}

.d-tab-chip.active {
  background: var(--primary-color, #2f54eb);
  color: #ffffff;
  border-color: var(--primary-color, #2f54eb);
}

.drawer-panel-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pane-summary {
  font-size: 13px;
  color: var(--text-secondary, #86909c);
}

.task-item-card.isSubtask {
  margin-left: 20px;
  border-left: 3px solid var(--primary-color, #2f54eb);
  background: rgba(47, 84, 235, 0.02);
}

.task-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.subtask-indent-icon {
  color: var(--primary-color, #2f54eb);
  font-weight: 700;
  font-size: 14px;
}

.subtask-tag {
  font-size: 11px;
}

.task-foot-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.task-foot-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-assignee {
  color: var(--primary-color, #2f54eb);
  font-weight: 500;
  font-size: 12px;
}

.members-table-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.project-member-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
}

.pm-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pm-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(47, 84, 235, 0.1);
  color: var(--primary-color, #2f54eb);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 14px;
}

.pm-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pm-uid {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
  font-family: monospace;
}

.pm-role-tag {
  font-size: 11px;
  color: var(--text-secondary, #86909c);
}

.pm-role-tag.owner {
  color: #fa8c16;
  font-weight: 600;
}

.owner-pill {
  font-size: 12px;
  color: #fa8c16;
  font-weight: 600;
  padding: 2px 8px;
  background: #fff7e6;
  border-radius: 4px;
}

.parent-hint-banner {
  padding: 8px 12px;
  background: rgba(47, 84, 235, 0.08);
  border-radius: 6px;
  font-size: 12px;
  color: var(--primary-color, #2f54eb);
  margin-bottom: 12px;
}

.task-items-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.task-item-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 6px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-item-card.completed {
  background: var(--bg-secondary, #fafafa);
  opacity: 0.85;
}

.task-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.task-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.task-desc {
  font-size: 13px;
  color: var(--text-regular, #4e5969);
  line-height: 1.5;
}

.task-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  padding-top: 6px;
  border-top: 1px dashed var(--border-line, #f0f0f0);
}

.task-due {
  color: var(--text-secondary, #86909c);
}

.task-completed-time {
  color: #52c41a;
  font-weight: 500;
}

/* ---- 公文传阅 (Circulations) ---- */
.filter-tabs {
  display: flex;
  gap: 8px;
}

.circ-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.circ-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 8px;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.circ-card:hover {
  border-color: var(--primary-color, #2f54eb);
  box-shadow: 0 3px 10px rgba(47, 84, 235, 0.08);
}

.circ-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.circ-title-box {
  display: flex;
  align-items: center;
  gap: 8px;
}

.circ-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.circ-card-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.circ-due {
  color: #f5222d;
}

.circ-doc-no {
  font-size: 12px;
  color: var(--text-secondary, #86909c);
}

.circ-ver {
  font-size: 12px;
  font-weight: 600;
  color: var(--primary-color, #2f54eb);
}

.circ-ack-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ack-done-info {
  background: #f6ffed;
  border: 1px solid #b7eb8f;
  border-radius: 6px;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
}

.ack-row {
  display: flex;
  gap: 6px;
}

.ack-k {
  color: var(--text-secondary, #86909c);
  flex-shrink: 0;
}

.ack-v {
  color: var(--text-primary, #1f2329);
}

.ack-pending-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ack-action-row {
  display: flex;
  justify-content: flex-end;
}

/* ---- 智慧校园奖惩与学籍异动 ---- */
.awards-list,
.changes-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.award-item-card,
.change-item-card {
  background: var(--bg-card, #ffffff);
  border: 1px solid var(--border-line, #ebeef5);
  border-radius: 6px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.award-head,
.change-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.award-title,
.change-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.award-reason,
.change-reason {
  font-size: 13px;
  color: var(--text-secondary, #4e5969);
  line-height: 1.5;
}

.award-foot,
.change-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary, #86909c);
  border-top: 1px dashed var(--border-line, #f0f0f0);
  padding-top: 6px;
}

.revoked-tip {
  color: #f5222d;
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
