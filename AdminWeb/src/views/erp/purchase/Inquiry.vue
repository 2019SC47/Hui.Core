<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>询价单</h2>
        <p>向已批准请购分配来源并发布询价</p>
      </div>
      <el-button type="primary" @click="openCreate">新增询价单</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="单号 / 标题" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(item, key) in inquiryStatusOptions" :key="key" :label="item" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="documentNo" label="询价单号" width="180" />
      <el-table-column label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="项目" min-width="180">
        <template #default="{ row }">{{ optionLabel(candidates.projects, row.projectId) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="120" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openEdit(row as ErpDocumentRow)">编辑</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="publish(row as ErpDocumentRow)">发布</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无询价单" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑询价单' : '新增询价单'" width="1020px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="10">
            <el-form-item label="标题" prop="title">
              <el-input v-model="form.title" maxlength="200" />
            </el-form-item>
          </el-col>
          <el-col :span="7">
            <el-form-item label="项目">
              <el-select v-model="form.projectId" clearable filterable style="width: 100%">
                <el-option v-for="item in candidates.projects" :key="item.id" :label="optionLabel(candidates.projects, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="7">
            <el-form-item label="报价截止">
              <el-date-picker v-model="form.quoteDeadlineAt" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">询价明细（来源分配只取已批准请购的可用数量）</span>
        <el-button size="small" @click="addLine">加一行</el-button>
      </div>
      <el-table :data="form.items" border max-height="340">
        <el-table-column label="物料" min-width="200">
          <template #default="{ row }">
            <el-select v-model="row.materialId" filterable placeholder="选择物料" size="small" @change="row.requestAllocations = []">
              <el-option v-for="item in candidates.materials" :key="item.id" :label="optionLabel(candidates.materials, item.id)" :value="item.id" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="数量" width="160">
          <template #default="{ row }">
            <el-input-number v-model="row.quantity" :min="0.0001" :precision="4" size="small" controls-position="right" style="width: 140px" />
          </template>
        </el-table-column>
        <el-table-column label="需求日期" width="150">
          <template #default="{ row }">
            <el-date-picker v-model="row.requiredDate" type="date" value-format="YYYY-MM-DD" size="small" style="width: 130px" />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="140">
          <template #default="{ row }">
            <el-input v-model="row.remark" maxlength="500" size="small" />
          </template>
        </el-table-column>
        <el-table-column label="请购来源" width="110" align="center">
          <template #default="{ row, $index }">
            <el-button link type="primary" size="small" :disabled="!row.materialId" @click="openAllocation(row as InquiryItem, $index)">
              {{ row.requestAllocations.length ? `${row.requestAllocations.length} 项` : '分配' }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="70" align="center">
          <template #default="{ $index }">
            <el-button link type="danger" size="small" @click="form.items.splice($index, 1)">删</el-button>
          </template>
        </el-table-column>
      </el-table>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <AllocationEditor
      v-model:visible="allocationVisible"
      :title="allocationTitle"
      :candidates="allocationCandidates"
      :existing="allocationExisting"
      :line-quantity="allocationQuantity"
      @confirm="applyAllocation"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getInquiriesApi, getInquiryApi, saveInquiryApi, publishInquiryApi, getRequestSourceCandidatesApi,
  loadMasterCandidates, type ErpDocumentQuery, type ErpDocumentRow, type SaveInquiryInput,
  type InquiryItem, type RequestSourceCandidate, type RequestAllocationInput, type MasterCandidates
} from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from './shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import AllocationEditor from './AllocationEditor.vue'

const inquiryStatusOptions: Record<string, string> = {
  DRAFT: '草稿', PUBLISHED: '已发布', CLOSED: '已关闭', CANCELED: '已取消'
}

const query = reactive<ErpDocumentQuery>({ pageIndex: 1, pageSize: 20, keyword: '', status: '' })
const items = ref<ErpDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const candidates = reactive<MasterCandidates>({ projects: [], departments: [], materials: [], suppliers: [], currencies: [] })

const form = reactive<SaveInquiryInput>(emptyForm())

function emptyForm(): SaveInquiryInput {
  return { id: null, projectId: null, title: '', quoteDeadlineAt: null, items: [] }
}

const rules: FormRules = {
  title: [{ required: true, message: '请填写询价标题', trigger: 'blur' }]
}

// 来源分配弹窗状态
const allocationVisible = ref(false)
const allocationTitle = ref('')
const allocationCandidates = ref<RequestSourceCandidate[]>([])
const allocationExisting = ref<RequestAllocationInput[]>([])
const allocationQuantity = ref(0)
let allocationTarget: InquiryItem | null = null

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getInquiriesApi(cleanQuery(query))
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

function search() { query.pageIndex = 1; loadData() }
function resetQuery() {
  query.keyword = ''
  query.status = ''
  search()
}

function addLine() {
  form.items.push({ materialId: '', quantity: 1, requiredDate: null, remark: null, requestAllocations: [] })
}

async function openAllocation(row: InquiryItem, index: number) {
  try {
    const candidates_ = await getRequestSourceCandidatesApi(row.materialId)
    allocationCandidates.value = candidates_
    allocationExisting.value = row.requestAllocations
    allocationQuantity.value = row.quantity
    allocationTarget = form.items[index]
    allocationTitle.value = `请购来源分配 · ${optionLabel(candidates.materials, row.materialId)}`
    allocationVisible.value = true
  } catch {
    // 候选加载失败提示已由请求层弹出
  }
}

function applyAllocation(allocations: RequestAllocationInput[]) {
  if (allocationTarget) allocationTarget.requestAllocations = allocations
}

function openCreate() {
  Object.assign(form, emptyForm(), { items: [] })
  dialogVisible.value = true
}

async function openEdit(row: ErpDocumentRow) {
  try {
    const detail = await getInquiryApi(row.id)
    Object.assign(form, emptyForm(), {
      id: detail.id,
      projectId: detail.projectId,
      title: detail.title,
      quoteDeadlineAt: detail.quoteDeadlineAt,
      items: detail.items.map(item => ({
        materialId: item.materialId,
        quantity: item.quantity,
        requiredDate: item.requiredDate ? item.requiredDate.slice(0, 10) : null,
        remark: item.remark,
        requestAllocations: item.requestAllocations || []
      }))
    })
    dialogVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '询价明细至少一行'
  for (let i = 0; i < form.items.length; i++) {
    const item = form.items[i]
    if (!item.materialId) return `第 ${i + 1} 行未选择物料`
    if (!(item.quantity > 0)) return `第 ${i + 1} 行数量必须大于 0`
    const allocated = item.requestAllocations.reduce((sum, alloc) => sum + alloc.quantity, 0)
    if (allocated > 0 && allocated !== item.quantity) return `第 ${i + 1} 行来源分配合计与数量不一致`
  }
  return null
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  const lineError = validateLines()
  if (lineError) {
    ElMessage.warning(lineError)
    return
  }
  saving.value = true
  try {
    await saveInquiryApi({
      id: form.id,
      projectId: form.projectId || null,
      title: form.title.trim(),
      quoteDeadlineAt: form.quoteDeadlineAt || null,
      items: form.items
    })
    dialogVisible.value = false
    ElMessage.success('询价单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function publish(row: ErpDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认发布询价单「${row.documentNo}」？发布后可接收供应商报价。`, '发布', { type: 'warning' })
  } catch { return }
  await publishInquiryApi(row.id)
  ElMessage.success('询价单已发布')
  await loadData()
}

onMounted(async () => {
  loadMasterCandidates().then(result => Object.assign(candidates, result))
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
</style>
