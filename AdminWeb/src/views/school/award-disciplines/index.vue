<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>学生奖惩</h2>
        <p>草稿可编辑；撤销/取消必须填写原因，全程留痕（版本乐观并发）</p>
      </div>
      <div>
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px; margin-right: 8px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openForm()">新建记录</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="studentId" placeholder="输入姓名 / 学号搜索" clearable filterable remote reserve-keyword
        :remote-method="searchStudents" :loading="studentSearching" style="width: 190px" @change="search">
        <el-option v-for="item in studentOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
      </el-select>
      <el-select v-model="recordType" placeholder="全部类型" clearable style="width: 120px" @change="search">
        <el-option v-for="(text, key) in RECORD_TYPE" :key="key" :label="text" :value="key" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option v-for="(text, key) in RECORD_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-input v-model="keyword" placeholder="编号 / 标题关键词" clearable style="width: 190px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-award-disciplines-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('code')" prop="code" label="编号" width="130" />
      <el-table-column v-if="isColVisible('title')" prop="title" label="标题" min-width="170" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('类型')" label="类型" width="90">
        <template #default="{ row }">
          <el-tag :type="row.recordType === 'AWARD' ? 'success' : 'danger'" effect="light">{{ RECORD_TYPE[row.recordType] || row.recordType }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('学生')" label="学生" width="150">
        <template #default="{ row }">{{ row.studentName }}（{{ row.studentNo }}）</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('effectiveDate')" prop="effectiveDate" label="生效日期" width="110" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, RECORD_STATUS)" effect="light">{{ statusTextIn(row.status, RECORD_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('reason')" prop="reason" label="事由" min-width="180">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).reason" />
        </template>
      </el-table-column>
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openForm(row as SchoolAwardDisciplineDto)">编辑</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="success" @click="openCommand(row as SchoolAwardDisciplineDto, 'publish')">发布</el-button>
          <el-button v-if="row.status === 'PUBLISHED'" link type="warning" @click="openCommand(row as SchoolAwardDisciplineDto, 'revoke')">撤销</el-button>
          <el-button v-if="row.status === 'DRAFT' || row.status === 'PUBLISHED'" link type="danger" @click="openCommand(row as SchoolAwardDisciplineDto, 'cancel')">取消</el-button>
          <el-button link type="info" @click="showActions(row as SchoolAwardDisciplineDto)">历史</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无奖惩记录" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="pageIndex ?? 1"
          :page-size="pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑奖惩记录' : '新建奖惩记录'" width="620px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="类型" prop="recordType">
              <el-select v-model="form.recordType" style="width: 100%" :disabled="!!form.id">
                <el-option v-for="(text, key) in RECORD_TYPE" :key="key" :label="text" :value="key" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="学生" prop="studentId">
              <el-select v-model="form.studentId" filterable remote reserve-keyword :remote-method="searchStudents"
                :loading="studentSearching" placeholder="输入姓名 / 学号搜索" style="width: 100%" :disabled="!!form.id">
                <el-option v-for="item in studentOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="编号" prop="code"><el-input v-model="form.code" maxlength="50" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="生效日期" prop="effectiveDate">
              <el-date-picker v-model="form.effectiveDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="标题" prop="title"><el-input v-model="form.title" maxlength="200" /></el-form-item>
        <el-form-item label="事由" prop="reason">
          <el-input v-model="form.reason" type="textarea" :rows="3" maxlength="1000" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="commandVisible" :title="COMMAND_TITLE[commandMode]" width="520px" destroy-on-close>
      <el-form label-width="100px">
        <el-form-item label="记录">{{ commandTarget ? `${commandTarget.code} ${commandTarget.title}` : '—' }}</el-form-item>
        <el-form-item label="原因" :required="commandMode !== 'publish'">
          <el-input v-model="commandReason" type="textarea" :rows="2" maxlength="1000"
            :placeholder="commandMode === 'publish' ? '可留空' : '撤销/取消必须填写原因'" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="commandVisible = false">取消</el-button>
        <el-button type="primary" :loading="commandSaving" @click="saveCommand">确认</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="actionsVisible" title="处置历史" width="660px" destroy-on-close>
      <el-table :data="actions" border size="small">
        <el-table-column prop="actionType" label="动作" width="100" />
        <el-table-column label="版本" width="120">
          <template #default="{ row }">{{ row.expectedRevision }} → {{ row.revision }}</template>
        </el-table-column>
        <el-table-column prop="status" label="结果状态" width="100" />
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
  getAwardDisciplinesApi, createAwardDisciplineApi, updateAwardDisciplineApi,
  publishAwardDisciplineApi, revokeAwardDisciplineApi, cancelAwardDisciplineApi,
  getAwardDisciplineActionsApi,
  type SchoolAwardDisciplineDto, type SchoolAwardDisciplineActionDto
} from '@/api/school-affairs'
import { loadSchoolOptions, getStudentOptionsApi, type SchoolDto, type SchoolOptionDto } from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const RECORD_TYPE: Record<string, string> = { AWARD: '奖励', DISCIPLINE: '处分' }
const RECORD_STATUS: Record<string, string> = {
  DRAFT: '草稿', PUBLISHED: '已发布', REVOKED: '已撤销', CANCELLED: '已取消'
}
const COMMAND_TITLE: Record<string, string> = { publish: '发布奖惩记录', revoke: '撤销奖惩记录', cancel: '取消奖惩记录' }

const schools = ref<SchoolDto[]>([])
const studentOptions = ref<SchoolOptionDto[]>([])
const studentSearching = ref(false)
const schoolId = ref('')
const studentId = ref<string | undefined>()
const recordType = ref<string | undefined>()
const status = ref<string | undefined>()
const keyword = ref('')
const pageIndex = ref(1)
const pageSize = ref(20)
const items = ref<SchoolAwardDisciplineDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; recordType: string; studentId: string;
  code: string; title: string; reason: string; effectiveDate: string; expectedRevision: number
}>({ id: null, recordType: 'AWARD', studentId: '', code: '', title: '', reason: '', effectiveDate: '', expectedRevision: 0 })
const formRules: FormRules = {
  recordType: [{ required: true, message: '请选择类型', trigger: 'change' }],
  studentId: [{ required: true, message: '请选择学生', trigger: 'change' }],
  code: [{ required: true, message: '请填写编号', trigger: 'blur' }],
  title: [{ required: true, message: '请填写标题', trigger: 'blur' }],
  reason: [{ required: true, message: '请填写事由', trigger: 'blur' }],
  effectiveDate: [{ required: true, message: '请选择生效日期', trigger: 'change' }]
}

const commandVisible = ref(false)
const commandSaving = ref(false)
const commandMode = ref<'publish' | 'revoke' | 'cancel'>('publish')
const commandTarget = ref<SchoolAwardDisciplineDto | null>(null)
const commandReason = ref('')

const actionsVisible = ref(false)
const actions = ref<SchoolAwardDisciplineActionDto[]>([])

function mergeStudentOptions(items: SchoolOptionDto[]) {
  const selectedIds = new Set([studentId.value, form.studentId].filter(Boolean))
  const selected = studentOptions.value.filter(item => selectedIds.has(item.id))
  const merged = [...selected, ...items]
  studentOptions.value = merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

async function searchStudents(keyword = '') {
  if (!schoolId.value) {
    studentOptions.value = []
    return
  }
  studentSearching.value = true
  try {
    const result = await getStudentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    mergeStudentOptions(result.items)
  } catch {
    mergeStudentOptions([])
  } finally {
    studentSearching.value = false
  }
}

async function onSchoolChange() {
  studentId.value = undefined
  form.studentId = ''
  studentOptions.value = []
  await searchStudents()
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
    const result = await getAwardDisciplinesApi({
      pageIndex: pageIndex.value, pageSize: pageSize.value, schoolId: schoolId.value,
      studentId: studentId.value || undefined, recordType: recordType.value || undefined,
      status: status.value || undefined, keyword: keyword.value || undefined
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

function openForm(row?: SchoolAwardDisciplineDto) {
  form.id = row?.id ?? null
  form.recordType = row?.recordType ?? 'AWARD'
  form.studentId = row?.studentId ?? ''
  form.code = row?.code ?? ''
  form.title = row?.title ?? ''
  form.reason = row?.reason ?? ''
  form.effectiveDate = row?.effectiveDate ?? ''
  form.expectedRevision = row?.revision ?? 0
  if (row && !studentOptions.value.some(item => item.id === row.studentId)) {
    studentOptions.value.unshift({ id: row.studentId, code: row.studentNo, name: row.studentName })
  }
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    if (form.id) {
      await updateAwardDisciplineApi(form.id, {
        schoolId: schoolId.value, expectedRevision: form.expectedRevision,
        code: form.code.trim().toUpperCase(), title: form.title.trim(),
        reason: form.reason.trim(), effectiveDate: form.effectiveDate
      })
    } else {
      await createAwardDisciplineApi({
        schoolId: schoolId.value, studentId: form.studentId, recordType: form.recordType,
        code: form.code.trim().toUpperCase(), title: form.title.trim(),
        reason: form.reason.trim(), effectiveDate: form.effectiveDate
      })
    }
    formVisible.value = false
    ElMessage.success('记录已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

function openCommand(row: SchoolAwardDisciplineDto, mode: 'publish' | 'revoke' | 'cancel') {
  commandTarget.value = row
  commandMode.value = mode
  commandReason.value = ''
  commandVisible.value = true
}

async function saveCommand() {
  if (!commandTarget.value) return
  if (commandMode.value !== 'publish' && !commandReason.value.trim()) {
    ElMessage.warning('撤销/取消必须填写原因')
    return
  }
  commandSaving.value = true
  try {
    const input = {
      schoolId: commandTarget.value.schoolId,
      commandId: crypto.randomUUID(),
      expectedRevision: commandTarget.value.revision,
      reason: commandReason.value.trim() || null
    }
    if (commandMode.value === 'publish') await publishAwardDisciplineApi(commandTarget.value.id, input)
    else if (commandMode.value === 'revoke') await revokeAwardDisciplineApi(commandTarget.value.id, input)
    else await cancelAwardDisciplineApi(commandTarget.value.id, input)
    commandVisible.value = false
    ElMessage.success('操作完成')
    await loadData()
  } finally {
    commandSaving.value = false
  }
}

async function showActions(row: SchoolAwardDisciplineDto) {
  const result = await getAwardDisciplineActionsApi(row.id, row.schoolId)
  actions.value = result.items
  actionsVisible.value = true
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编号', visible: true },
  { prop: 'title', label: '标题', visible: true },
  { prop: '类型', label: '类型', visible: true },
  { prop: '学生', label: '学生', visible: true },
  { prop: 'effectiveDate', label: '生效日期', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: 'reason', label: '事由', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  await searchStudents()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
