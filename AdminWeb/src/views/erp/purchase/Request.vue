<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>采购请购</h2>
        <p>请购单录入、来源与提审</p>
      </div>
      <el-button type="primary" @click="openCreate">新增请购单</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="单号 / 关键字" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(item, key) in requestStatusOptions" :key="key" :label="item" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="erp-purchase-Request" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('documentNo')" prop="documentNo" label="请购单号" width="180" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)" size="small">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('项目')" label="项目" min-width="180">
        <template #default="{ row }">{{ row.projectName ? `${row.projectName}（${row.projectNo}）` : '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('revision')" prop="revision" label="版本" width="70" align="center" />
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openEdit(row as ErpDocumentRow)">编辑</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="warning" @click="submit(row as ErpDocumentRow)">提审</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无请购单" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑请购单' : '新增请购单'" width="960px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="项目">
              <el-select v-model="form.projectId" clearable filterable remote reserve-keyword style="width: 100%"
                :remote-method="searchProjectOptions" :loading="projectSearching">
                <el-option v-for="item in projects" :key="item.id" :label="optionLabel(projects, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="申请部门">
              <el-select v-model="form.departmentId" clearable filterable style="width: 100%">
                <el-option v-for="item in departments" :key="item.id" :label="optionLabel(departments, item.id)" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="行日期填充">
              <el-date-picker v-model="form.headerDate" type="date" value-format="YYYY-MM-DD" placeholder="批量填充未填的行日期" style="width: 100%" @change="applyHeaderDate" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="请购原因" prop="reason">
          <el-input v-model="form.reason" type="textarea" :rows="2" maxlength="1000" show-word-limit />
        </el-form-item>
      </el-form>

      <div class="lines-toolbar">
        <span class="lines-title">请购明细</span>
        <el-button size="small" @click="addLine">加一行</el-button>
      </div>
      <el-table :data="form.items" border max-height="320">
        <el-table-column label="物料" min-width="220">
          <template #default="{ row }">
            <el-select v-model="row.materialId" filterable remote reserve-keyword placeholder="选择物料" size="small"
              :remote-method="searchMaterialOptions" :loading="materialSearching">
              <el-option v-for="item in materials" :key="item.id" :label="optionLabel(materials, item.id)" :value="item.id" />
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
        <el-table-column label="备注" min-width="160">
          <template #default="{ row }">
            <el-input v-model="row.remark" maxlength="500" size="small" />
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
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getPurchaseRequestsApi, getPurchaseRequestApi, savePurchaseRequestApi, submitPurchaseRequestApi,
  getProjectOptionsApi, getMaterialOptionsApi, loadDepartmentOptions,
  type ErpDocumentQuery, type ErpDocumentRow, type SavePurchaseRequestInput, type MasterOption
} from '@/api/procurement'
import { statusText, statusTag, fmtDateTime, optionLabel, cleanQuery } from './shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const requestStatusOptions: Record<string, string> = {
  DRAFT: '草稿', PENDING_APPROVAL: '待审批', RETURNED: '已退回', APPROVED: '已批准', REJECTED: '已驳回'
}

const route = useRoute()
const query = reactive<ErpDocumentQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: typeof route.query.keyword === 'string' ? route.query.keyword : '',
  status: typeof route.query.status === 'string' ? route.query.status : ''
})
const items = ref<ErpDocumentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const projects = ref<MasterOption[]>([])
const departments = ref<MasterOption[]>([])
const materials = ref<MasterOption[]>([])
const projectSearching = ref(false)
const materialSearching = ref(false)

interface RequestForm extends SavePurchaseRequestInput {
  headerDate?: string | null
}

const form = reactive<RequestForm>(emptyForm())

function emptyForm(): RequestForm {
  return { id: null, revision: null, projectId: null, departmentId: null, reason: '', headerDate: null, items: [] }
}

const rules: FormRules = {
  reason: [{ required: true, message: '请填写请购原因', trigger: 'blur' }]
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
    const result = await getPurchaseRequestsApi(cleanQuery(query))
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

/** 表头需求日期只作为批量填充：变更时覆盖所有未单独改过的行日期 */
function applyHeaderDate() {
  if (!form.headerDate) return
  form.items.forEach(item => { item.requiredDate = item.requiredDate || form.headerDate! })
}

function addLine() {
  form.items.push({ materialId: '', quantity: 1, requiredDate: form.headerDate || '', remark: null })
}

function mergeOptions(current: MasterOption[], incoming: MasterOption[], selectedIds: string[]): MasterOption[] {
  const keep = current.filter(item => selectedIds.includes(item.id))
  return Array.from(new Map([...keep, ...incoming].map(item => [item.id, item])).values())
}

async function searchProjectOptions(keyword = '') {
  projectSearching.value = true
  try {
    const result = await getProjectOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    projects.value = mergeOptions(projects.value, result.items, form.projectId ? [form.projectId] : [])
  } finally { projectSearching.value = false }
}

async function searchMaterialOptions(keyword = '') {
  materialSearching.value = true
  try {
    const result = await getMaterialOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword || undefined })
    const selected = form.items.map(item => item.materialId).filter(Boolean)
    materials.value = mergeOptions(materials.value, result.items, selected)
  } finally { materialSearching.value = false }
}

function openCreate() {
  Object.assign(form, emptyForm(), { items: [] })
  Promise.all([searchProjectOptions(), searchMaterialOptions()])
  dialogVisible.value = true
}

async function openEdit(row: ErpDocumentRow) {
  try {
    const detail = await getPurchaseRequestApi(row.id)
    Object.assign(form, emptyForm(), {
      id: detail.id,
      revision: detail.revision,
      projectId: detail.projectId,
      departmentId: detail.departmentId,
      reason: detail.reason,
      items: detail.items.map(item => ({
        materialId: item.materialId,
        quantity: item.quantity,
        requiredDate: item.requiredDate ? item.requiredDate.slice(0, 10) : '',
        remark: item.remark
      }))
    })
    if (detail.projectId && !projects.value.some(item => item.id === detail.projectId))
      projects.value.unshift({ id: detail.projectId, code: detail.projectNo, name: detail.projectName || detail.projectId })
    if (detail.departmentId && !departments.value.some(item => item.id === detail.departmentId))
      departments.value.unshift({ id: detail.departmentId, name: detail.departmentName || detail.departmentId })
    const existingMaterials = detail.items
      .filter(item => !materials.value.some(option => option.id === item.materialId))
      .map(item => ({ id: item.materialId, name: item.materialName || item.materialId, specification: item.specification }))
    materials.value = [...existingMaterials, ...materials.value]
    dialogVisible.value = true
  } catch {
    // 详情失败提示已由请求层统一弹出
  }
}

function validateLines(): string | null {
  if (!form.items.length) return '请购明细至少一行'
  for (let i = 0; i < form.items.length; i++) {
    const item = form.items[i]
    if (!item.materialId) return `第 ${i + 1} 行未选择物料`
    if (!(item.quantity > 0)) return `第 ${i + 1} 行数量必须大于 0`
    if (!item.requiredDate) return `第 ${i + 1} 行需求日期必填`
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
    await savePurchaseRequestApi({
      id: form.id,
      revision: form.revision,
      projectId: form.projectId || null,
      departmentId: form.departmentId || null,
      reason: form.reason.trim(),
      items: form.items
    })
    dialogVisible.value = false
    ElMessage.success('请购单已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function submit(row: ErpDocumentRow) {
  try {
    await ElMessageBox.confirm(`确认提交请购单「${row.documentNo}」进入审批？`, '提审', { type: 'warning' })
  } catch { return }
  await submitPurchaseRequestApi(row.id, row.revision)
  ElMessage.success('请购单已提交审批')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'documentNo', label: '请购单号', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '项目', label: '项目', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
  { prop: 'revision', label: '版本', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadDepartmentOptions().then(result => { departments.value = result }).catch(() => { departments.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
</style>
