<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ApiError, errorMessage } from '../api/client'
import {
  getPutawayTaskApi,
  getPutawayTasksApi,
  getWarehouseOptionsApi,
  type WmsPutawayTask,
  type WmsPutawayTaskDetail,
  type WmsWarehouseOption
} from '../api/wms'

const warehouses = ref<WmsWarehouseOption[]>([])
const warehouseError = ref('')
const filters = reactive({ warehouseId: '', keyword: '' })
const rows = ref<WmsPutawayTask[]>([])
const total = ref(0)
const pageIndex = ref(1)
const pageSize = ref(20)
const loading = ref(false)
const loadError = ref('')
const forbidden = ref(false)

const drawerVisible = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detail = ref<WmsPutawayTaskDetail | null>(null)

const hasFilters = computed(() => Boolean(filters.warehouseId || filters.keyword.trim()))
const emptyDescription = computed(() =>
  hasFilters.value ? '没有找到符合条件的待上架任务，可清除筛选后查看全部' : '当前没有待上架任务；收货确认后才会出现在这里')

function warehouseLabel(option: WmsWarehouseOption): string {
  return `${option.code} ${option.name}${option.enabled ? '' : '（已停用）'}`
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('zh-CN')
}

function formatDateTime(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleString('zh-CN', { hour12: false })
}

async function loadWarehouses(): Promise<void> {
  warehouseError.value = ''
  try {
    warehouses.value = await getWarehouseOptionsApi()
  } catch (error) {
    warehouseError.value = errorMessage(error)
  }
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = ''
  forbidden.value = false
  try {
    const result = await getPutawayTasksApi({
      warehouseId: filters.warehouseId || undefined,
      keyword: filters.keyword.trim() || undefined,
      pageIndex: pageIndex.value,
      pageSize: pageSize.value
    })
    rows.value = result.items
    total.value = result.totalCount
  } catch (error) {
    forbidden.value = error instanceof ApiError && error.isForbidden
    loadError.value = errorMessage(error)
  } finally {
    loading.value = false
  }
}

function search(): void {
  pageIndex.value = 1
  load()
}

function reset(): void {
  filters.warehouseId = ''
  filters.keyword = ''
  search()
}

function changePage(value: number): void {
  pageIndex.value = value
  load()
}

async function openDetail(row: WmsPutawayTask): Promise<void> {
  drawerVisible.value = true
  detail.value = null
  detailError.value = ''
  detailLoading.value = true
  try {
    detail.value = await getPutawayTaskApi(row.id)
  } catch (error) {
    detailError.value = errorMessage(error)
  } finally {
    detailLoading.value = false
  }
}

onMounted(async () => {
  await loadWarehouses()
  await load()
})
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">待上架任务</h1>
        <p class="page-desc">来自 ERP 已确认收货单的未上架行。执行上架在工作端，本页只查询。</p>
      </div>
    </div>

    <el-alert
      class="rule-alert"
      type="info"
      :closable="false"
      show-icon
      title="待上架数量 = 合格收货数量 - 已上架数量。正式上架与库存入账规则尚未开放。"
    />

    <div class="panel filter-panel">
      <div class="filter-bar">
        <el-select v-model="filters.warehouseId" placeholder="全部仓库" clearable @change="search">
          <el-option v-for="option in warehouses" :key="option.id" :label="warehouseLabel(option)" :value="option.id" />
        </el-select>
        <el-input v-model="filters.keyword" placeholder="收货单号、物料编码或名称" clearable @keyup.enter="search" />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button v-if="hasFilters" @click="reset">清除筛选</el-button>
      </div>
      <el-alert
        v-if="warehouseError"
        class="warehouse-alert"
        type="warning"
        :closable="false"
        show-icon
        :title="`仓库列表暂时无法加载：${warehouseError}`"
      />
    </div>

    <div v-if="loadError" class="panel error-panel">
      <el-result
        :icon="forbidden ? 'warning' : 'error'"
        :title="forbidden ? '没有查看待上架任务的权限' : '待上架任务加载失败'"
        :sub-title="forbidden ? '请联系管理员分配 wms.manage 权限后再访问。' : loadError"
      >
        <template #extra>
          <el-button v-if="!forbidden" @click="load">重试</el-button>
        </template>
      </el-result>
    </div>

    <div v-else class="panel table-wrap">
      <el-table v-loading="loading" :data="rows" border empty-text=" ">
        <el-table-column prop="receiptNo" label="收货单号" min-width="170" show-overflow-tooltip />
        <el-table-column label="收货日期" width="120">
          <template #default="{ row }">
            <span class="num">{{ formatDate(row.receiptDate) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="仓库" min-width="170">
          <template #default="{ row }">
            <div>{{ row.warehouseCode }}</div>
            <div class="cell-muted">{{ row.warehouseName }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="lineNo" label="行号" width="72" align="right" />
        <el-table-column label="物料" min-width="210">
          <template #default="{ row }">
            <div>{{ row.materialCode }} {{ row.materialName }}</div>
            <div class="cell-muted">{{ row.materialSpecification || '—' }}</div>
          </template>
        </el-table-column>
        <el-table-column label="待上架" width="110" align="right">
          <template #default="{ row }">
            <span class="num pending-qty">{{ row.pendingQty }}</span>
          </template>
        </el-table-column>
        <el-table-column label="已上架 / 合格" width="130" align="right">
          <template #default="{ row }">
            <span class="num cell-muted">{{ row.stockedQty }} / {{ row.acceptedQty }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default>
            <el-tag type="warning" effect="plain">待上架</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">查看</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty :description="emptyDescription">
            <el-button v-if="hasFilters" @click="reset">清除筛选</el-button>
          </el-empty>
        </template>
      </el-table>
      <div v-if="total > 0" class="pager">
        <el-pagination
          layout="total, prev, pager, next"
          :total="total"
          :page-size="pageSize"
          :current-page="pageIndex"
          @current-change="changePage"
        />
      </div>
    </div>

    <el-drawer v-model="drawerVisible" :title="detail ? `待上架：${detail.receiptNo}` : '待上架详情'" size="520px">
      <div v-if="detailLoading" v-loading="detailLoading" class="drawer-loading" />
      <el-result v-else-if="detailError" icon="error" title="详情加载失败" :sub-title="detailError">
        <template #extra>
          <el-button @click="drawerVisible = false">关闭</el-button>
        </template>
      </el-result>
      <div v-else-if="detail">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="收货单号">{{ detail.receiptNo }}</el-descriptions-item>
          <el-descriptions-item label="收货日期">{{ formatDate(detail.receiptDate) }}</el-descriptions-item>
          <el-descriptions-item label="仓库">{{ detail.warehouseCode }} {{ detail.warehouseName }}</el-descriptions-item>
          <el-descriptions-item label="行号">{{ detail.lineNo }}</el-descriptions-item>
          <el-descriptions-item label="物料编码">{{ detail.materialCode }}</el-descriptions-item>
          <el-descriptions-item label="物料名称">{{ detail.materialName }}</el-descriptions-item>
          <el-descriptions-item label="规格">{{ detail.materialSpecification || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">待上架</el-descriptions-item>
          <el-descriptions-item label="合格数量"><span class="num">{{ detail.acceptedQty }}</span></el-descriptions-item>
          <el-descriptions-item label="已上架"><span class="num">{{ detail.stockedQty }}</span></el-descriptions-item>
          <el-descriptions-item label="待上架数量">
            <span class="num pending-qty">{{ detail.pendingQty }}</span>
          </el-descriptions-item>
        </el-descriptions>

        <h3 class="section-title">建议库位</h3>
        <el-table v-if="detail.suggestedLocations.length" :data="detail.suggestedLocations" size="small" border>
          <el-table-column prop="zoneCode" label="库区" width="80" />
          <el-table-column prop="code" label="编码" width="120" />
          <el-table-column prop="name" label="名称" min-width="120" show-overflow-tooltip />
          <el-table-column label="容量" width="90" align="right">
            <template #default="{ row }">
              <span class="num">{{ row.capacity ?? '—' }}</span>
            </template>
          </el-table-column>
        </el-table>
        <el-empty v-else description="该仓库没有启用的库位，请先在库位管理中创建或启用" :image-size="72" />

        <h3 class="section-title">上架草稿</h3>
        <div v-if="detail.draft" class="draft-block">
          <div class="draft-line">
            <span class="draft-label">目标库位</span>
            <span>{{ detail.draft.targetLocationCode }} {{ detail.draft.targetLocationName }}</span>
          </div>
          <div class="draft-line">
            <span class="draft-label">数量</span>
            <span class="num">{{ detail.draft.quantity }}</span>
          </div>
          <div class="draft-line">
            <span class="draft-label">备注</span>
            <span>{{ detail.draft.note || '—' }}</span>
          </div>
          <div class="draft-line">
            <span class="draft-label">更新时间</span>
            <span class="num">{{ formatDateTime(detail.draft.updatedAt) }}</span>
          </div>
          <el-tag type="info" effect="plain">草稿未入账</el-tag>
        </div>
        <p v-else class="drawer-empty-text">工作端尚未保存上架草稿。</p>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 16px; }
.rule-alert { margin-bottom: 16px; }
.filter-panel { padding-bottom: 16px; }
.warehouse-alert { margin-top: 12px; }
.error-panel { margin-top: 16px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.cell-muted { color: var(--wms-muted); font-size: 12px; }
.pending-qty { font-weight: 600; color: var(--wms-primary); }
.drawer-loading { height: 200px; }
.section-title { margin: 24px 0 12px; font-size: 15px; font-weight: 600; }
.draft-block { border: 1px solid var(--wms-line); border-radius: var(--wms-radius); padding: 12px 16px; }
.draft-line { display: flex; gap: 12px; margin-bottom: 8px; }
.draft-label { width: 72px; color: var(--wms-muted); font-size: 13px; }
.drawer-empty-text { color: var(--wms-muted); font-size: 13px; }
</style>
