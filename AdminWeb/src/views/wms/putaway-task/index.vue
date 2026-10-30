<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">待上架任务</h2>
        <p class="page-desc">已确认收货单中尚未上架完的数量；执行上架在工作端进行，此处只读</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="仓库">
          <el-select
            v-model="query.warehouseId"
            clearable
            filterable
            placeholder="全部仓库"
            style="width: 200px"
            @change="searchTasks"
          >
            <el-option v-for="item in warehouses" :key="item.id" :label="warehouseLabel(item)" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="收货单号 / 物料编码 / 名称"
            clearable
            style="width: 220px"
            @keyup.enter="searchTasks"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchTasks">查询</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="tasks" v-loading="loading" border>
        <el-table-column prop="receiptNo" label="收货单号" width="150" show-overflow-tooltip />
        <el-table-column label="收货日期" width="110">
          <template #default="{ row }">{{ fmtDate((row as WmsPutawayTask).receiptDate) }}</template>
        </el-table-column>
        <el-table-column prop="warehouseName" label="仓库" min-width="140" show-overflow-tooltip />
        <el-table-column label="行号" width="70" align="center">
          <template #default="{ row }">{{ (row as WmsPutawayTask).lineNo }}</template>
        </el-table-column>
        <el-table-column prop="materialCode" label="物料编码" width="130" show-overflow-tooltip />
        <el-table-column prop="materialName" label="物料名称" min-width="150" show-overflow-tooltip />
        <el-table-column label="规格" min-width="120" show-overflow-tooltip>
          <template #default="{ row }">{{ (row as WmsPutawayTask).materialSpecification || '—' }}</template>
        </el-table-column>
        <el-table-column label="已收货" width="100" align="right">
          <template #default="{ row }">{{ (row as WmsPutawayTask).acceptedQty }}</template>
        </el-table-column>
        <el-table-column label="已上架" width="100" align="right">
          <template #default="{ row }">{{ (row as WmsPutawayTask).stockedQty }}</template>
        </el-table-column>
        <el-table-column label="待上架" width="100" align="right">
          <template #default="{ row }">
            <span class="pending-qty">{{ (row as WmsPutawayTask).pendingQty }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row as WmsPutawayTask)">详情</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadTasks" />
          <EmptyState
            v-else
            :description="query.warehouseId || query.keyword ? '没有找到符合条件的待上架任务' : '当前没有待上架任务，收货单确认后会出现。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadTasks"
      />
    </el-card>

    <el-drawer v-model="detailVisible" title="待上架任务详情" size="640px">
      <el-skeleton v-if="detailLoading && !taskDetail" :rows="6" animated />
      <ErrorState
        v-else-if="!taskDetail && detailNotFound"
        :show-retry="false"
        description="这条待上架任务已不在列表，可能已完成上架或收货单已变化。"
      />
      <ErrorState v-else-if="!taskDetail" description="任务详情加载失败" @retry="reloadDetail" />
      <div v-else v-loading="detailLoading">
        <el-descriptions :column="1" border>
          <el-descriptions-item label="收货单号">{{ taskDetail.receiptNo }}</el-descriptions-item>
          <el-descriptions-item label="收货日期">{{ fmtDate(taskDetail.receiptDate) }}</el-descriptions-item>
          <el-descriptions-item label="仓库">{{ taskDetail.warehouseName }}（{{ taskDetail.warehouseCode }}）</el-descriptions-item>
          <el-descriptions-item label="行号">{{ taskDetail.lineNo }}</el-descriptions-item>
          <el-descriptions-item label="物料">{{ taskDetail.materialName }}（{{ taskDetail.materialCode }}）</el-descriptions-item>
          <el-descriptions-item label="规格">{{ taskDetail.materialSpecification || '—' }}</el-descriptions-item>
          <el-descriptions-item label="数量">
            已收货 {{ taskDetail.acceptedQty }}，已上架 {{ taskDetail.stockedQty }}，
            <span class="pending-qty">待上架 {{ taskDetail.pendingQty }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <div class="section-header">
          <span class="section-title">上架草稿</span>
          <span class="section-subtitle">由工作端保存，管理端只读</span>
        </div>
        <template v-if="taskDetail.draft">
          <el-descriptions :column="1" border>
            <el-descriptions-item label="目标库位">{{ taskDetail.draft.targetLocationName }}（{{ taskDetail.draft.targetLocationCode }}）</el-descriptions-item>
            <el-descriptions-item label="上架数量">{{ taskDetail.draft.quantity }}</el-descriptions-item>
            <el-descriptions-item label="备注">{{ taskDetail.draft.note || '—' }}</el-descriptions-item>
            <el-descriptions-item label="更新时间">{{ fmtDateTime(taskDetail.draft.updatedAt) }}</el-descriptions-item>
          </el-descriptions>
        </template>
        <EmptyState v-else description="工作端还没有保存这条任务的上架草稿。" />

        <div class="section-header">
          <span class="section-title">建议库位</span>
          <span class="section-subtitle">该仓库当前启用的库位</span>
        </div>
        <el-table v-if="taskDetail.suggestedLocations.length > 0" :data="taskDetail.suggestedLocations" border size="small">
          <el-table-column prop="zoneCode" label="库区" width="110" />
          <el-table-column prop="code" label="库位编码" width="140" />
          <el-table-column prop="name" label="库位名称" min-width="140" show-overflow-tooltip />
          <el-table-column label="容量" width="100" align="right">
            <template #default="{ row }">{{ (row as WmsLocationOption).capacity ?? '—' }}</template>
          </el-table-column>
        </el-table>
        <EmptyState v-else description="该仓库还没有启用中的库位，请先在库位管理中维护。" />
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { fmtDate, fmtDateTime } from '@/views/erp/purchase/shared'
import {
  getWmsWarehouseOptionsApi, getWmsPutawayTasksApi, getWmsPutawayTaskApi,
  type WmsLocationOption, type WmsPutawayTask, type WmsPutawayTaskDetail,
  type WmsPutawayTaskQuery, type WmsWarehouseOption
} from '@/api/wms'

const query = reactive<WmsPutawayTaskQuery>({ pageIndex: 1, pageSize: 20 })
const tasks = ref<WmsPutawayTask[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const warehouses = ref<WmsWarehouseOption[]>([])

const detailVisible = ref(false)
const detailLoading = ref(false)
const detailNotFound = ref(false)
const taskDetail = ref<WmsPutawayTaskDetail | null>(null)
let detailTicket = 0
let activeTaskId = ''

function warehouseLabel(item: WmsWarehouseOption): string {
  return item.enabled ? `${item.name}（${item.code}）` : `${item.name}（${item.code}，停用）`
}

function searchTasks() {
  query.pageIndex = 1
  loadTasks()
}

async function loadTasks() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getWmsPutawayTasksApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      warehouseId: query.warehouseId || undefined,
      keyword: query.keyword?.trim() || undefined
    })
    tasks.value = result.items
    total.value = result.totalCount
  } catch {
    tasks.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadTasks()
}

function openDetail(row: WmsPutawayTask) {
  activeTaskId = row.id
  taskDetail.value = null
  detailNotFound.value = false
  detailVisible.value = true
  reloadDetail()
}

async function reloadDetail() {
  const taskId = activeTaskId
  if (!taskId) return
  const ticket = ++detailTicket
  detailLoading.value = true
  try {
    const result = await getWmsPutawayTaskApi(taskId)
    if (ticket !== detailTicket) return
    taskDetail.value = result
  } catch (error) {
    if (ticket !== detailTicket) return
    taskDetail.value = null
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      detailNotFound.value = true
    }
  } finally {
    if (ticket === detailTicket) detailLoading.value = false
  }
}

onMounted(() => {
  getWmsWarehouseOptionsApi().then(options => {
    warehouses.value = options
  }).catch(() => {
    warehouses.value = []
  })
  loadTasks()
})
</script>

<style scoped>
.pending-qty {
  font-weight: 600;
  color: var(--el-color-warning);
}

.section-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 20px 0 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.section-subtitle {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
