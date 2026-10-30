<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">检验方案</h2>
        <p class="page-desc">检验项目组合与验收标准，供来料检验任务引用</p>
      </div>
    </div>

    <el-card shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="关键字">
          <el-input
            v-model="query.keyword"
            placeholder="编码 / 名称"
            clearable
            style="width: 200px"
            @keyup.enter="searchPlans"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px" @change="searchPlans">
            <el-option label="启用" :value="true" />
            <el-option label="停用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="searchPlans">查询</el-button>
          <el-button type="success" @click="openPlanForm()">新增方案</el-button>
        </el-form-item>
      </el-form>

      <el-table :data="plans" v-loading="loading" border>
        <el-table-column prop="code" label="编码" width="180" />
        <el-table-column prop="name" label="名称" min-width="200" show-overflow-tooltip />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="(row as InspectionPlan).enabled ? 'success' : 'info'" effect="plain">
              {{ (row as InspectionPlan).enabled ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openPlanForm(row as InspectionPlan)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadPlans" />
          <EmptyState
            v-else
            :description="query.keyword || query.enabled !== undefined ? '没有找到符合条件的检验方案' : '还没有检验方案，点击右上角「新增方案」创建第一条。'"
          />
        </template>
      </el-table>
      <PaginationBar
        :page-index="query.pageIndex ?? 1"
        :page-size="query.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadPlans"
      />
    </el-card>

    <el-drawer v-model="formVisible" :title="form.id ? '编辑检验方案' : '新增检验方案'" size="720px" :close-on-click-modal="false" @closed="formRef?.clearValidate()">
      <el-skeleton v-if="formLoading && !formReady" :rows="7" animated />
      <ErrorState
        v-else-if="!formReady && formNotFound"
        :show-retry="false"
        description="这条检验方案无法查看，可能已不在你的数据范围内。"
      />
      <ErrorState v-else-if="!formReady" description="检验方案加载失败" @retry="reloadForm" />
      <template v-else>
        <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
          <el-form-item label="编码" prop="code">
            <el-input v-model="form.code" maxlength="50" show-word-limit placeholder="组织内唯一，如：PLAN-VISUAL" />
          </el-form-item>
          <el-form-item label="名称" prop="name">
            <el-input v-model="form.name" maxlength="200" show-word-limit placeholder="如：来料外观检验方案" />
          </el-form-item>
          <el-form-item label="启用" prop="enabled">
            <el-switch v-model="form.enabled" />
          </el-form-item>
        </el-form>

        <div class="section-header">
          <span class="section-title">检验项与验收标准</span>
          <el-button type="primary" size="small" @click="addLine">添加检验项</el-button>
        </div>

        <el-table :data="form.lines" border class="lines-table">
          <el-table-column label="序号" width="56" align="center">
            <template #default="{ $index }">{{ $index + 1 }}</template>
          </el-table-column>
          <el-table-column label="检验项目" min-width="220">
            <template #default="{ row, $index }">
              <el-form-item :prop="`lines.${$index}.inspectionItemId`" :rules="itemIdRules" class="line-cell">
                <el-select
                  v-model="row.inspectionItemId"
                  filterable
                  remote
                  clearable
                  placeholder="搜索启用的检验项目"
                  :remote-method="loadItemOptions"
                  :loading="itemOptionsLoading"
                  @visible-change="onItemOptionsVisible"
                  @change="() => applyItemMeta(row as PlanLineRow)"
                >
                  <el-option
                    v-for="item in selectOptions"
                    :key="item.id"
                    :label="itemOptionLabel(item)"
                    :value="item.id"
                    :disabled="!item.enabled"
                  />
                </el-select>
              </el-form-item>
            </template>
          </el-table-column>
          <el-table-column label="类型 / 单位" width="130">
            <template #default="{ row }">
              <span v-if="row.inspectionItemId">{{ typeUnitText(row as PlanLineRow) }}</span>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <el-table-column label="验收标准" min-width="240">
            <template #default="{ row, $index }">
              <el-form-item :prop="`lines.${$index}.acceptanceCriteria`" :rules="criteriaRules" class="line-cell">
                <el-input
                  v-model="row.acceptanceCriteria"
                  type="textarea"
                  :autosize="{ minRows: 1, maxRows: 4 }"
                  maxlength="1000"
                  show-word-limit
                  placeholder="无破损、无明显划伤"
                />
              </el-form-item>
            </template>
          </el-table-column>
          <el-table-column label="必检" width="70" align="center">
            <template #default="{ row }">
              <el-switch v-model="row.isRequired" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="70" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" @click="removeLine($index)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <p v-if="lineError" class="line-error">{{ lineError }}</p>
        <p v-else-if="hasDisabledItem" class="line-warning">部分检验项目已停用，保存前请更换为启用中的项目。</p>

        <p class="lines-tip">行按添加顺序编号；编辑提交会整体替换方案明细。</p>
      </template>
      <template v-if="formReady" #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="savePlan">保存</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { FormInstance, FormItemRule } from 'element-plus'
import { ElMessage } from 'element-plus'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import {
  getInspectionPlansApi, getInspectionPlanApi, saveInspectionPlanApi, getInspectionItemsApi,
  type InspectionItem, type InspectionPlan, type InspectionQuery
} from '@/api/qms'

interface PlanLineRow {
  inspectionItemId: string
  itemCode: string
  itemName: string
  measurementType: string
  unit: string | null
  itemEnabled: boolean
  acceptanceCriteria: string
  isRequired: boolean
}

const MAX_LINES = 500

const query = reactive<InspectionQuery>({ pageIndex: 1, pageSize: 20 })
const plans = ref<InspectionPlan[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formLoading = ref(false)
const formReady = ref(false)
const formNotFound = ref(false)
const formError = ref(false)
const activePlanId = ref('')
const formRef = ref<FormInstance>()
const form = reactive({
  id: null as string | null,
  expectedRevision: undefined as number | undefined,
  code: '',
  name: '',
  enabled: true,
  lines: [] as PlanLineRow[]
})
const formRules = {
  code: [{ required: true, whitespace: true, message: '请输入检验方案编码', trigger: 'blur' }],
  name: [{ required: true, whitespace: true, message: '请输入检验方案名称', trigger: 'blur' }]
}
const itemIdRules: FormItemRule[] = [{ required: true, whitespace: true, message: '请选择检验项目', trigger: 'change' }]
const criteriaRules: FormItemRule[] = [{ required: true, whitespace: true, message: '请填写验收标准', trigger: 'blur' }]

const lineError = ref('')

const itemOptions = ref<InspectionItem[]>([])
const itemOptionsLoading = ref(false)

// 列表投影不含 lines；编辑前回查详情，快速切换方案时用票号丢弃迟到响应
let detailTicket = 0

const selectOptions = computed<InspectionItem[]>(() => {
  const merged = new Map<string, InspectionItem>()
  for (const line of form.lines) {
    if (line.inspectionItemId && line.itemCode) {
      merged.set(line.inspectionItemId, {
        id: line.inspectionItemId, code: line.itemCode, name: line.itemName,
        measurementType: line.measurementType, unit: line.unit, enabled: line.itemEnabled, revision: 0
      })
    }
  }
  for (const item of itemOptions.value) {
    if (!merged.has(item.id)) merged.set(item.id, item)
  }
  return [...merged.values()]
})

const hasDisabledItem = computed(() => form.lines.some(line => line.inspectionItemId && !line.itemEnabled))

function itemOptionLabel(item: InspectionItem): string {
  return `${item.code} ${item.name}`
}

function typeUnitText(row: PlanLineRow): string {
  const type = row.measurementType === 'quantitative' ? '定量' : row.measurementType === 'qualitative' ? '定性' : row.measurementType
  return row.unit ? `${type} / ${row.unit}` : type
}

function searchPlans() {
  query.pageIndex = 1
  loadPlans()
}

async function loadPlans() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getInspectionPlansApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      keyword: query.keyword?.trim() || undefined,
      enabled: query.enabled
    })
    plans.value = result.items
    total.value = result.totalCount
  } catch {
    plans.value = []
    total.value = 0
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadPlans()
}

function openPlanForm(row?: InspectionPlan) {
  resetForm()
  activePlanId.value = row?.id ?? ''
  form.id = row?.id ?? null
  formVisible.value = true
  if (row) {
    formReady.value = false
    loadPlanDetail(row.id)
  } else {
    formReady.value = true
    addLine()
  }
}

function reloadForm() {
  if (activePlanId.value) loadPlanDetail(activePlanId.value)
}

function resetForm() {
  form.id = null
  form.expectedRevision = undefined
  form.code = ''
  form.name = ''
  form.enabled = true
  form.lines = []
  formReady.value = false
  formNotFound.value = false
  formError.value = false
  lineError.value = ''
  itemOptions.value = []
}

async function loadPlanDetail(planId: string) {
  const ticket = ++detailTicket
  formLoading.value = true
  formNotFound.value = false
  formError.value = false
  try {
    const detail = await getInspectionPlanApi(planId)
    if (ticket !== detailTicket) return
    form.expectedRevision = detail.revision
    form.code = detail.code
    form.name = detail.name
    form.enabled = detail.enabled
    form.lines = detail.lines.map(line => ({
      inspectionItemId: line.inspectionItemId,
      itemCode: line.itemCode,
      itemName: line.itemName,
      measurementType: line.measurementType,
      unit: line.unit ?? null,
      itemEnabled: line.itemEnabled,
      acceptanceCriteria: line.acceptanceCriteria,
      isRequired: line.isRequired
    }))
    formReady.value = true
  } catch (error) {
    if (ticket !== detailTicket) return
    if ((error as { response?: { status?: number } })?.response?.status === 404) {
      formNotFound.value = true
    } else {
      formError.value = true
    }
  } finally {
    if (ticket === detailTicket) formLoading.value = false
  }
}

async function loadItemOptions(keyword: string) {
  itemOptionsLoading.value = true
  try {
    const result = await getInspectionItemsApi({
      pageIndex: 1,
      pageSize: 50,
      keyword: keyword.trim() || undefined,
      enabled: true
    })
    itemOptions.value = result.items
  } catch {
    itemOptions.value = []
  } finally {
    itemOptionsLoading.value = false
  }
}

function onItemOptionsVisible(visible: boolean) {
  if (visible && itemOptions.value.length === 0) loadItemOptions('')
}

function applyItemMeta(row: PlanLineRow) {
  lineError.value = ''
  if (!row.inspectionItemId) return
  const item = selectOptions.value.find(candidate => candidate.id === row.inspectionItemId)
  if (!item) return
  row.itemCode = item.code
  row.itemName = item.name
  row.measurementType = item.measurementType
  row.unit = item.unit ?? null
  row.itemEnabled = item.enabled
}

function addLine() {
  lineError.value = ''
  if (form.lines.length >= MAX_LINES) {
    lineError.value = `单个方案最多添加 ${MAX_LINES} 行检验项`
    return
  }
  form.lines.push({
    inspectionItemId: '', itemCode: '', itemName: '', measurementType: '', unit: null,
    itemEnabled: true, acceptanceCriteria: '', isRequired: true
  })
}

function removeLine(index: number) {
  lineError.value = ''
  form.lines.splice(index, 1)
}

async function savePlan() {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  lineError.value = ''
  const lines = form.lines
  if (lines.length === 0) {
    lineError.value = '请至少添加一行检验项'
    return
  }
  const seen = new Map<string, number>()
  for (let index = 0; index < lines.length; index++) {
    const itemId = lines[index].inspectionItemId
    if (seen.has(itemId)) {
      lineError.value = `第 ${seen.get(itemId)! + 1} 行与第 ${index + 1} 行选择了同一检验项目，请合并`
      return
    }
    seen.set(itemId, index)
  }
  if (lines.length > MAX_LINES) {
    lineError.value = `单个方案最多 ${MAX_LINES} 行检验项`
    return
  }
  saving.value = true
  try {
    await saveInspectionPlanApi({
      id: form.id,
      expectedRevision: form.id ? form.expectedRevision : undefined,
      code: form.code.trim(),
      name: form.name.trim(),
      enabled: form.enabled,
      lines: lines.map(line => ({
        inspectionItemId: line.inspectionItemId,
        acceptanceCriteria: line.acceptanceCriteria.trim(),
        isRequired: line.isRequired
      }))
    })
    ElMessage.success('检验方案已保存')
    formVisible.value = false
    await loadPlans()
  } finally {
    saving.value = false
  }
}

onMounted(loadPlans)
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 20px 0 12px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
}

.lines-table :deep(.el-form-item) {
  margin-bottom: 0;
}

.line-cell :deep(.el-form-item__error) {
  position: static;
  padding-top: 2px;
}

.line-error {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--el-color-danger);
}

.line-warning {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--el-color-warning);
}

.lines-tip {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
