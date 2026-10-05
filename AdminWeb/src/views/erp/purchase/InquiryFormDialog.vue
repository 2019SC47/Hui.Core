<template>
  <el-dialog :model-value="visible" :title="inquiryId ? '编辑询价单' : '新增询价单'" width="1020px"
    :close-on-click-modal="false" destroy-on-close @update:model-value="handleVisibleChange" @opened="handleOpened">
    <el-form ref="formRef" :model="form" :rules="rules" label-width="90px">
      <el-row :gutter="16">
        <el-col :span="10">
          <el-form-item label="标题" prop="title">
            <el-input v-model="form.title" maxlength="200" placeholder="询价标题" />
          </el-form-item>
        </el-col>
        <el-col :span="7">
          <el-form-item label="项目">
            <el-select v-model="form.projectId" clearable filterable remote reserve-keyword style="width: 100%"
              :remote-method="searchProjectOptions" :loading="projectSearching">
              <el-option v-for="item in projects" :key="item.id" :label="optionLabel(projects, item.id)" :value="item.id" />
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
          <el-select v-model="row.materialId" filterable remote reserve-keyword placeholder="选择物料" size="small"
            :remote-method="searchMaterialOptions" :loading="materialSearching" @change="row.requestAllocations = []">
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
      <el-button @click="close">取消</el-button>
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
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getInquiryApi, getRequestSourceCandidatesApi, saveInquiryApi,
  getProjectOptionsApi, getMaterialOptionsApi,
  type InquiryItem, type MasterOption, type RequestAllocationInput, type RequestSourceCandidate, type SaveInquiryInput
} from '@/api/procurement'
import { optionLabel } from './shared'
import AllocationEditor from './AllocationEditor.vue'

const props = defineProps<{
  visible: boolean
  /** 传入即编辑，缺省即新建 */
  inquiryId?: string | null
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  saved: [id: string]
}>()

const formRef = ref<FormInstance>()
const saving = ref(false)
const form = reactive<SaveInquiryInput>(emptyForm())
const projects = ref<MasterOption[]>([])
const materials = ref<MasterOption[]>([])
const projectSearching = ref(false)
const materialSearching = ref(false)

function emptyForm(): SaveInquiryInput {
  return { id: null, revision: null, projectId: null, title: '', quoteDeadlineAt: null, items: [] }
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

async function handleOpened() {
  await Promise.all([searchProjectOptions(), searchMaterialOptions()])
  if (props.inquiryId) {
    try {
      const detail = await getInquiryApi(props.inquiryId)
      Object.assign(form, emptyForm(), {
        id: detail.id,
        revision: detail.revision,
        projectId: detail.projectId,
        title: detail.title,
        quoteDeadlineAt: detail.quoteDeadlineAt,
        items: detail.items.map(item => ({
          id: item.id,
          materialId: item.materialId,
          materialName: item.materialName,
          quantity: item.quantity,
          requiredDate: item.requiredDate ? item.requiredDate.slice(0, 10) : null,
          remark: item.remark,
          requestAllocations: item.requestAllocations || []
        }))
      })
      if (detail.projectId && !projects.value.some(item => item.id === detail.projectId))
        projects.value.unshift({ id: detail.projectId, code: detail.projectNo, name: detail.projectName || detail.projectId })
      const existingMaterials = detail.items
        .filter(item => !materials.value.some(option => option.id === item.materialId))
        .map(item => ({ id: item.materialId, code: item.materialCode, name: item.materialName || item.materialId }))
      materials.value = [...existingMaterials, ...materials.value]
    } catch {
      close()
    }
  } else {
    Object.assign(form, emptyForm(), { items: [] })
  }
}

function handleVisibleChange(value: boolean) {
  if (!value) close()
}

function close() {
  emit('update:visible', false)
}

function addLine() {
  form.items.push({ materialId: '', quantity: 1, requiredDate: null, remark: null, requestAllocations: [] })
}

async function openAllocation(row: InquiryItem, index: number) {
  try {
    allocationCandidates.value = await getRequestSourceCandidatesApi(row.materialId)
    allocationExisting.value = row.requestAllocations
    allocationQuantity.value = row.quantity
    allocationTarget = form.items[index]
    allocationTitle.value = `请购来源分配 · ${row.materialName || optionLabel(materials.value, row.materialId)}`
    allocationVisible.value = true
  } catch {
    // 候选加载失败提示已由请求层弹出
  }
}

function applyAllocation(allocations: RequestAllocationInput[]) {
  if (allocationTarget) allocationTarget.requestAllocations = allocations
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
    const id = await saveInquiryApi({
      id: form.id,
      revision: form.revision,
      projectId: form.projectId || null,
      title: form.title.trim(),
      quoteDeadlineAt: form.quoteDeadlineAt || null,
      items: form.items
    })
    ElMessage.success('询价单已保存')
    emit('saved', id)
    close()
  } finally {
    saving.value = false
  }
}
</script>

<style scoped lang="scss">
.lines-toolbar { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; }
.lines-title { font-size: 13px; font-weight: 600; }
</style>