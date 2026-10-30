<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">用品管理</h2>
        <p class="page-desc">办公用品台账、领用发放与库存流水</p>
      </div>
    </div>

    <el-tabs v-model="tab" @tab-change="onTabChange">
      <el-tab-pane label="用品台账" name="supplies">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="query.keyword" placeholder="编码 / 名称" clearable style="width: 180px" @keyup.enter="loadSupplies" />
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px">
                <el-option label="启用" :value="true" />
                <el-option label="停用" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadSupplies">查询</el-button>
              <el-button type="success" @click="openForm()">新增用品</el-button>
            </el-form-item>
          </el-form>
          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-supplies-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="supplies" v-loading="loading" border>
            <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="140" />
            <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="160" />
            <el-table-column v-if="isColVisible('unit')" prop="unit" label="单位" width="80" align="center" />
            <el-table-column v-if="isColVisible('balanceQty')" prop="balanceQty" label="当前库存" width="110" align="right" />
            <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="(row as OaSupplyRow).enabled ? 'success' : 'info'" effect="light">{{ (row as OaSupplyRow).enabled ? '启用' : '停用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openForm(row as OaSupplyRow)">编辑</el-button>
                <el-button v-if="(row as OaSupplyRow).enabled" v-permission="'oa.supply.stock-in'" link type="success" @click="openReceive(row as OaSupplyRow)">补库存</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="loadError" @retry="loadSupplies" />
              <EmptyState v-else :description="query.keyword ? '没有找到符合条件的用品' : '还没有用品，先新增一个再补库存。'" />
            </template>
          </el-table>
          <PaginationBar
            :page-index="query.pageIndex ?? 1"
            :page-size="query.pageSize ?? 20"
            :total="supplyTotal"
            @change="handleSupplyPageChange"
            @refresh="loadSupplies"
          />
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="领用申请发放" name="requests">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="reqQuery.keyword" placeholder="申请单号 / 事由" clearable style="width: 180px" @keyup.enter="loadRequests" />
            </el-form-item>
            <el-form-item label="审批状态">
              <el-select v-model="reqQuery.status" clearable placeholder="全部" style="width: 130px">
                <el-option v-for="(item, key) in OA_REQUEST_STATUS" :key="key" :label="item.text" :value="Number(key)" />
              </el-select>
            </el-form-item>
            <el-form-item label="执行状态">
              <el-select v-model="reqQuery.executionStatus" clearable placeholder="全部" style="width: 130px">
                <el-option label="待发放" value="PENDING" />
                <el-option label="已发放" value="ISSUED" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadRequests">查询</el-button>
            </el-form-item>
          </el-form>
          <el-table :data="requests" v-loading="reqLoading" border>
            <el-table-column prop="requestNo" label="申请单号" width="160" />
            <el-table-column prop="applicantName" label="申请人" width="100" />
            <el-table-column prop="purpose" label="事由" min-width="160" show-overflow-tooltip />
            <el-table-column label="审批状态" width="100">
              <template #default="{ row }">
                <el-tag :type="requestStatusTag((row as OaSupplyRequestRow).status)" effect="light">{{ requestStatusText((row as OaSupplyRequestRow).status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="执行状态" width="100">
              <template #default="{ row }">
                <el-tag :type="(row as OaSupplyRequestRow).executionStatus === 'ISSUED' ? 'success' : 'warning'" effect="light">{{ (row as OaSupplyRequestRow).executionStatus === 'ISSUED' ? '已发放' : '待发放' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="发放时间" width="170">
              <template #default="{ row }">{{ (row as OaSupplyRequestRow).issuedAt ? fmtDateTime((row as OaSupplyRequestRow).issuedAt!) : '—' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDetail(row as OaSupplyRequestRow)">明细</el-button>
                <el-button v-if="(row as OaSupplyRequestRow).status === 2 && (row as OaSupplyRequestRow).executionStatus === 'PENDING'" v-permission="'oa.supply.issue'" link type="success" @click="openIssue(row as OaSupplyRequestRow)">发放</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="reqError" @retry="loadRequests" />
              <EmptyState v-else :description="reqQuery.keyword ? '没有找到符合条件的领用申请' : '还没有领用申请。'" />
            </template>
          </el-table>
          <PaginationBar
              :page-index="reqQuery.pageIndex ?? 1"
              :page-size="reqQuery.pageSize ?? 20"
              :total="reqTotal"
              @change="handlePageChange"
              @refresh="loadRequests"
            />
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="库存流水" name="flows">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="用品">
              <el-select v-model="flowQuery.supplyId" clearable filterable remote :remote-method="searchSupplies" placeholder="搜索用品" style="width: 200px">
                <el-option v-for="item in flowSupplyOptions" :key="item.id" :label="`${item.code} / ${item.name}`" :value="item.id" />
              </el-select>
            </el-form-item>
            <el-form-item label="方向">
              <el-select v-model="flowQuery.direction" clearable placeholder="全部" style="width: 120px">
                <el-option label="入库" value="IN" />
                <el-option label="发放" value="OUT" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadFlows">查询</el-button>
            </el-form-item>
          </el-form>
          <el-table :data="flows" v-loading="flowLoading" border>
            <el-table-column prop="supplyCode" label="用品编码" width="140" />
            <el-table-column prop="supplyName" label="用品名称" min-width="150" />
            <el-table-column label="方向" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="(row as OaSupplyFlowRow).direction === 'IN' ? 'success' : 'warning'" effect="light">{{ (row as OaSupplyFlowRow).direction === 'IN' ? '入库' : '发放' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="quantity" label="数量" width="110" align="right" />
            <el-table-column prop="balanceAfter" label="结存" width="110" align="right" />
            <el-table-column prop="occurredAt" label="发生时间" width="170">
              <template #default="{ row }">{{ fmtDateTime((row as OaSupplyFlowRow).occurredAt) }}</template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="flowError" @retry="loadFlows" />
              <EmptyState v-else description="所选条件下还没有出入库流水。" />
            </template>
          </el-table>
          <PaginationBar
              :page-index="flowQuery.pageIndex ?? 1"
              :page-size="flowQuery.pageSize ?? 20"
              :total="flowTotal"
              @change="handleFlowsPageChange"
              @refresh="loadFlows"
            />
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑用品' : '新增用品'" width="480px">
      <el-form label-width="90px">
        <el-form-item label="编码" required><el-input v-model="form.code" maxlength="50" /></el-form-item>
        <el-form-item label="名称" required><el-input v-model="form.name" maxlength="150" /></el-form-item>
        <el-form-item label="单位" required><el-input v-model="form.unit" maxlength="20" style="width: 160px" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="receiveVisible" title="补库存" width="420px">
      <el-form label-width="100px">
        <el-form-item label="入库数量" required><el-input-number v-model="receiveForm.quantity" :min="0.0001" :precision="4" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="receiveVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitReceive">入库</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="领用申请明细" width="640px">
      <el-descriptions v-if="detail" :column="2" border size="small" style="margin-bottom: 12px">
        <el-descriptions-item label="申请单号">{{ detail.requestNo }}</el-descriptions-item>
        <el-descriptions-item label="申请人">{{ detail.applicantName }}</el-descriptions-item>
        <el-descriptions-item label="事由" :span="2">{{ detail.purpose }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items ?? []" border size="small">
        <el-table-column prop="supplyCode" label="用品编码" width="130" />
        <el-table-column prop="supplyName" label="用品名称" min-width="140" />
        <el-table-column prop="unit" label="单位" width="70" align="center" />
        <el-table-column prop="quantity" label="申请数量" width="100" align="right" />
        <el-table-column prop="issuedQuantity" label="已发放" width="100" align="right" />
        <template #empty>
          <EmptyState description="该申请没有明细行。" />
        </template>
      </el-table>
    </el-dialog>

    <el-dialog v-model="issueVisible" title="发放登记" width="640px">
      <el-alert type="warning" :closable="false" show-icon title="实际发放必须覆盖全部申请明细，数量不得超过审批申请数量" style="margin-bottom: 12px" />
      <el-table :data="issueItems" border size="small">
        <el-table-column prop="supplyCode" label="用品编码" width="130" />
        <el-table-column prop="supplyName" label="用品名称" min-width="140" />
        <el-table-column prop="unit" label="单位" width="70" align="center" />
        <el-table-column prop="quantity" label="申请数量" width="100" align="right" />
        <el-table-column label="本次发放" width="150">
          <template #default="{ row }">
            <el-input-number v-model="(row as IssueRow).quantity" :min="0.0001" :max="(row as IssueRow).applyQty" :precision="4" size="small" />
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="还没有可发放的申请明细。" />
        </template>
      </el-table>
      <template #footer>
        <el-button @click="issueVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitIssue">确认发放</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getSuppliesApi, saveSupplyApi, receiveSupplyApi,
  getSupplyRequestsApi, getSupplyRequestApi, issueSupplyRequestApi, getSupplyFlowsApi,
  OA_REQUEST_STATUS, requestStatusText, requestStatusTag, newCommandId,
  type OaSupplyRow, type OaSupplyQuery, type OaSupplyRequestRow, type OaSupplyRequestQuery,
  type OaSupplyFlowRow, type OaSupplyFlowQuery, type IssueOaSupplyRequestItemInput
} from '@/api/oa-admin'
import { fmtDateTime } from '@/views/erp/purchase/shared'

interface IssueRow extends OaSupplyRequestItemLike { applyQty: number; quantity: number }
interface OaSupplyRequestItemLike { requestItemId: string; supplyCode: string; supplyName: string; unit: string }

const tab = ref('supplies')
const loading = ref(false)
const loadError = ref(false)
const reqLoading = ref(false)
const reqError = ref(false)
const flowLoading = ref(false)
const flowError = ref(false)
const saving = ref(false)

const query = reactive<OaSupplyQuery>({ pageIndex: 1, pageSize: 20 })
const supplies = ref<OaSupplyRow[]>([])
const supplyTotal = ref(0)

const reqQuery = reactive<OaSupplyRequestQuery>({ pageIndex: 1, pageSize: 20 })
const requests = ref<OaSupplyRequestRow[]>([])
const reqTotal = ref(0)

const flowQuery = reactive<OaSupplyFlowQuery>({ pageIndex: 1, pageSize: 20 })
const flows = ref<OaSupplyFlowRow[]>([])
const flowTotal = ref(0)
const flowSupplyOptions = ref<OaSupplyRow[]>([])

const formVisible = ref(false)
const form = reactive({ id: null as string | null, code: '', name: '', unit: '', enabled: true, expectedRevision: 0 })

const receiveVisible = ref(false)
const receiveTarget = ref<OaSupplyRow | null>(null)
const receiveForm = reactive({ quantity: 1 })

const detailVisible = ref(false)
const detail = ref<OaSupplyRequestRow | null>(null)

const issueVisible = ref(false)
const issueTarget = ref<OaSupplyRequestRow | null>(null)
const issueItems = ref<IssueRow[]>([])

function handleSupplyPageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadSupplies()
}

async function loadSupplies() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSuppliesApi(query)
    supplies.value = result.items
    supplyTotal.value = result.totalCount
  } catch {
    loadError.value = true
    supplies.value = []
    supplyTotal.value = 0
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  reqQuery.pageIndex = page.pageIndex
  reqQuery.pageSize = page.pageSize
  loadRequests()
}

async function loadRequests() {
  reqLoading.value = true
  reqError.value = false
  try {
    const result = await getSupplyRequestsApi(reqQuery)
    requests.value = result.items
    reqTotal.value = result.totalCount
  } catch {
    reqError.value = true
    requests.value = []
    reqTotal.value = 0
  } finally {
    reqLoading.value = false
  }
}

function handleFlowsPageChange(page: { pageIndex: number; pageSize: number }) {
  flowQuery.pageIndex = page.pageIndex
  flowQuery.pageSize = page.pageSize
  loadFlows()
}

async function loadFlows() {
  flowLoading.value = true
  flowError.value = false
  try {
    const result = await getSupplyFlowsApi(flowQuery)
    flows.value = result.items
    flowTotal.value = result.totalCount
  } catch {
    flowError.value = true
    flows.value = []
    flowTotal.value = 0
  } finally {
    flowLoading.value = false
  }
}

function searchSupplies(keyword: string) {
  if (!keyword) return
  getSuppliesApi({ keyword, pageIndex: 1, pageSize: 50 }).then(result => {
    flowSupplyOptions.value = result.items
  }).catch(() => {
    flowSupplyOptions.value = []
  })
}

function onTabChange(name: string | number) {
  if (name === 'flows' && flowSupplyOptions.value.length === 0) {
    getSuppliesApi({ pageIndex: 1, pageSize: 50 }).then(result => {
      flowSupplyOptions.value = result.items
    }).catch(() => {
      flowSupplyOptions.value = []
    })
  }
}

function openForm(row?: OaSupplyRow) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.unit = row?.unit ?? ''
  form.enabled = row?.enabled ?? true
  form.expectedRevision = row?.revision ?? 0
  formVisible.value = true
}

async function save() {
  if (!form.code.trim() || !form.name.trim() || !form.unit.trim()) { ElMessage.warning('编码、名称和单位不能为空'); return }
  saving.value = true
  try {
    await saveSupplyApi({ ...form })
    ElMessage.success('用品已保存')
    formVisible.value = false
    await loadSupplies()
  } finally {
    saving.value = false
  }
}

function openReceive(row: OaSupplyRow) {
  receiveTarget.value = row
  receiveForm.quantity = 1
  receiveVisible.value = true
}

async function submitReceive() {
  const target = receiveTarget.value
  if (!target) return
  if (receiveForm.quantity <= 0) { ElMessage.warning('入库数量必须大于零'); return }
  saving.value = true
  try {
    await receiveSupplyApi(target.id, { quantity: receiveForm.quantity, commandId: newCommandId(), expectedRevision: target.revision })
    ElMessage.success('入库完成')
    receiveVisible.value = false
    await loadSupplies()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: OaSupplyRequestRow) {
  detail.value = await getSupplyRequestApi(row.id)
  detailVisible.value = true
}

async function openIssue(row: OaSupplyRequestRow) {
  const full = await getSupplyRequestApi(row.id)
  issueTarget.value = full
  issueItems.value = full.items.map(item => ({
    requestItemId: item.id,
    supplyCode: item.supplyCode,
    supplyName: item.supplyName,
    unit: item.unit,
    applyQty: item.quantity,
    quantity: item.quantity
  }))
  issueVisible.value = true
}

async function submitIssue() {
  const target = issueTarget.value
  if (!target) return
  const items: IssueOaSupplyRequestItemInput[] = issueItems.value.map(item => ({ requestItemId: item.requestItemId, quantity: item.quantity }))
  saving.value = true
  try {
    await issueSupplyRequestApi(target.id, { commandId: newCommandId(), expectedRevision: target.revision, items })
    ElMessage.success('发放完成')
    issueVisible.value = false
    await loadRequests()
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'unit', label: '单位', visible: true },
  { prop: 'balanceQty', label: '当前库存', visible: true },
  { prop: '状态', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadSupplies()
  loadRequests()
})
</script>
