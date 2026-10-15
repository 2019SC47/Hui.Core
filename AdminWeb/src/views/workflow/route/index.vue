<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>流程路由</h2>
        <p>按业务类型与规则把单据解析到流程应用</p>
      </div>
      <el-button type="primary" @click="openCreate">新增路由</el-button>
      <el-button @click="openPreview">解析预览</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.bizType" placeholder="业务类型，如 oa.leave" clearable style="width: 200px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.enabled" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option label="启用" :value="true" />
        <el-option label="停用" :value="false" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="bizType" label="业务类型" width="160" />
      <el-table-column prop="applicationCode" label="目标应用" min-width="160" show-overflow-tooltip />
      <el-table-column label="组织" width="160">
        <template #default="{ row }">{{ row.organizationName || '不限' }}</template>
      </el-table-column>
      <el-table-column prop="priority" label="优先级" width="90" align="center" />
      <el-table-column label="规则" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">{{ ruleSummary(row.ruleSchema) }}</template>
      </el-table-column>
      <el-table-column label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="130" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row as WorkflowRouteRow)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as WorkflowRouteRow)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无路由" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑路由' : '新增路由'" width="640px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="业务类型" prop="bizType">
          <el-input v-model="form.bizType" maxlength="50" placeholder="如 oa.leave / erp.purchase-order" />
        </el-form-item>
        <el-form-item label="目标应用" prop="applicationId">
          <el-select v-model="form.applicationId" filterable remote :remote-method="searchApplications"
            :loading="applicationSearching" placeholder="输入应用名称或编码搜索" style="width: 100%">
            <el-option v-for="item in applications" :key="item.id" :label="`${item.applicationName}（${item.applicationCode}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="优先级">
              <el-input-number v-model="form.priority" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="启用">
              <el-switch v-model="form.enabled" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="规则 JSON" prop="ruleSchema">
          <el-input v-model="ruleSchemaText" type="textarea" :rows="6"
            placeholder='{"amount": {"gte": 10000}}；留空 {} 表示全部命中' />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewVisible" title="路由解析预览" width="640px" destroy-on-close>
      <el-form label-width="100px">
        <el-form-item label="业务类型">
          <el-input v-model="previewBizType" placeholder="如 oa.leave" />
        </el-form-item>
        <el-form-item label="上下文 JSON">
          <el-input v-model="previewContext" type="textarea" :rows="5" placeholder='{"amount": 12000}' />
        </el-form-item>
      </el-form>
      <el-table :data="previewResult?.candidates || []" border size="small">
        <el-table-column prop="applicationCode" label="候选应用" min-width="150" />
        <el-table-column prop="priority" label="优先级" width="90" align="center" />
        <el-table-column label="命中" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.matched ? 'success' : 'info'" size="small">{{ row.matched ? '命中' : '未命中' }}</el-tag>
          </template>
        </el-table-column>
        <template #empty>
          <EmptyState description="暂无候选" />
        </template>
      </el-table>
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button type="primary" :loading="previewLoading" @click="resolve">解析</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getRoutesApi, saveRouteApi, deleteRouteApi, resolveRoutePreviewApi, getApplicationsApi,
  type WorkflowRouteRow, type WorkflowRouteQuery, type SaveWorkflowRouteInput, type WorkflowApplication,
  type ResolveWorkflowRoutePreviewResult
} from '@/api/workflowAdmin'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<WorkflowRouteQuery>({ pageIndex: 1, pageSize: 20, bizType: '', enabled: null })
const items = ref<WorkflowRouteRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const applications = ref<WorkflowApplication[]>([])
const applicationSearching = ref(false)
let applicationQueryToken = 0

async function searchApplications(keyword?: string) {
  const token = ++applicationQueryToken
  applicationSearching.value = true
  try {
    const result = await getApplicationsApi({ pageIndex: 1, pageSize: 20, keyword: keyword || undefined })
    if (token === applicationQueryToken) applications.value = result.items
  } catch {
    if (token === applicationQueryToken) applications.value = []
  } finally {
    if (token === applicationQueryToken) applicationSearching.value = false
  }
}

const form = reactive<SaveWorkflowRouteInput>(emptyForm())
const ruleSchemaText = ref('{}')

function emptyForm(): SaveWorkflowRouteInput {
  return { id: null, bizType: '', organizationId: null, applicationId: '', ruleSchema: {}, priority: 0, enabled: true }
}

const rules: FormRules = {
  bizType: [{ required: true, message: '请填写业务类型', trigger: 'blur' }],
  applicationId: [{ required: true, message: '请选择目标应用', trigger: 'change' }],
  ruleSchema: [{ validator: validateRuleSchema, trigger: 'blur' }]
}

function validateRuleSchema(_rule: unknown, value: unknown, callback: (error?: Error) => void) {
  try {
    if (ruleSchemaText.value.trim()) JSON.parse(ruleSchemaText.value)
    callback()
  } catch {
    callback(new Error('规则不是合法 JSON'))
  }
}

function ruleSummary(rule: unknown): string {
  if (!rule || typeof rule !== 'object') return '{}'
  const text = JSON.stringify(rule)
  return text.length > 60 ? `${text.slice(0, 60)}…` : text
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getRoutesApi({ ...query, bizType: query.bizType?.trim() || undefined })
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
  query.bizType = ''
  query.enabled = null
  search()
}

function openCreate() {
  Object.assign(form, emptyForm())
  ruleSchemaText.value = '{}'
  dialogVisible.value = true
}

function openEdit(row: WorkflowRouteRow) {
  Object.assign(form, emptyForm(), {
    id: row.id,
    bizType: row.bizType,
    organizationId: row.organizationId,
    applicationId: row.applicationId,
    ruleSchema: row.ruleSchema,
    priority: row.priority,
    enabled: row.enabled
  })
  ruleSchemaText.value = JSON.stringify(row.ruleSchema ?? {}, null, 2)
  dialogVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveRouteApi({
      ...form,
      bizType: form.bizType.trim(),
      ruleSchema: ruleSchemaText.value.trim() ? JSON.parse(ruleSchemaText.value) : {}
    })
    dialogVisible.value = false
    ElMessage.success('路由已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: WorkflowRouteRow) {
  try {
    await ElMessageBox.confirm(`确认删除「${row.bizType}」到「${row.applicationCode}」的路由？`, '删除', { type: 'warning' })
  } catch { return }
  await deleteRouteApi(row.id)
  ElMessage.success('路由已删除')
  await loadData()
}

// 解析预览
const previewVisible = ref(false)
const previewBizType = ref('')
const previewContext = ref('{}')
const previewResult = ref<ResolveWorkflowRoutePreviewResult | null>(null)
const previewLoading = ref(false)

function openPreview() {
  previewBizType.value = query.bizType || ''
  previewContext.value = '{}'
  previewResult.value = null
  previewVisible.value = true
}

async function resolve() {
  if (!previewBizType.value.trim()) {
    ElMessage.warning('请填写业务类型')
    return
  }
  let context: unknown = {}
  try {
    if (previewContext.value.trim()) context = JSON.parse(previewContext.value)
  } catch {
    ElMessage.warning('上下文不是合法 JSON')
    return
  }
  previewLoading.value = true
  try {
    previewResult.value = await resolveRoutePreviewApi({ bizType: previewBizType.value.trim(), context })
  } finally {
    previewLoading.value = false
  }
}

onMounted(async () => {
  searchApplications()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
