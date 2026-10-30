<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';

import * as mallApi from '@/api/modules/mall';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import { MallAfterSaleStatuses, MallAfterSaleTypes, type MallAfterSaleDto } from '@/types/mall';

/** 售后记录：状态筛选 + 加载更多，待处理可撤销，数据对齐 Core /v1/mall/after-sales */

const router = useRouter();

const PAGE_SIZE = 10;

const TABS: { label: string; value: number | null; name: string }[] = [
  { label: '全部', value: null, name: 'all' },
  { label: '待处理', value: MallAfterSaleStatuses.Pending, name: '0' },
  { label: '已同意', value: MallAfterSaleStatuses.Approved, name: '1' },
  { label: '已拒绝', value: MallAfterSaleStatuses.Rejected, name: '2' },
  { label: '已退款', value: MallAfterSaleStatuses.Refunded, name: '3' },
  { label: '已撤销', value: MallAfterSaleStatuses.Canceled, name: '4' },
];

const STATUS_LABELS: Record<number, string> = {
  [MallAfterSaleStatuses.Pending]: '待处理',
  [MallAfterSaleStatuses.Approved]: '已同意',
  [MallAfterSaleStatuses.Rejected]: '已拒绝',
  [MallAfterSaleStatuses.Refunded]: '已退款',
  [MallAfterSaleStatuses.Canceled]: '已撤销',
};

const TYPE_LABELS: Record<number, string> = {
  [MallAfterSaleTypes.Refund]: '仅退款',
  [MallAfterSaleTypes.ReturnRefund]: '退货退款',
};

const activeTab = ref('all');
const items = ref<MallAfterSaleDto[]>([]);
const totalCount = ref(0);
const pageIndex = ref(1);
const loading = ref(true);
const loadingMore = ref(false);
const failed = ref(false);
const cancelingId = ref('');

const hasMore = computed(() => items.value.length < totalCount.value);
const currentStatus = computed(() => TABS.find((tab) => tab.name === activeTab.value)?.value ?? null);

function formatPrice(value: number): string {
  return `¥${value.toFixed(2)}`;
}

function formatTime(value: string | null): string {
  return value ? value.slice(0, 16).replace('T', ' ') : '—';
}

function openDetail(id: string) {
  void router.push({ name: 'mall-after-sale-detail', params: { id } });
}

async function load() {
  pageIndex.value = 1;
  loading.value = true;
  failed.value = false;
  try {
    const result = await mallApi.getAfterSales({
      pageIndex: 1,
      pageSize: PAGE_SIZE,
      status: currentStatus.value ?? undefined,
    });
    items.value = result.items;
    totalCount.value = result.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return;
  loadingMore.value = true;
  try {
    const next = pageIndex.value + 1;
    const result = await mallApi.getAfterSales({
      pageIndex: next,
      pageSize: PAGE_SIZE,
      status: currentStatus.value ?? undefined,
    });
    items.value = [...items.value, ...result.items];
    totalCount.value = result.totalCount;
    pageIndex.value = next;
  } finally {
    loadingMore.value = false;
  }
}

watch(activeTab, () => {
  void load();
});

async function cancelItem(item: MallAfterSaleDto) {
  try {
    await ElMessageBox.confirm(`撤销售后申请 ${item.afterSaleNo}？`, '撤销申请', {
      type: 'warning',
      confirmButtonText: '撤销',
      cancelButtonText: '再想想',
    });
  } catch {
    return;
  }
  cancelingId.value = item.id;
  try {
    await mallApi.cancelAfterSale(item.id);
    ElMessage.success('已撤销');
    await load();
  } finally {
    cancelingId.value = '';
  }
}

onMounted(() => {
  void load();
});
</script>

<template>
  <div class="mall-after-sale-page">
    <div class="inner">
      <header class="head">
        <div class="head-titles">
          <h2 class="page-title">售后记录</h2>
          <p class="page-subtitle">退款与退货退款申请的处理进度</p>
        </div>
        <el-button size="small" @click="router.push({ name: 'mall-orders' })">我的订单</el-button>
      </header>

      <el-tabs v-model="activeTab" class="status-tabs">
        <el-tab-pane v-for="tab in TABS" :key="tab.name" :label="tab.label" :name="tab.name" />
      </el-tabs>

      <StateLoading v-if="loading" :rows="4" />
      <StateError v-else-if="failed" description="售后记录加载失败" @retry="load" />
      <StateEmpty v-else-if="!items.length" description="暂无售后记录" />
      <template v-else>
        <ul class="record-list">
          <li v-for="item in items" :key="item.id" class="record-card">
            <div class="record-head">
              <a class="record-no" @click="openDetail(item.id)">{{ item.afterSaleNo }}</a>
              <span class="record-status" :class="`status-${item.status}`">
                {{ TYPE_LABELS[item.type] ?? '—' }} · {{ STATUS_LABELS[item.status] ?? '未知' }}
              </span>
            </div>
            <p class="record-reason ellipsis-2">{{ item.reason }}</p>
            <div class="record-meta">
              <span>
                订单
                <a @click="router.push({ name: 'mall-order-detail', params: { id: item.orderId } })">
                  {{ item.orderNo }}
                </a>
              </span>
              <span class="record-amount">{{ formatPrice(item.refundAmount) }}</span>
            </div>
            <p v-if="item.adminRemark" class="record-remark">平台回复：{{ item.adminRemark }}</p>
            <div class="record-foot">
              <span class="record-time">申请于 {{ formatTime(item.createdAt) }}</span>
              <div class="record-actions">
                <el-button size="small" @click="openDetail(item.id)">查看详情</el-button>
                <el-button
                  v-if="item.status === MallAfterSaleStatuses.Pending"
                  size="small"
                  :loading="cancelingId === item.id"
                  @click="cancelItem(item)"
                >
                  撤销申请
                </el-button>
              </div>
            </div>
          </li>
        </ul>
        <div v-if="hasMore" class="load-more">
          <el-button :loading="loadingMore" @click="loadMore">加载更多</el-button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.mall-after-sale-page {
  height: 100%;
  overflow: auto;
  background: var(--bg-app);
}

.inner {
  display: flex;
  flex-direction: column;
  gap: 14px;
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 24px 32px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.status-tabs :deep(.el-tabs__header) {
  margin-bottom: 0;
}

.record-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.record-card {
  padding: 14px 16px;
  border: 1px solid var(--border-line);
  border-radius: 10px;
  background: var(--bg-panel);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.record-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.record-no {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}

.record-no:hover {
  color: var(--el-color-primary);
}

.record-status {
  font-size: 12px;
  font-weight: 600;
}

.status-0 {
  color: var(--el-color-warning);
}

.status-1 {
  color: var(--el-color-primary);
}

.status-2,
.status-4 {
  color: var(--text-placeholder);
}

.status-3 {
  color: var(--el-color-success);
}

.record-reason {
  margin: 0;
  font-size: 13px;
  color: var(--text-regular);
  line-height: 1.6;
}

.record-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--text-secondary);
}

.record-meta a {
  color: var(--text-secondary);
  cursor: pointer;
}

.record-meta a:hover {
  color: var(--el-color-primary);
}

.record-amount {
  font-size: 14px;
  font-weight: 700;
  color: var(--el-color-danger);
}

.record-remark {
  margin: 0;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--bg-panel-subtle);
  font-size: 12px;
  color: var(--text-regular);
}

.record-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.record-time {
  font-size: 11px;
  color: var(--text-placeholder);
}

.record-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 4px 0;
}
</style>
