<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>预算管理</h2>
        <p>按项目与年度维护预算版本，管理额度池、业务占用与只追加执行流水</p>
      </div>
      <div class="header-actions">
        <el-button :disabled="!items.length" @click="handleExport">导出</el-button>
        <GridColumnSetting grid-key="erp-budget" :columns="columns" @change="columns = $event" />
        <el-button type="primary" @click="handleCreate">新建预算</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.projectId" placeholder="全部项目" clearable filterable remote reserve-keyword
        :remote-method="searchProjectOptions" :loading="projectSearching" style="width: 220px" @change="search">
        <el-option v-for="item in projectOptions" :key="item.id" :label="optionLabel(projectOptions, item.id)" :value="item.id" />
      </el-select>
      <el-select v-model="query.year" placeholder="全部年度" clearable style="width: 130px" @change="search">
        <el-option v-for="year in yearOptions" :key="year" :label="String(year)" :value="year" />
      </el-select>
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(meta, key) in BUDGET_STATUS" :key="key" :label="meta.text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <GridTable :loading="loading" :columns="columns" :data="items" border>
      <template #documentNo="{ row }">
        <span class="doc-no">{{ row.documentNo }}</span>
      </template>
      <template #projectName="{ row }">{{ row.projectName || '—' }}</template>
      <template #approvedAmount="{ row }">{{ money(row.approvedAmount) }}</template>
      <template #reservedAmount="{ row }">{{ money(row.reservedAmount) }}</template>
      <template #executedAmount="{ row }">{{ money(row.executedAmount) }}</template>
      <template #availableAmount="{ row }">
        <span class="amount-strong">{{ money(row.availableAmount) }}</span>
      </template>
      <template #status="{ row }">
        <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
      </template>
      <template #createdAt="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      <template #append>
        <el-table-column label="操作" width="230" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row as ErpBudgetRow)">详情</el-button>
            <el-button v-if="row.status === 'DRAFT'" link type="primary" size="small" @click="handleEdit(row as ErpBudgetRow)">编辑</el-button>
            <el-button v-if="row.status === 'DRAFT'" link type="success" size="small" @click="handlePublish(row as ErpBudgetRow)">发布</el-button>
            <el-button v-if="row.status === 'PUBLISHED'" link type="warning" size="small" @click="handleClose(row as ErpBudgetRow)">关闭</el-button>
          </template>
        </el-table-column>
      </template>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无预算数据" />
      </template>
    </GridTable>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <!-- 新建 / 编辑预算 -->
    <el-dialog v-model="formVisible" :title="form.id ? '编辑预算' : '新建预算'" width="820px" :close-on-click-modal="false">
      <el-form label-width="90px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="项目">
              <el-select v-model="form.projectId" placeholder="可选" clearable filterable remote reserve-keyword
                :remote-method="searchProjectOptions" :loading="projectSearching" :disabled="!!form.id" style="width: 100%">
                <el-option v-for="item in projectOptions" :key="item.id" :label="optionLabel(projectOptions, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="年度" required>
              <el-select v-model="form.year" :disabled="!!form.id" style="width: 100%">
                <el-option v-for="year in yearOptions" :key="year" :label="String(year)" :value="year" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="币种" required>
              <el-select v-model="form.currencyCode" filterable style="width: 100%">
                <el-option v-for="item in currencies" :key="item.id" :label="optionLabel(currencies, item.id)" :value="item.code || item.name" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="单据日期">
          <el-date-picker v-model="form.documentDate" type="date" value-format="YYYY-MM-DD" style="width: 220px" />
        </el-form-item>

        <el-divider content-position="left">额度行</el-divider>
        <el-table :data="form.lines" border size="small">
          <el-table-column type="index" label="#" width="50" align="center" />
          <el-table-column label="预算科目" min-width="180">
            <template #default="{ row }">
              <el-input v-model="row.subjectCode" maxlength="50" placeholder="科目编码" />
            </template>
          </el-table-column>
          <el-table-column label="预算期间" width="150">
            <template #default="{ row }">
              <el-select v-model="row.period" filterable allow-create style="width: 100%">
                <el-option v-for="item in PERIOD_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="批复金额" width="180">
            <template #default="{ row }">
              <el-input-number v-model="row.approvedAmount" :min="0" :precision="2" :controls="false" style="width: 100%" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="70" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" size="small" :disabled="form.lines.length <= 1" @click="form.lines.splice($index, 1)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-button class="add-line" link type="primary" @click="addLine">+ 添加额度行</el-button>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSubmit">保存草稿</el-button>
      </template>
    </el-dialog>

    <!-- 预算详情 -->
    <el-drawer v-model="detailVisible" title="预算详情" size="60%">
      <template v-if="detail">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="预算单号">{{ detail.documentNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusTag(detail.status)" size="small">{{ statusText(detail.status) }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="项目">{{ detail.projectName || '—' }}</el-descriptions-item>
          <el-descriptions-item label="年度 / 版本">{{ detail.year }} / V{{ detail.versionNo }}</el-descriptions-item>
          <el-descriptions-item label="币种">{{ detail.currencyCode }}</el-descriptions-item>
          <el-descriptions-item label="单据日期">{{ fmtDate(detail.documentDate) }}</el-descriptions-item>
          <el-descriptions-item label="批复额度">{{ money(detail.approvedAmount) }}</el-descriptions-item>
          <el-descriptions-item label="可用额度">
            <span class="amount-strong">{{ money(detail.availableAmount) }}</span>
          </el-descriptions-item>
          <el-descriptions-item label="已占用">{{ money(detail.reservedAmount) }}</el-descriptions-item>
          <el-descriptions-item label="已执行">{{ money(detail.executedAmount) }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ fmtDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="发布时间">{{ fmtDateTime(detail.publishedAt) }}</el-descriptions-item>
        </el-descriptions>

        <div class="section-title">额度行</div>
        <el-table :data="detail.lines" border size="small">
          <el-table-column prop="lineNo" label="#" width="50" align="center" />
          <el-table-column prop="subjectCode" label="预算科目" min-width="150" />
          <el-table-column prop="period" label="期间" width="110" align="center" />
          <el-table-column label="批复额度" width="130" align="right">
            <template #default="{ row }">{{ money(row.approvedAmount) }}</template>
          </el-table-column>
          <el-table-column label="已占用" width="120" align="right">
            <template #default="{ row }">{{ money(row.reservedAmount) }}</template>
          </el-table-column>
          <el-table-column label="已执行" width="120" align="right">
            <template #default="{ row }">{{ money(row.executedAmount) }}</template>
          </el-table-column>
          <el-table-column label="可用额度" width="130" align="right">
            <template #default="{ row }">
              <span class="amount-strong">{{ money(row.availableAmount) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="210" align="center">
            <template #default="{ row }">
              <el-button v-if="detail.status === 'PUBLISHED'" link type="primary" size="small" @click="openReserve(row as ErpBudgetLine)">占用</el-button>
              <el-button link type="primary" size="small" @click="openCommitments(row as ErpBudgetLine)">占用明细</el-button>
              <el-button link type="primary" size="small" @click="openFlows(row as ErpBudgetLine)">流水</el-button>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </el-drawer>

    <!-- 业务占用 -->
    <el-dialog v-model="reserveVisible" title="登记业务占用" width="480px" :close-on-click-modal="false">
      <el-form label-width="90px">
        <el-form-item label="业务类型" required>
          <el-select v-model="reserveForm.bizType" filterable allow-create style="width: 100%">
            <el-option v-for="item in BIZ_TYPE_OPTIONS" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="业务项 ID" required>
          <el-input v-model="reserveForm.bizItemId" placeholder="来源单据明细项的 UUID" />
        </el-form-item>
        <el-form-item label="占用金额" required>
          <el-input-number v-model="reserveForm.amount" :min="0.01" :max="reserveLine?.availableAmount" :precision="2" :controls="false" style="width: 100%" />
        </el-form-item>
        <p v-if="reserveLine" class="hint">额度行「{{ reserveLine.subjectCode }} / {{ reserveLine.period }}」可用 {{ money(reserveLine.availableAmount) }}</p>
      </el-form>
      <template #footer>
        <el-button @click="reserveVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleReserve">确认占用</el-button>
      </template>
    </el-dialog>

    <!-- 占用明细 -->
    <el-dialog v-model="commitmentsVisible" title="占用明细" width="880px">
      <div class="toolbar">
        <el-select v-model="commitmentQuery.status" placeholder="全部状态" clearable style="width: 130px" @change="loadCommitments">
          <el-option v-for="(meta, key) in COMMITMENT_STATUS" :key="key" :label="meta.text" :value="key" />
        </el-select>
        <el-input v-model="commitmentQuery.bizType" placeholder="业务类型" clearable style="width: 160px" @keyup.enter="loadCommitments" />
        <el-button @click="loadCommitments">查询</el-button>
      </div>
      <el-table v-loading="commitmentsLoading" :data="commitments" border size="small">
        <el-table-column prop="bizType" label="业务类型" width="130" />
        <el-table-column prop="bizItemId" label="业务项" min-width="180" show-overflow-tooltip />
        <el-table-column label="占用金额" width="120" align="right">
          <template #default="{ row }">{{ money(row.amount) }}</template>
        </el-table-column>
        <el-table-column label="已执行" width="110" align="right">
          <template #default="{ row }">{{ money(row.executedAmount) }}</template>
        </el-table-column>
        <el-table-column label="已释放" width="110" align="right">
          <template #default="{ row }">{{ money(row.releasedAmount) }}</template>
        </el-table-column>
        <el-table-column label="剩余" width="110" align="right">
          <template #default="{ row }">{{ money(row.remainingAmount) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="commitmentStatusTag(row.status)">{{ commitmentStatusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" align="center" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'HELD'">
              <el-button link type="success" size="small" @click="openCommitmentAction('execute', row as ErpBudgetCommitmentRow)">执行</el-button>
              <el-button link type="warning" size="small" @click="openCommitmentAction('release', row as ErpBudgetCommitmentRow)">释放</el-button>
              <el-button link type="primary" size="small" @click="openCommitmentAction('adjust', row as ErpBudgetCommitmentRow)">调整</el-button>
            </template>
            <span v-else class="text-muted">已结清</span>
          </template>
        </el-table-column>
      </el-table>
      <PaginationBar
              :page-index="commitmentQuery.pageIndex ?? 1"
              :page-size="commitmentQuery.pageSize ?? 20"
              :total="commitmentTotal"
              @change="handlePageChange"
              @refresh="loadCommitments"
            />
    </el-dialog>

    <!-- 执行 / 释放 / 调整 -->
    <el-dialog v-model="actionVisible" :title="actionTitle" width="440px" :close-on-click-modal="false">
      <el-form label-width="90px">
        <el-form-item :label="actionMode === 'adjust' ? '调整增减' : '金额'" required>
          <el-input-number v-model="actionAmount" :precision="2" :controls="false" style="width: 100%" />
        </el-form-item>
        <p v-if="actionMode === 'adjust'" class="hint">正数增加占用，负数减少占用；调整后占用金额不能小于已执行与已释放之和</p>
        <p v-else-if="actionRow" class="hint">占用剩余 {{ money(actionRow.remainingAmount) }}</p>
      </el-form>
      <template #footer>
        <el-button @click="actionVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleCommitmentAction">确认</el-button>
      </template>
    </el-dialog>

    <!-- 执行流水 -->
    <el-dialog v-model="flowsVisible" title="预算流水" width="760px">
      <div class="toolbar">
        <el-select v-model="flowQuery.eventType" placeholder="全部事件" clearable style="width: 140px" @change="loadFlows">
          <el-option v-for="(label, key) in FLOW_EVENT" :key="key" :label="label" :value="key" />
        </el-select>
        <el-button @click="loadFlows">查询</el-button>
      </div>
      <el-table v-loading="flowsLoading" :data="flows" border size="small">
        <el-table-column label="发生时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.occurredAt) }}</template>
        </el-table-column>
        <el-table-column label="事件" width="90" align="center">
          <template #default="{ row }">{{ FLOW_EVENT[row.eventType] || row.eventType }}</template>
        </el-table-column>
        <el-table-column label="金额" width="130" align="right">
          <template #default="{ row }">{{ money(row.amount) }}</template>
        </el-table-column>
        <el-table-column prop="commitmentId" label="占用" min-width="180" show-overflow-tooltip />
        <el-table-column prop="commandId" label="命令 ID" min-width="180" show-overflow-tooltip />
      </el-table>
      <PaginationBar
              :page-index="flowQuery.pageIndex ?? 1"
              :page-size="flowQuery.pageSize ?? 20"
              :total="flowTotal"
              @change="handleFlowsPageChange"
              @refresh="loadFlows"
            />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { formatAmount as money } from '@/utils/format'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getBudgetsApi,
  getBudgetApi,
  saveBudgetApi,
  publishBudgetApi,
  closeBudgetApi,
  reserveBudgetApi,
  getBudgetCommitmentsApi,
  getBudgetFlowsApi,
  executeBudgetCommitmentApi,
  releaseBudgetCommitmentApi,
  adjustBudgetCommitmentApi,
  type ErpBudgetQuery,
  type ErpBudgetRow,
  type ErpBudgetLine,
  type ErpBudgetCommitmentQuery,
  type ErpBudgetCommitmentRow,
  type ErpBudgetFlowQuery,
  type ErpBudgetFlowRow
} from '@/api/erp-budget'
import { getProjectOptionsApi, loadCurrencyOptions, type MasterOption } from '@/api/procurement'
import { fmtDate, fmtDateTime, optionLabel, cleanQuery, statusText, statusTag } from '../purchase/shared'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import GridTable from '@/components/common/GridTable.vue'
import GridColumnSetting from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { exportToCsv } from '@/utils/export'

type TagType = 'success' | 'warning' | 'info' | 'danger' | 'primary'

const BUDGET_STATUS: Record<string, { text: string; tag: TagType }> = {
  DRAFT: { text: '草稿', tag: 'warning' },
  PUBLISHED: { text: '已发布', tag: 'success' },
  CLOSED: { text: '已关闭', tag: 'info' }
}
const COMMITMENT_STATUS: Record<string, { text: string; tag: TagType }> = {
  HELD: { text: '占用中', tag: 'warning' },
  CLOSED: { text: '已结清', tag: 'info' }
}
const FLOW_EVENT: Record<string, string> = { RESERVE: '占用', ADJUST: '调整', EXECUTE: '执行', RELEASE: '释放' }
const PERIOD_OPTIONS = [
  { value: 'ANNUAL', label: '年度' },
  { value: 'QUARTERLY', label: '季度' },
  { value: 'MONTHLY', label: '月度' }
]
const BIZ_TYPE_OPTIONS = [
  { value: 'PO', label: '采购订单' },
  { value: 'CONTRACT', label: '合同' },
  { value: 'PAYMENT_REQUEST', label: '付款申请' },
  { value: 'DELIVERY', label: '发货单' }
]

const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 7 }, (_, index) => currentYear - 3 + index)

const query = reactive<ErpBudgetQuery>({ pageIndex: 1, pageSize: 20, projectId: undefined, year: undefined, status: '' })
const items = ref<ErpBudgetRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const projectOptions = ref<MasterOption[]>([])
const currencies = ref<MasterOption[]>([])
const projectSearching = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'documentNo', label: '预算单号', visible: true, minWidth: 150 },
  { prop: 'projectName', label: '项目', visible: true, minWidth: 160, showOverflowTooltip: true },
  { prop: 'year', label: '年度', visible: true, width: 80, align: 'center' },
  { prop: 'versionNo', label: '版本', visible: true, width: 70, align: 'center' },
  { prop: 'currencyCode', label: '币种', visible: true, width: 80, align: 'center' },
  { prop: 'approvedAmount', label: '批复额度', visible: true, width: 140, align: 'right' },
  { prop: 'reservedAmount', label: '已占用', visible: true, width: 130, align: 'right' },
  { prop: 'executedAmount', label: '已执行', visible: true, width: 130, align: 'right' },
  { prop: 'availableAmount', label: '可用额度', visible: true, width: 140, align: 'right' },
  { prop: 'status', label: '状态', visible: true, width: 100, align: 'center' },
  { prop: 'createdAt', label: '创建时间', visible: true, width: 165, align: 'center' }
])

// 新建 / 编辑
const formVisible = ref(false)
const form = reactive<{
  id: string | null
  projectId: string | null
  year: number
  currencyCode: string
  documentDate: string
  expectedRevision: number
  lines: { subjectCode: string; period: string; approvedAmount: number }[]
}>({ id: null, projectId: null, year: currentYear, currencyCode: 'CNY', documentDate: '', expectedRevision: 0, lines: [] })

// 详情
const detailVisible = ref(false)
const detail = ref<ErpBudgetRow | null>(null)

// 业务占用
const reserveVisible = ref(false)
const reserveLine = ref<ErpBudgetLine | null>(null)
const reserveForm = reactive({ bizType: 'PO', bizItemId: '', amount: 0 })

// 占用明细
const commitmentsVisible = ref(false)
const commitments = ref<ErpBudgetCommitmentRow[]>([])
const commitmentTotal = ref(0)
const commitmentsLoading = ref(false)
const commitmentQuery = reactive<ErpBudgetCommitmentQuery>({ pageIndex: 1, pageSize: 10, bizType: undefined, status: '' })
let activeCommitmentLine: ErpBudgetLine | null = null

// 执行 / 释放 / 调整
const actionVisible = ref(false)
const actionMode = ref<'execute' | 'release' | 'adjust'>('execute')
const actionRow = ref<ErpBudgetCommitmentRow | null>(null)
const actionAmount = ref(0)
const actionTitle = computed(() => ({ execute: '执行占用', release: '释放占用', adjust: '调整占用' }[actionMode.value]))

// 流水
const flowsVisible = ref(false)
const flows = ref<ErpBudgetFlowRow[]>([])
const flowTotal = ref(0)
const flowsLoading = ref(false)
const flowQuery = reactive<ErpBudgetFlowQuery>({ pageIndex: 1, pageSize: 10, eventType: '' })

function commitmentStatusText(status: string): string {
  return COMMITMENT_STATUS[status]?.text || status
}

function commitmentStatusTag(status: string): TagType {
  return COMMITMENT_STATUS[status]?.tag || 'info'
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getBudgetsApi(cleanQuery(query))
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageIndex = 1
  loadData()
}

function resetQuery() {
  query.projectId = undefined
  query.year = undefined
  query.status = ''
  search()
}

async function searchProjectOptions(keyword = '') {
  projectSearching.value = true
  try {
    const result = await getProjectOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selectedIds = [query.projectId, form.projectId].filter((id): id is string => !!id)
    const keep = projectOptions.value.filter(item => selectedIds.includes(item.id))
    projectOptions.value = Array.from(new Map([...keep, ...result.items].map(item => [item.id, item])).values())
  } finally { projectSearching.value = false }
}

function handleExport() {
  exportToCsv(items.value, [
    { label: '预算单号', prop: 'documentNo' },
    { label: '项目', prop: 'projectName' },
    { label: '年度', prop: 'year' },
    { label: '版本', prop: 'versionNo' },
    { label: '币种', prop: 'currencyCode' },
    { label: '批复额度', prop: 'approvedAmount' },
    { label: '已占用', prop: 'reservedAmount' },
    { label: '已执行', prop: 'executedAmount' },
    { label: '可用额度', prop: 'availableAmount' },
    { label: '状态', prop: 'status', formatter: value => statusText(String(value)) },
    { label: '创建时间', prop: 'createdAt', formatter: value => fmtDateTime(value ? String(value) : null) }
  ], 'ERP预算')
  ElMessage.success('预算已导出')
}

function addLine() {
  form.lines.push({ subjectCode: '', period: 'ANNUAL', approvedAmount: 0 })
}

function handleCreate() {
  form.id = null
  form.projectId = null
  form.year = currentYear
  form.currencyCode = currencies.value[0]?.code || 'CNY'
  form.documentDate = new Date().toISOString().slice(0, 10)
  form.expectedRevision = 0
  form.lines = [{ subjectCode: '', period: 'ANNUAL', approvedAmount: 0 }]
  formVisible.value = true
}

async function handleEdit(row: ErpBudgetRow) {
  try {
    const loaded = await getBudgetApi(row.id)
    form.id = loaded.id
    form.projectId = loaded.projectId ?? null
    form.year = loaded.year
    form.currencyCode = loaded.currencyCode
    form.documentDate = loaded.documentDate
    form.expectedRevision = loaded.revision
    form.lines = loaded.lines.map(line => ({ subjectCode: line.subjectCode, period: line.period, approvedAmount: line.approvedAmount }))
    if (loaded.projectId && !projectOptions.value.some(item => item.id === loaded.projectId))
      projectOptions.value.unshift({ id: loaded.projectId, code: loaded.projectNo, name: loaded.projectName || loaded.projectId })
    if (!form.lines.length) addLine()
    formVisible.value = true
  } catch {
    ElMessage.error('读取预算详情失败')
  }
}

async function handleSubmit() {
  if (!form.lines.length) {
    ElMessage.warning('至少需要一条额度行')
    return
  }
  if (form.lines.some(line => !line.subjectCode.trim())) {
    ElMessage.warning('预算科目不能为空')
    return
  }
  if (!form.documentDate) {
    ElMessage.warning('请选择单据日期')
    return
  }
  const dup = new Set<string>()
  for (const line of form.lines) {
    const key = `${line.subjectCode}__${line.period}`
    if (dup.has(key)) {
      ElMessage.warning('同一预算科目和期间只能出现一次')
      return
    }
    dup.add(key)
  }
  saving.value = true
  try {
    await saveBudgetApi({
      id: form.id,
      projectId: form.projectId || null,
      year: form.year,
      currencyCode: form.currencyCode,
      documentDate: form.documentDate,
      expectedRevision: form.expectedRevision,
      lines: form.lines.map(line => ({ subjectCode: line.subjectCode.trim(), period: line.period, approvedAmount: line.approvedAmount }))
    })
    ElMessage.success('预算草稿已保存')
    formVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

async function handlePublish(row: ErpBudgetRow) {
  await ElMessageBox.confirm(`发布后将冻结额度行，确认发布「${row.documentNo}」？`, '发布预算', { type: 'warning' })
  await publishBudgetApi(row.id, row.revision)
  ElMessage.success('预算已发布')
  await loadData()
}

async function handleClose(row: ErpBudgetRow) {
  await ElMessageBox.confirm(`关闭后不可再占用，且要求无未结清占用。确认关闭「${row.documentNo}」？`, '关闭预算', { type: 'warning' })
  await closeBudgetApi(row.id, row.revision)
  ElMessage.success('预算已关闭')
  await loadData()
}

async function openDetail(row: ErpBudgetRow) {
  try {
    detail.value = await getBudgetApi(row.id)
    detailVisible.value = true
  } catch {
    ElMessage.error('读取预算详情失败')
  }
}

async function reloadDetail() {
  if (!detail.value) return
  detail.value = await getBudgetApi(detail.value.id)
}

function openReserve(line: ErpBudgetLine) {
  reserveLine.value = line
  reserveForm.bizType = 'PO'
  reserveForm.bizItemId = ''
  reserveForm.amount = line.availableAmount
  reserveVisible.value = true
}

async function handleReserve() {
  if (!reserveLine.value) return
  if (!reserveForm.bizType.trim() || !reserveForm.bizItemId.trim()) {
    ElMessage.warning('业务类型与业务项必填')
    return
  }
  if (!crypto.randomUUID) {
    ElMessage.error('当前浏览器不支持安全随机数')
    return
  }
  saving.value = true
  try {
    await reserveBudgetApi(reserveLine.value.id, {
      commandId: crypto.randomUUID(),
      bizType: reserveForm.bizType.trim(),
      bizItemId: reserveForm.bizItemId.trim(),
      amount: reserveForm.amount
    })
    ElMessage.success('业务占用已登记')
    reserveVisible.value = false
    await Promise.all([reloadDetail(), loadData()])
  } finally {
    saving.value = false
  }
}

function openCommitments(line: ErpBudgetLine) {
  activeCommitmentLine = line
  commitmentQuery.pageIndex = 1
  commitmentQuery.status = ''
  commitmentQuery.bizType = undefined
  commitmentsVisible.value = true
  loadCommitments()
}

async function loadCommitments() {
  if (!activeCommitmentLine) return
  commitmentsLoading.value = true
  try {
    const result = await getBudgetCommitmentsApi(activeCommitmentLine.id, cleanQuery(commitmentQuery))
    commitments.value = result.items
    commitmentTotal.value = result.totalCount
  } catch {
    commitments.value = []
    commitmentTotal.value = 0
  } finally {
    commitmentsLoading.value = false
  }
}

function openCommitmentAction(mode: 'execute' | 'release' | 'adjust', row: ErpBudgetCommitmentRow) {
  actionMode.value = mode
  actionRow.value = row
  actionAmount.value = mode === 'adjust' ? 0 : row.remainingAmount
  actionVisible.value = true
}

async function handleCommitmentAction() {
  if (!actionRow.value) return
  const commandId = crypto.randomUUID()
  saving.value = true
  try {
    if (actionMode.value === 'adjust') {
      await adjustBudgetCommitmentApi(actionRow.value.id, { commandId, deltaAmount: actionAmount.value })
    } else if (actionMode.value === 'execute') {
      await executeBudgetCommitmentApi(actionRow.value.id, { commandId, amount: actionAmount.value })
    } else {
      await releaseBudgetCommitmentApi(actionRow.value.id, { commandId, amount: actionAmount.value })
    }
    ElMessage.success(actionMode.value === 'adjust' ? '预算占用已调整'
      : actionMode.value === 'execute' ? '预算占用已执行' : '预算占用已释放')
    actionVisible.value = false
    await Promise.all([loadCommitments(), reloadDetail(), loadData()])
  } finally {
    saving.value = false
  }
}

function openFlows(line: ErpBudgetLine) {
  activeCommitmentLine = line
  flowQuery.pageIndex = 1
  flowQuery.eventType = ''
  flowsVisible.value = true
  loadFlows()
}

function handleFlowsPageChange(page: { pageIndex: number; pageSize: number }) {
  flowQuery.pageIndex = page.pageIndex
  flowQuery.pageSize = page.pageSize
  loadFlows()
}

async function loadFlows() {
  if (!activeCommitmentLine) return
  flowsLoading.value = true
  try {
    const result = await getBudgetFlowsApi(activeCommitmentLine.id, cleanQuery(flowQuery))
    flows.value = result.items
    flowTotal.value = result.totalCount
  } catch {
    flows.value = []
    flowTotal.value = 0
  } finally {
    flowsLoading.value = false
  }
}

onMounted(async () => {
  currencies.value = await loadCurrencyOptions().catch(() => [])
  searchProjectOptions()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; flex-wrap: wrap; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.header-actions { display: flex; gap: 8px; }
.amount-strong { font-weight: 600; }
.doc-no { font-family: var(--el-font-family-mono, monospace); }
.add-line { margin-top: 8px; }
.section-title { margin: 18px 0 10px; font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
.hint { margin: 0; font-size: 12px; color: var(--el-text-color-secondary); }
</style>