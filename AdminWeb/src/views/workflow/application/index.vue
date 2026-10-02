<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>流程应用</h2>
        <p>应用登记、草稿校验、发布与版本差异</p>
      </div>
      <el-button type="primary" @click="openCreate">新建应用</el-button>
    </header>

    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="编码 / 名称" clearable style="width: 200px" @keyup.enter="search" @clear="search" />
      <el-select v-model="query.applicationType" placeholder="全部类型" clearable style="width: 130px" @change="search">
        <el-option label="动态表单" value="dynamic" />
        <el-option label="业务应用" value="business" />
      </el-select>
      <el-select v-model="query.enabled" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option label="启用" :value="true" />
        <el-option label="停用" :value="false" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="applicationCode" label="应用编码" width="170" />
      <el-table-column prop="applicationName" label="应用名称" min-width="170" show-overflow-tooltip />
      <el-table-column prop="businessSystemCode" label="业务系统" width="110" />
      <el-table-column label="类型" width="100">
        <template #default="{ row }">{{ row.applicationType === 'business' ? '业务应用' : '动态表单' }}</template>
      </el-table-column>
      <el-table-column prop="category" label="分类" width="110" />
      <el-table-column label="当前版本" width="90" align="center">
        <template #default="{ row }">{{ row.currentVersionNo ?? '—' }}</template>
      </el-table-column>
      <el-table-column label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="更新时间" width="160">
        <template #default="{ row }">{{ fmtDateTime(row.updatedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row as WorkflowApplication)">编辑</el-button>
          <el-button link type="warning" @click="openRelease(row as WorkflowApplication)">版本与发布</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无流程应用" />
      </template>
    </el-table>

    <el-pagination v-model:current-page="query.pageIndex" v-model:page-size="query.pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑应用' : '新建应用'" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="应用编码" prop="applicationCode">
          <el-input v-model="form.applicationCode" :disabled="!!form.id" maxlength="50" placeholder="如 purchase-request" />
        </el-form-item>
        <el-form-item label="应用名称" prop="applicationName">
          <el-input v-model="form.applicationName" maxlength="100" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="业务系统" prop="businessSystemCode">
              <el-input v-model="form.businessSystemCode" :disabled="!!form.id" maxlength="30" placeholder="如 oa / erp" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="分类">
              <el-input v-model="form.category" maxlength="50" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="应用类型">
              <el-select v-model="form.applicationType" :disabled="!!form.id" style="width: 100%">
                <el-option label="动态表单" value="dynamic" />
                <el-option label="业务应用" value="business" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="业务类型">
              <el-input v-model="form.bizType" maxlength="50" placeholder="业务应用必填，如 oa.leave" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="2" maxlength="500" />
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="releaseVisible" :title="`版本与发布 · ${current?.applicationName || ''}`" size="560px" destroy-on-close>
      <template v-if="current">
        <div class="release-actions">
          <el-button type="primary" :loading="validating" @click="validate">校验草稿</el-button>
          <el-button type="warning" :loading="publishing" :disabled="!validation" @click="publish">发布新版本</el-button>
        </div>

        <el-alert v-if="validation" :type="validation.compatibility.hasBreakingChanges ? 'warning' : 'success'" :closable="false" class="release-alert">
          <template #title>
            校验通过 · checksum {{ validation.checksum.slice(0, 12) }}
            <template v-if="validation.compatibility.hasBreakingChanges">（检测到破坏性变更，发布需确认）</template>
          </template>
          <ul class="change-list">
            <li v-for="(change, index) in validation.compatibility.changes" :key="index">
              [{{ change.severity }}] {{ change.subject }}：{{ change.message }}
            </li>
          </ul>
        </el-alert>

        <el-form label-width="90px" class="release-form">
          <el-form-item label="版本备注">
            <el-input v-model="versionNote" type="textarea" :rows="2" maxlength="500" />
          </el-form-item>
          <el-form-item v-if="validation?.compatibility.hasBreakingChanges" label="确认破坏性">
            <el-checkbox v-model="acknowledgeBreaking">我已确认破坏性变更的影响</el-checkbox>
          </el-form-item>
        </el-form>

        <h4 class="section-title">已发布版本</h4>
        <el-table :data="versions" border size="small">
          <el-table-column prop="versionNo" label="版本" width="70" align="center" />
          <el-table-column prop="contractVersion" label="契约版本" width="90" />
          <el-table-column label="校验和" min-width="130">
            <template #default="{ row }">{{ row.checksum.slice(0, 16) }}</template>
          </el-table-column>
          <el-table-column label="发布时间" width="150">
            <template #default="{ row }">{{ fmtDateTime(row.publishedAt) }}</template>
          </el-table-column>
          <el-table-column label="对比" width="110" align="center">
            <template #default="{ row }">
              <el-checkbox-group v-model="diffSelection" :min="0" :max="2" class="diff-check">
                <el-checkbox :value="row.id" label="选取" />
              </el-checkbox-group>
            </template>
          </el-table-column>
          <template #empty>
            <EmptyState description="尚未发布任何版本" />
          </template>
        </el-table>
        <el-button class="diff-btn" :disabled="diffSelection.length !== 2" @click="loadDiff">对比选中两个版本</el-button>
        <el-table v-if="diff" :data="diff.changes" border size="small">
          <el-table-column prop="domain" label="域" width="90" />
          <el-table-column prop="changeType" label="变更" width="90" />
          <el-table-column prop="key" label="对象" min-width="140" show-overflow-tooltip />
          <el-table-column prop="severity" label="级别" width="80" />
          <el-table-column prop="description" label="说明" min-width="160" show-overflow-tooltip />
          <template #empty>
            <EmptyState description="两个版本无差异" />
          </template>
        </el-table>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getApplicationsApi, saveApplicationApi, validateApplicationApi, publishApplicationApi,
  getApplicationVersionsApi, getApplicationVersionDiffApi,
  type WorkflowApplication, type WorkflowApplicationQuery, type SaveWorkflowApplicationInput,
  type WorkflowApplicationVersion, type ValidateWorkflowApplicationResult, type WorkflowVersionDiff
} from '@/api/workflowAdmin'
import { getWorkflowDraftApi } from '@/api/workflowDesigner'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<WorkflowApplicationQuery>({ pageIndex: 1, pageSize: 20, keyword: '', applicationType: '', enabled: null })
const items = ref<WorkflowApplication[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()

const form = reactive<SaveWorkflowApplicationInput>(emptyForm())

function emptyForm(): SaveWorkflowApplicationInput {
  return {
    id: null, applicationCode: '', applicationName: '', businessSystemCode: '', category: '',
    applicationType: 'dynamic', bizType: null, description: null, enabled: true
  }
}

const rules: FormRules = {
  applicationCode: [{ required: true, message: '请填写应用编码', trigger: 'blur' }],
  applicationName: [{ required: true, message: '请填写应用名称', trigger: 'blur' }],
  businessSystemCode: [{ required: true, message: '请填写业务系统', trigger: 'blur' }]
}

// 版本与发布抽屉
const releaseVisible = ref(false)
const current = ref<WorkflowApplication | null>(null)
const validating = ref(false)
const publishing = ref(false)
const validation = ref<ValidateWorkflowApplicationResult | null>(null)
const versionNote = ref('')
const acknowledgeBreaking = ref(false)
const versions = ref<WorkflowApplicationVersion[]>([])
const diffSelection = ref<string[]>([])
const diff = ref<WorkflowVersionDiff | null>(null)

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getApplicationsApi({ ...query, keyword: query.keyword?.trim() || undefined })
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
  query.applicationType = ''
  query.enabled = null
  search()
}

function openCreate() {
  Object.assign(form, emptyForm())
  dialogVisible.value = true
}

function openEdit(row: WorkflowApplication) {
  Object.assign(form, emptyForm(), {
    id: row.id,
    applicationCode: row.applicationCode,
    applicationName: row.applicationName,
    businessSystemCode: row.businessSystemCode,
    category: row.category,
    applicationType: row.applicationType,
    bizType: row.bizType,
    description: row.description,
    enabled: row.enabled
  })
  dialogVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveApplicationApi({ ...form, applicationCode: form.applicationCode.trim() })
    dialogVisible.value = false
    ElMessage.success('应用已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function openRelease(row: WorkflowApplication) {
  current.value = row
  validation.value = null
  versionNote.value = ''
  acknowledgeBreaking.value = false
  versions.value = []
  diffSelection.value = []
  diff.value = null
  releaseVisible.value = true
  versions.value = await getApplicationVersionsApi(row.id)
}

async function validate() {
  if (!current.value) return
  validating.value = true
  try {
    const draft = await getWorkflowDraftApi(current.value.id)
    validation.value = await validateApplicationApi(current.value.id, draft.revision)
  } finally {
    validating.value = false
  }
}

async function publish() {
  if (!current.value || !validation.value) return
  if (validation.value.compatibility.hasBreakingChanges && !acknowledgeBreaking.value) {
    ElMessage.warning('存在破坏性变更，请先确认影响')
    return
  }
  publishing.value = true
  try {
    const result = await publishApplicationApi(current.value.id, {
      expectedRevision: validation.value.revision,
      contractVersion: validation.value.contractVersion,
      versionNote: versionNote.value.trim() || null,
      acknowledgeBreakingChanges: acknowledgeBreaking.value
    })
    ElMessage.success(`已发布版本 v${result.versionNo}`)
    versions.value = await getApplicationVersionsApi(current.value.id)
    validation.value = null
    await loadData()
  } finally {
    publishing.value = false
  }
}

async function loadDiff() {
  if (!current.value || diffSelection.value.length !== 2) return
  const [from, to] = diffSelection.value
  diff.value = await getApplicationVersionDiffApi(current.value.id, from, to)
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.release-actions { display: flex; gap: 8px; margin-bottom: 12px; }
.release-alert { margin-bottom: 12px; }
.change-list { margin: 4px 0 0; padding-left: 18px; font-size: 12px; }
.release-form { margin-top: 8px; }
.section-title { margin: 16px 0 8px; }
.diff-btn { margin: 8px 0; }
.diff-check { margin-right: 0; }
</style>
