<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';

import * as mallApi from '@/api/modules/mall';
import { MallOrderStatuses, type MallOrderDto } from '@/types/mall';

/** 订单支付弹窗：阶段（全额/定金/尾款）由服务端按预售状态推导，前端只选支付方式 */

const props = defineProps<{
  visible: boolean;
  order: MallOrderDto | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'paid'): void;
}>();

const method = ref<'balance' | 'simulated'>('balance');
const paying = ref(false);

const STAGE_LABELS: Record<number, string> = {
  0: '全额支付',
  1: '支付定金',
  2: '支付定金',
  3: '支付尾款',
  4: '—',
};

const stageLabel = computed(() => (props.order ? STAGE_LABELS[props.order.preorderStatus] ?? '全额支付' : ''));

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

watch(
  () => props.visible,
  (open) => {
    if (open) method.value = 'balance';
  },
);

async function pay() {
  if (!props.order || paying.value) return;
  paying.value = true;
  try {
    if (method.value === 'balance') {
      await mallApi.payBalance(props.order.id);
    } else {
      await mallApi.paySimulated(props.order.id);
    }
    ElMessage.success('支付成功');
    emit('update:visible', false);
    emit('paid');
  } finally {
    paying.value = false;
  }
}

const canPay = computed(
  () =>
    props.order &&
    (props.order.orderStatus === MallOrderStatuses.PendingPayment ||
      props.order.orderStatus === MallOrderStatuses.PendingFinalPayment),
);
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="订单支付"
    width="420px"
    @update:model-value="emit('update:visible', $event)"
  >
    <template v-if="order">
      <div class="pay-amount">
        <span class="pay-stage">{{ stageLabel }}</span>
        <span class="pay-value">{{ formatPrice(order.payableAmount) }}</span>
      </div>

      <el-alert
        v-if="!canPay"
        title="当前订单状态不能支付"
        type="warning"
        :closable="false"
        show-icon
      />

      <el-radio-group v-else v-model="method" class="pay-methods">
        <el-radio value="balance">余额支付</el-radio>
        <el-radio value="simulated">模拟支付（测试）</el-radio>
      </el-radio-group>

      <p class="pay-tip">
        支付后{{ order.preorderStatus === 1 || order.preorderStatus === 2 ? '定金' : '款项' }}将记入订单，可在订单详情查看支付记录。
      </p>
    </template>
    <template #footer>
      <el-button @click="emit('update:visible', false)">取消</el-button>
      <el-button type="primary" :disabled="!canPay" :loading="paying" @click="pay">确认支付</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
.pay-amount {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 12px 14px;
  margin-bottom: 14px;
  border-radius: 8px;
  background: var(--bg-panel-subtle);
}

.pay-stage {
  font-size: 13px;
  color: var(--text-secondary);
}

.pay-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.pay-methods {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 12px;
}

.pay-tip {
  margin: 0;
  font-size: 12px;
  color: var(--text-placeholder);
}
</style>
