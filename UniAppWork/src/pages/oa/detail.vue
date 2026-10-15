<template>
  <view class="detail">
    <state-block :state="state" :error-text="errorText" @retry="loadDetail" empty-text="该单据不存在或无法查看">
      <view class="body" v-if="rows.length">
        <view class="head">
          <view class="head__title-row">
            <text class="head__title">{{ title }}</text>
            <text class="hui-chip" :class="oaStatusChip(item?.status ?? 0)">
              {{ OA_REQUEST_STATUS_TEXT[item?.status ?? 0] }}
            </text>
          </view>
          <text class="head__no">{{ item?.requestNo }}</text>
        </view>

        <view class="section">
          <view v-for="row in rows" :key="row.label" class="row hui-row-line">
            <text class="row__label">{{ row.label }}</text>
            <text class="row__value">{{ row.value }}</text>
          </view>
        </view>

        <view v-if="expense?.items.length" class="section">
          <text class="section__title">费用明细（共 {{ expense.items.length }} 笔）</text>
          <view v-for="entry in expense.items" :key="entry.id" class="item hui-row-line">
            <view class="item__main">
              <text class="item__type">
                {{ OA_EXPENSE_TYPE_TEXT[entry.expenseType] || entry.expenseType }}
              </text>
              <text class="item__desc hui-ellipsis">
                {{ formatTime(entry.expenseDate) }}{{ entry.description ? ` · ${entry.description}` : '' }}
              </text>
            </view>
            <text class="item__amount">¥ {{ entry.amount }}</text>
          </view>
        </view>

        <view v-if="expense?.attachments.length" class="section">
          <text class="section__title">附件（{{ expense.attachments.length }}）· 点击预览</text>
          <view v-for="(file, fileIndex) in expense.attachments" :key="file.fileId" class="item hui-row-line" hover-class="hui-press" @tap="previewAttachment(fileIndex)">
            <view class="item__main">
              <text class="item__type hui-ellipsis">{{ file.fileName }}</text>
              <text class="item__desc">{{ formatBytes(file.fileSize) }}</text>
            </view>
          </view>
        </view>

        <view v-if="supply?.items.length" class="section">
          <text class="section__title">领用明细（共 {{ supply.items.length }} 项）</text>
          <view v-for="entry in supply.items" :key="entry.id" class="item hui-row-line">
            <view class="item__main">
              <text class="item__type">{{ entry.supplyName }}（{{ entry.unit }}）</text>
              <text class="item__desc">已发放 {{ entry.issuedQuantity }} {{ entry.unit }}</text>
            </view>
            <text class="item__amount">× {{ entry.quantity }}</text>
          </view>
        </view>

        <view v-if="flowModel.nodes.length" class="section">
          <text class="section__title">审批流程</text>
          <flow-diagram :model="flowModel" />
        </view>

        <view
          v-if="item?.workflowInstanceId"
          class="progress"
          hover-class="hui-press"
          @tap="openWorkflow"
        >
          <text class="progress__text">查看审批进度</text>
          <view class="hui-icon is-xs hui-icon--chevron-right" />
        </view>
      </view>
    </state-block>

    <view v-if="canSubmit || canCancel || loanAction" class="bar">
      <button
        v-if="canSubmit"
        class="bar__btn bar__btn--secondary"
        hover-class="hui-press"
        :disabled="acting"
        @tap="edit"
      >
        编辑
      </button>
      <button
        v-if="canSubmit"
        class="bar__btn bar__btn--primary"
        hover-class="hui-press-dark"
        :disabled="acting"
        @tap="submit"
      >
        提交送审
      </button>
      <button
        v-if="loanAction"
        class="bar__btn"
        :class="loanAction === 'borrow' ? 'bar__btn--secondary' : 'bar__btn--primary'"
        hover-class="hui-press"
        :disabled="acting"
        @tap="confirmLoan"
      >
        {{ loanAction === 'borrow' ? '办理借出' : '办理归还' }}
      </button>
      <button
        v-if="!canSubmit && canCancel"
        class="bar__btn bar__btn--danger"
        hover-class="hui-press"
        :disabled="acting"
        @tap="cancel"
      >
        撤销申请
      </button>
    </view>
  </view>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';
import stateBlock from '@/components/state-block/state-block.vue';
import flowDiagram, { type FlowDiagramModel } from '@/components/flow-diagram/flow-diagram.vue';
import { buildFlowModel } from '@/utils/flow-model';
import { getWorkflowInstance, type WorkflowInstanceView } from '@/api/workflow';
import { formatTime, formatBytes, toFileUrl } from '@/utils/format';
import { navigateTo } from '@/utils/navigate';
import { showToast, toastError, showConfirm } from '@/utils/ui';
import { ApiError } from '@/api/types';
import {
  cancelOaAssetLoan,
  cancelOaCertificateLoan,
  cancelOaExpense,
  cancelOaLeave,
  cancelOaOvertime,
  cancelOaSealRequest,
  cancelOaSupplyRequest,
  cancelOaTrip,
  cancelOaVehicleRequest,
  cancelOaVisitorRequest,
  getOaAssetLoan,
  getOaCertificateLoan,
  getOaExpense,
  getOaLeave,
  getOaOvertime,
  getOaSealRequest,
  getOaSupplyRequest,
  getOaTrip,
  getOaVehicleRequest,
  getOaVisitorRequest,
  confirmOaLoanAction,
  OA_EXPENSE_TYPE_TEXT,
  OA_EXECUTION_STATUS_TEXT,
  OA_LEAVE_TYPE_TEXT,
  OA_LOAN_EXECUTION_STATUS_TEXT,
  OA_OVERTIME_SETTLEMENT_TEXT,
  OA_REQUEST_STATUS,
  OA_REQUEST_STATUS_TEXT,
  oaStatusChip,
  submitOaCommandedRequest,
  submitOaExpense,
  submitOaLeave,
  submitOaOvertime,
  submitOaLoanRequest,
  submitOaTrip,
  type OaAssetLoan,
  type OaCertificateLoan,
  type OaExpense,
  type OaLeave,
  type OaOvertime,
  type OaSealRequest,
  type OaSupplyRequest,
  type OaTrip,
  type OaVehicleRequest,
  type OaVisitorRequest,
} from '@/api/oa';

type DetailType =
  | 'leave'
  | 'trip'
  | 'overtime'
  | 'expense'
  | 'vehicle'
  | 'seal'
  | 'visitor'
  | 'supply'
  | 'certificate'
  | 'asset';

const type = ref<DetailType>('leave');
const id = ref('');
const state = ref<'loading' | 'ready' | 'error'>('loading');
const errorText = ref('加载失败');
const acting = ref(false);

const leave = ref<OaLeave | null>(null);
const trip = ref<OaTrip | null>(null);
const overtime = ref<OaOvertime | null>(null);
const expense = ref<OaExpense | null>(null);
const flowModel = ref<FlowDiagramModel>({ nodes: [], edges: [] });
const certificateLoan = ref<OaCertificateLoan | null>(null);
const assetLoan = ref<OaAssetLoan | null>(null);
const vehicle = ref<OaVehicleRequest | null>(null);
const seal = ref<OaSealRequest | null>(null);
const supply = ref<OaSupplyRequest | null>(null);
const visitor = ref<OaVisitorRequest | null>(null);

const item = computed<OaLeave | OaTrip | OaOvertime | OaExpense | OaVehicleRequest | OaSealRequest | OaSupplyRequest | OaVisitorRequest | OaCertificateLoan | OaAssetLoan | null>(
  () => leave.value ?? trip.value ?? overtime.value ?? expense.value ?? vehicle.value ?? seal.value ?? supply.value ?? visitor.value ?? certificateLoan.value ?? assetLoan.value
);

const TYPE_TITLE: Record<DetailType, string> = {
  leave: '请假申请',
  trip: '出差申请',
  overtime: '加班申请',
  expense: '报销申请',
  vehicle: '用车申请',
  seal: '用印申请',
  supply: '物资领用',
  visitor: '访客申请',
  certificate: '证照借用',
  asset: '资产借用',
};

const title = computed(() => TYPE_TITLE[type.value]);

const canSubmit = computed(() => item.value?.status === OA_REQUEST_STATUS.draft);

/** 四类行政申请都带乐观版本号；请假 / 出差 / 报销没有。 */
const commandedRevision = computed(
  () =>
    vehicle.value?.revision ??
    seal.value?.revision ??
    supply.value?.revision ??
    visitor.value?.revision ??
    certificateLoan.value?.revision ??
    assetLoan.value?.revision ??
    0
);
const canCancel = computed(
  () =>
    item.value?.status === OA_REQUEST_STATUS.pending &&
    Boolean(item.value.workflowInstanceId)
);

function formatRange(start?: string, end?: string): string {
  return `${formatTime(start)} 至 ${formatTime(end)}`;
}

const rows = computed<Array<{ label: string; value: string }>>(() => {
  if (type.value === 'leave' && leave.value) {
    return [
      { label: '假期类型', value: OA_LEAVE_TYPE_TEXT[leave.value.leaveType] || leave.value.leaveType },
      { label: '请假时段', value: formatRange(leave.value.startAt, leave.value.endAt) },
      { label: '时长', value: `${leave.value.durationHours} 小时` },
      { label: '请假事由', value: leave.value.reason || '—' },
    ];
  }
  if (type.value === 'trip' && trip.value) {
    return [
      { label: '目的地', value: trip.value.destination },
      { label: '出差时段', value: formatRange(trip.value.startAt, trip.value.endAt) },
      { label: '预计费用', value: `¥ ${trip.value.estimatedAmount}` },
      { label: '出差事由', value: trip.value.reason || '—' },
    ];
  }
  if (type.value === 'overtime' && overtime.value) {
    return [
      { label: '加班时段', value: formatRange(overtime.value.startAt, overtime.value.endAt) },
      {
        label: '时长',
        value: `${Math.floor(overtime.value.durationMinutes / 60)} 小时 ${overtime.value.durationMinutes % 60} 分`,
      },
      {
        label: '结算方式',
        value: OA_OVERTIME_SETTLEMENT_TEXT[overtime.value.settlementType] || overtime.value.settlementType,
      },
      { label: '加班事由', value: overtime.value.reason || '—' },
    ];
  }
  if (type.value === 'expense' && expense.value) {
    return [
      { label: '报销合计', value: `¥ ${expense.value.totalAmount}` },
      { label: '报销事由', value: expense.value.reason || '—' },
    ];
  }
  if (type.value === 'vehicle' && vehicle.value) {
    return [
      { label: '用车时段', value: formatRange(vehicle.value.startAt, vehicle.value.endAt) },
      { label: '目的地', value: vehicle.value.destination },
      { label: '乘车人数', value: `${vehicle.value.passengerCount} 人` },
      { label: '指派车辆', value: vehicle.value.vehiclePlateNo ? `${vehicle.value.vehiclePlateNo}（${vehicle.value.vehicleName ?? ''}）` : '待调度' },
      { label: '用车事由', value: vehicle.value.purpose || '—' },
    ];
  }
  if (type.value === 'seal' && seal.value) {
    return [
      { label: '印章', value: seal.value.sealName ? `${seal.value.sealName}（${seal.value.sealCode}）` : '—' },
      { label: '文件标题', value: seal.value.documentTitle },
      { label: '份数', value: `${seal.value.copies} 份` },
      { label: '执行状态', value: OA_EXECUTION_STATUS_TEXT[seal.value.executionStatus] || seal.value.executionStatus },
      { label: '用印事由', value: seal.value.purpose || '—' },
    ];
  }
  if (type.value === 'visitor' && visitor.value) {
    return [
      { label: '访客', value: visitor.value.visitorName },
      { label: '联系方式', value: visitor.value.contact || '—' },
      { label: '接待人', value: visitor.value.hostEmployeeName },
      { label: '到访时段', value: formatRange(visitor.value.startAt, visitor.value.endAt) },
      { label: '执行状态', value: OA_EXECUTION_STATUS_TEXT[visitor.value.executionStatus] || visitor.value.executionStatus },
      { label: '来访事由', value: visitor.value.purpose || '—' },
    ];
  }
  if (type.value === 'supply' && supply.value) {
    return [
      {
        label: '执行状态',
        value: OA_EXECUTION_STATUS_TEXT[supply.value.executionStatus] || supply.value.executionStatus,
      },
      { label: '领用事由', value: supply.value.purpose || '—' },
    ];
  }
  if (type.value === 'certificate' && certificateLoan.value) {
    return [
      { label: '证照', value: certificateLoan.value.certificateName ? `${certificateLoan.value.certificateName}（${certificateLoan.value.certificateCode}）` : '—' },
      { label: '应还时间', value: formatTime(certificateLoan.value.expectedReturnAt) },
      { label: '执行状态', value: OA_LOAN_EXECUTION_STATUS_TEXT[certificateLoan.value.executionStatus] || certificateLoan.value.executionStatus },
    ];
  }
  if (type.value === 'asset' && assetLoan.value) {
    return [
      { label: '资产', value: assetLoan.value.assetName ? `${assetLoan.value.assetName}（${assetLoan.value.assetNo}）` : '—' },
      { label: '规格', value: assetLoan.value.specification || '—' },
      { label: '应还时间', value: formatTime(assetLoan.value.expectedReturnAt) },
      { label: '执行状态', value: OA_LOAN_EXECUTION_STATUS_TEXT[assetLoan.value.executionStatus] || assetLoan.value.executionStatus },
      { label: '借用事由', value: assetLoan.value.purpose || '—' },
    ];
  }
  return [];
});

async function loadDetail(): Promise<void> {
  state.value = 'loading';
  try {
    if (type.value === 'leave') {
      leave.value = await getOaLeave(id.value);
    } else if (type.value === 'trip') {
      trip.value = await getOaTrip(id.value);
    } else if (type.value === 'overtime') {
      overtime.value = await getOaOvertime(id.value);
    } else if (type.value === 'expense') {
      expense.value = await getOaExpense(id.value);
    } else if (type.value === 'vehicle') {
      vehicle.value = await getOaVehicleRequest(id.value);
    } else if (type.value === 'seal') {
      seal.value = await getOaSealRequest(id.value);
    } else if (type.value === 'visitor') {
      visitor.value = await getOaVisitorRequest(id.value);
    } else if (type.value === 'certificate') {
      certificateLoan.value = await getOaCertificateLoan(id.value);
    } else if (type.value === 'asset') {
      assetLoan.value = await getOaAssetLoan(id.value);
    } else {
      supply.value = await getOaSupplyRequest(id.value);
    }
    state.value = 'ready';
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      uni.redirectTo({ url: '/pages/error/404' });
      return;
    }
    errorText.value = error instanceof Error && error.message ? error.message : '加载失败';
    state.value = 'error';
  }
}

/** 图片附件走原生大图预览；非图片文件提示改到 PC 端查看。 */
function previewAttachment(index: number): void {
  const files = expense.value?.attachments ?? [];
  const imageUrls = files
    .filter((file) => (file.contentType || '').startsWith('image/'))
    .map((file) => toFileUrl(file.contentUrl));
  if (!imageUrls.length) {
    showToast('该附件不支持预览');
    return;
  }
  const current = toFileUrl(files[index].contentUrl);
  uni.previewImage({ urls: imageUrls, current: imageUrls.includes(current) ? current : imageUrls[0] });
}

function openWorkflow(): void {
  if (item.value?.workflowInstanceId) {
    navigateTo(`/pages/workflow/instance?id=${item.value.workflowInstanceId}`);
  }
}

function edit(): void {
  const url =
    type.value === 'leave'
      ? 'leave-form'
      : type.value === 'trip'
        ? 'trip-form'
        : type.value === 'overtime'
          ? 'overtime-form'
          : type.value === 'expense'
            ? 'expense-form'
            : `request-form?type=${type.value}`;
  navigateTo(`/pages/oa/${url}${url.includes('?') ? '&' : '?'}id=${id.value}`);
}

/** 加班提交需要幂等 CommandId：客户端生成一次，失败重试沿用同一命令。 */
function newCommandId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const value = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function submit(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  if (!(await showConfirm('提交后进入审批流程，草稿不能再修改。确定提交吗？'))) {
    return;
  }

  acting.value = true;
  try {
    if (type.value === 'leave') {
      await submitOaLeave(id.value);
    } else if (type.value === 'trip') {
      await submitOaTrip(id.value);
    } else if (type.value === 'overtime' && overtime.value) {
      await submitOaOvertime(id.value, newCommandId(), overtime.value.revision);
    } else if (type.value === 'expense') {
      await submitOaExpense(id.value);
    } else if (type.value === 'certificate' || type.value === 'asset') {
      await submitOaLoanRequest(type.value, id.value, newCommandId(), commandedRevision.value);
    } else {
      await submitOaCommandedRequest(
        type.value as 'vehicle' | 'seal' | 'supply' | 'visitor',
        id.value,
        newCommandId(),
        commandedRevision.value
      );
    }
    showToast('已提交送审', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '提交失败');
  } finally {
    acting.value = false;
  }
}

/**
 * 借出 / 归还是证照与资产的保管员动作：服务端按 KeeperEmployeeId 强校验，
 * 借出要求已审批且待借出，归还要求已借出；非保管员提交会被服务端拒绝并透出文案。
 */
const loanAction = computed<'borrow' | 'return' | null>(() => {
  const execution = certificateLoan.value?.executionStatus ?? assetLoan.value?.executionStatus;
  if (type.value !== 'certificate' && type.value !== 'asset') {
    return null;
  }
  if (item.value?.status !== OA_REQUEST_STATUS.approved) {
    return null;
  }
  if (execution === 'PENDING') {
    return 'borrow';
  }
  if (execution === 'BORROWED') {
    return 'return';
  }
  return null;
});

async function confirmLoan(): Promise<void> {
  const action = loanAction.value;
  if (!action || acting.value) {
    return;
  }
  if (
    !(await showConfirm(
      action === 'borrow'
        ? '确认已把证照/资产实物交给借用人？'
        : '确认已收到借用人归还的实物？'
    ))
  ) {
    return;
  }

  acting.value = true;
  try {
    await confirmOaLoanAction(
      type.value as 'certificate' | 'asset',
      action,
      id.value,
      newCommandId(),
      commandedRevision.value
    );
    showToast(action === 'borrow' ? '已办理借出' : '已办理归还', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, action === 'borrow' ? '借出失败' : '归还失败');
  } finally {
    acting.value = false;
  }
}

async function cancel(): Promise<void> {
  if (!item.value || acting.value) {
    return;
  }
  const hint =
    item.value.status === OA_REQUEST_STATUS.draft
      ? '草稿撤销后不可恢复。确定撤销吗？'
      : '撤销后审批流程立即终止，且不可恢复。确定撤销吗？';
  if (!(await showConfirm(hint))) {
    return;
  }

  acting.value = true;
  try {
    if (type.value === 'leave') {
      await cancelOaLeave(id.value);
    } else if (type.value === 'trip') {
      await cancelOaTrip(id.value);
    } else if (type.value === 'overtime') {
      await cancelOaOvertime(id.value);
    } else if (type.value === 'expense') {
      await cancelOaExpense(id.value);
    } else if (type.value === 'vehicle') {
      await cancelOaVehicleRequest(id.value);
    } else if (type.value === 'seal') {
      await cancelOaSealRequest(id.value);
    } else if (type.value === 'visitor') {
      await cancelOaVisitorRequest(id.value);
    } else if (type.value === 'certificate') {
      await cancelOaCertificateLoan(id.value);
    } else if (type.value === 'asset') {
      await cancelOaAssetLoan(id.value);
    } else {
      await cancelOaSupplyRequest(id.value);
    }
    showToast('已撤销', 'success');
    await loadDetail();
  } catch (error) {
    toastError(error, '撤销失败');
  } finally {
    acting.value = false;
  }
}

/** 编辑 / 提交后回到本页都要看到最新状态。 */
onShow(() => {
  if (id.value) {
    void loadDetail();
  }
});

onLoad((options) => {
  const rawType = options?.type;
  const known: DetailType[] = ['leave', 'trip', 'overtime', 'expense', 'vehicle', 'seal', 'visitor', 'supply', 'certificate', 'asset'];
  if (known.includes(rawType as DetailType)) {
    type.value = rawType as DetailType;
  }
  id.value = String(options?.id ?? '');
  if (!id.value) {
    uni.redirectTo({ url: '/pages/error/404' });
    return;
  }
  void loadDetail();
});
</script>

<style lang="scss" scoped>
.detail {
  min-height: 100vh;
  padding-bottom: calc(180rpx + env(safe-area-inset-bottom));
  background: $hui-bg-color-page;
}

.body {
  padding: $hui-spacing-sm $hui-gap-page-x 0;
}

.head {
  padding: $hui-spacing-base;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: $hui-spacing-sm;
  }

  &__title {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-lg;
    font-weight: $hui-font-weight-semibold;
    line-height: 48rpx;
    color: $hui-text-color;
  }

  &__no {
    display: block;
    margin-top: $hui-spacing-xs;
    font-size: $hui-font-size-xs;
    color: $hui-text-color-secondary;
  }
}

.section {
  padding: $hui-spacing-xs $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__title {
    display: block;
    padding: $hui-spacing-sm 0;
    font-size: $hui-font-size-base;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }
}

.item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm 0;

  &__main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2rpx;
    min-width: 0;
  }

  &__type {
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
  }

  &__desc {
    font-size: $hui-font-size-xs;
    line-height: 32rpx;
    color: $hui-text-color-secondary;
  }

  &__amount {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    font-weight: $hui-font-weight-medium;
    color: $hui-text-color;
  }
}

.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: $hui-spacing-base;
  padding: $hui-spacing-sm 0;

  &__label {
    flex-shrink: 0;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color-secondary;
  }

  &__value {
    flex: 1;
    min-width: 0;
    font-size: $hui-font-size-sm;
    line-height: 40rpx;
    color: $hui-text-color;
    text-align: right;
    word-break: break-all;
  }
}

.progress {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: $hui-spacing-base;
  margin-top: $hui-spacing-sm;
  background: $hui-bg-color;
  border-radius: $hui-radius-lg;

  &__text {
    font-size: $hui-font-size-sm;
    color: $hui-color-primary-text;
  }
}

.bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3;
  display: flex;
  gap: $hui-spacing-sm;
  padding: $hui-spacing-sm $hui-gap-page-x;
  padding-bottom: calc(#{$hui-spacing-sm} + env(safe-area-inset-bottom));
  background: $hui-bg-color;
  box-shadow: $hui-shadow-bar;

  &__btn {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    height: $hui-tap-height;
    margin: 0;
    font-size: $hui-font-size-md;
    border-radius: $hui-radius-btn;

    &::after {
      border: none;
    }

    &--primary {
      color: $hui-text-color-inverse;
      background: $hui-color-primary;
    }

    &--secondary {
      color: $hui-color-primary-text;
      background: $hui-color-primary-light;
    }

    &--danger {
      color: $hui-color-danger;
      background: $hui-color-danger-light;
    }

    &[disabled] {
      opacity: 0.6;
    }
  }
}
</style>
