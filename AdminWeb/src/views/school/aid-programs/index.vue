<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>资助项目</h2>
        <p>草稿可编辑；发布后开放学生申请（截止后拒绝发布）；关闭前须处理完全部待审申请</p>
      </div>
      <div>
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px; margin-right: 8px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openForm()">新增项目</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="termId" placeholder="全部学期" clearable filterable remote
        :remote-method="searchTerms" :loading="termSearching" style="width: 180px" @change="search">
        <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in PROGRAM_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-aid-programs-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编号" width="120" />
      <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="160" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('学期')" label="学期" min-width="130">
        <template #default="{ row }">{{ row.termName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('名额已授')" label="名额 / 已授" width="110" align="center">
        <template #default="{ row }">{{ row.awardedCount }} / {{ row.quota }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('预算已发')" label="预算 / 已发" width="170" align="right">
        <template #default="{ row }">¥{{ row.awardedAmount }} / ¥{{ row.totalBudget }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('amountPerPerson')" prop="amountPerPerson" label="人均金额" width="110" align="right" />
      <el-table-column v-if="isColVisible('申请窗口')" label="申请窗口" width="320">
        <template #default="{ row }">{{ fmtDateTime(row.startsAt) }} ~ {{ fmtDateTime(row.endsAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, PROGRAM_STATUS)" effect="light">{{ statusTextIn(row.status, PROGRAM_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openForm(row as SchoolAidProgramDto)">编辑</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="success" @click="transition(row as SchoolAidProgramDto, 'publish')">发布</el-button>
          <el-button v-if="row.status === 'OPEN'" link type="warning" @click="transition(row as SchoolAidProgramDto, 'close')">关闭</el-button>
          <el-button link type="info" @click="showActions(row as SchoolAidProgramDto)">历史</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无资助项目" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="pageIndex ?? 1"
          :page-size="pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑资助项目' : '新增资助项目'" width="680px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学校">
              <el-select :model-value="schoolId" disabled style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="学期" prop="termId">
              <el-select v-model="form.termId" filterable remote :remote-method="searchTerms"
                :loading="termSearching" style="width: 100%">
                <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="编号" prop="code"><el-input v-model="form.code" maxlength="50" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="说明" prop="description">
          <el-input v-model="form.description" type="textarea" :rows="3" maxlength="2000" show-word-limit />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="名额" prop="quota">
              <el-input-number v-model="form.quota" :min="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="总预算" prop="totalBudget">
              <el-input-number v-model="form.totalBudget" :min="0" :precision="2" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="人均金额" prop="amountPerPerson">
              <el-input-number v-model="form.amountPerPerson" :min="0" :precision="2" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="申请窗口" required>
          <el-date-picker v-model="form.range" type="datetimerange" value-format="YYYY-MM-DDTHH:mm:ss"
            start-placeholder="开始" end-placeholder="截止" style="width: 100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="commandVisible" :title="commandMode === 'publish' ? '发布资助项目' : '关闭资助项目'" width="520px" destroy-on-close>
      <el-form label-width="100px">
        <el-form-item label="项目">{{ commandTarget?.name || '—' }}</el-form-item>
        <el-form-item :label="commandMode === 'publish' ? '发布说明' : '关闭原因'">
          <el-input v-model="commandReason" type="textarea" :rows="2" maxlength="1000" />
        </el-form-item>
      </el-form>
      <el-alert v-if="commandMode === 'close'" type="info" :closable="false" show-icon title="关闭前必须处理完全部待审申请。" />
      <template #footer>
        <el-button @click="commandVisible = false">取消</el-button>
        <el-button type="primary" :loading="commandSaving" @click="saveCommand">确认</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="actionsVisible" title="处置历史" width="640px" destroy-on-close>
      <el-table :data="actions" border size="small">
        <el-table-column prop="actionType" label="动作" width="110" />
        <el-table-column label="版本" width="120">
          <template #default="{ row }">{{ row.expectedRevision }} → {{ row.revision }}</template>
        </el-table-column>
        <el-table-column prop="status" label="结果状态" width="100" />
        <el-table-column prop="awardedAmount" label="已发金额" width="100" align="right" />
        <el-table-column prop="reason" label="原因" min-width="140">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).reason" />
        </template>
      </el-table-column>
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
        </el-table-column>
        <template #empty><EmptyState description="暂无处置记录" /></template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getAidProgramsApi, createAidProgramApi, updateAidProgramApi,
  publishAidProgramApi, closeAidProgramApi, getAidProgramActionsApi,
  type SchoolAidProgramDto, type SchoolAidActionDto
} from '@/api/school-affairs'
import {
  loadSchoolOptions, getTermOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const PROGRAM_STATUS: Record<string, string> = {
  DRAFT: '草稿', OPEN: '开放申请', CLOSED: '已关闭'
}

const schools = ref<SchoolDto[]>([])
const termOptions = ref<SchoolOptionDto[]>([])
const termSearching = ref(false)
const schoolId = ref('')
const termId = ref<string | undefined>()
const status = ref<string | undefined>()
const pageIndex = ref(1)
const pageSize = ref(20)
const items = ref<SchoolAidProgramDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; termId: string; code: string; name: string; description: string;
  quota: number; totalBudget: number; amountPerPerson: number; range: string[]; expectedRevision: number
}>({
  id: null, termId: '', code: '', name: '', description: '',
  quota: 1, totalBudget: 0, amountPerPerson: 0, range: [], expectedRevision: 0
})
const formRules: FormRules = {
  termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  code: [{ required: true, message: '请填写编号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }],
  description: [{ required: true, message: '请填写说明', trigger: 'blur' }],
  quota: [{ required: true, message: '请填写名额', trigger: 'change' }]
}

const commandVisible = ref(false)
const commandSaving = ref(false)
const commandMode = ref<'publish' | 'close'>('publish')
const commandTarget = ref<SchoolAidProgramDto | null>(null)
const commandReason = ref('')

const actionsVisible = ref(false)
const actions = ref<SchoolAidActionDto[]>([])

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedIds: Array<string | undefined>) {
  const selected = current.filter(item => selectedIds.includes(item.id))
  return Array.from(new Map([...selected, ...incoming].map(item => [item.id, item])).values())
}

async function searchTerms(keyword = '') {
  if (!schoolId.value) return
  termSearching.value = true
  try {
    const result = await getTermOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    termOptions.value = mergeById(termOptions.value, result.items, [termId.value, form.termId])
  } finally {
    termSearching.value = false
  }
}

function onSchoolChange() {
  termId.value = undefined
  form.termId = ''
  termOptions.value = []
  searchTerms()
  search()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pageIndex.value = page.pageIndex
  pageSize.value = page.pageSize
  loadData()
}

async function loadData() {
  if (!schoolId.value) {
    items.value = []
    total.value = 0
    return
  }
  loading.value = true
  loadError.value = false
  try {
    const result = await getAidProgramsApi({
      pageIndex: pageIndex.value, pageSize: pageSize.value, schoolId: schoolId.value,
      termId: termId.value || undefined, status: status.value || undefined
    })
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

function search() { pageIndex.value = 1; loadData() }

function openForm(row?: SchoolAidProgramDto) {
  form.id = row?.id ?? null
  form.termId = row?.termId ?? ''
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.description = row?.description ?? ''
  form.quota = row?.quota ?? 1
  form.totalBudget = row?.totalBudget ?? 0
  form.amountPerPerson = row?.amountPerPerson ?? 0
  form.range = row ? [row.startsAt, row.endsAt] : []
  form.expectedRevision = row?.revision ?? 0
  termOptions.value = row
    ? mergeById(termOptions.value, [{ id: row.termId, code: '', name: row.termName }], [termId.value, row.termId])
    : termOptions.value
  searchTerms()
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (!form.range || form.range.length !== 2) {
    ElMessage.warning('请选择申请窗口')
    return
  }
  saving.value = true
  try {
    const input = {
      id: form.id, schoolId: schoolId.value, termId: form.termId,
      expectedRevision: form.expectedRevision, code: form.code.trim().toUpperCase(),
      name: form.name.trim(), description: form.description.trim(),
      quota: form.quota, totalBudget: form.totalBudget, amountPerPerson: form.amountPerPerson,
      startsAt: form.range[0], endsAt: form.range[1]
    }
    if (form.id) {
      await updateAidProgramApi(form.id, input)
    } else {
      await createAidProgramApi(input)
    }
    formVisible.value = false
    ElMessage.success('项目已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

/** 幂等命令：commandId 每次新生成，expectedRevision 取行上版本 */
function transition(row: SchoolAidProgramDto, mode: 'publish' | 'close') {
  commandTarget.value = row
  commandMode.value = mode
  commandReason.value = ''
  commandVisible.value = true
}

async function saveCommand() {
  if (!commandTarget.value) return
  commandSaving.value = true
  try {
    const input = {
      schoolId: commandTarget.value.schoolId,
      commandId: crypto.randomUUID(),
      expectedRevision: commandTarget.value.revision,
      reason: commandReason.value.trim() || null
    }
    if (commandMode.value === 'publish') {
      await publishAidProgramApi(commandTarget.value.id, input)
      ElMessage.success('项目已发布，学生可申请')
    } else {
      await closeAidProgramApi(commandTarget.value.id, input)
      ElMessage.success('项目已关闭')
    }
    commandVisible.value = false
    await loadData()
  } finally {
    commandSaving.value = false
  }
}

async function showActions(row: SchoolAidProgramDto) {
  actions.value = await getAidProgramActionsApi(row.id, row.schoolId)
  actionsVisible.value = true
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编号', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: '学期', label: '学期', visible: true },
  { prop: '名额已授', label: '名额 / 已授', visible: true },
  { prop: '预算已发', label: '预算 / 已发', visible: true },
  { prop: 'amountPerPerson', label: '人均金额', visible: true },
  { prop: '申请窗口', label: '申请窗口', visible: true },
  { prop: '状态', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  await searchTerms()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
