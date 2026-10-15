<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>师生账号绑定</h2>
        <p>把系统用户绑定到教师 / 学生档案；删除不影响档案本身</p>
      </div>
      <el-button type="primary" @click="openForm()">新增绑定</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 200px" @change="search">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.subjectType" placeholder="全部对象" clearable style="width: 130px" @change="search">
        <el-option v-for="item in SUBJECT_TYPES" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-account-bindings-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="160">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('对象类型')" label="对象类型" width="100">
        <template #default="{ row }">{{ dictLabel(SUBJECT_TYPES, row.subjectType) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('对象')" label="对象" min-width="160">
        <template #default="{ row }">{{ subjectLabel(row.subjectType, row.subjectId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('绑定用户')" label="绑定用户" min-width="160">
        <template #default="{ row }">{{ userLabel(row.userId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('创建时间')" label="创建时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolAccountBindingDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolAccountBindingDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无绑定记录" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑绑定' : '新增绑定'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="对象类型" prop="subjectType">
          <el-select v-model="form.subjectType" style="width: 100%" @change="onSubjectTypeChange">
            <el-option v-for="item in SUBJECT_TYPES" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="绑定对象" prop="subjectId">
          <el-select v-model="form.subjectId" filterable remote reserve-keyword :remote-method="searchSubjects"
            :loading="subjectSearching" placeholder="输入姓名 / 工号 / 学号搜索" style="width: 100%">
            <el-option v-for="item in subjectOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="系统用户" prop="userId">
          <el-select v-model="form.userId" filterable remote :remote-method="searchUsers"
            :loading="userSearching" placeholder="输入账号 / 姓名搜索" style="width: 100%">
            <el-option v-for="item in userOptions" :key="item.id" :label="`${item.name}（${item.loginName}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getAccountBindingsApi, saveAccountBindingApi, deleteAccountBindingApi,
  getTeacherOptionsApi, getStudentOptionsApi, loadSchoolOptions, SUBJECT_TYPES, dictLabel,
  type SchoolAccountBindingDto, type SchoolAccountBindingQuery, type SchoolDto,
  type SchoolOptionDto
} from '@/api/school-base'
import { getUsersApi, getUserDetailApi, type UserListItem } from '@/api/system'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolAccountBindingQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, subjectType: '' })
const items = ref<SchoolAccountBindingDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])

/** userId → 展示名；列表出现的用户按页懒解析，避免整表循环请求 */
const userLabels = ref<Record<string, string>>({})

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; subjectType: string; subjectId: string; userId: string; enabled: boolean }>({
  id: null, schoolId: '', subjectType: 'TEACHER', subjectId: '', userId: '', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  subjectType: [{ required: true, message: '请选择对象类型', trigger: 'change' }],
  subjectId: [{ required: true, message: '请选择绑定对象', trigger: 'change' }],
  userId: [{ required: true, message: '请选择系统用户', trigger: 'change' }]
}

const userSearching = ref(false)
const userOptions = ref<UserListItem[]>([])
const subjectSearching = ref(false)
const subjectOptions = ref<SchoolOptionDto[]>([])

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

function subjectLabel(subjectType: string, subjectId: string): string {
  const row = items.value.find(item => item.subjectType === subjectType && item.subjectId === subjectId)
  return row?.subjectName ? `${row.subjectName}（${row.subjectCode}）` : subjectId
}

function userLabel(id: string): string {
  return userLabels.value[id] || id
}

async function searchUsers(keyword: string) {
  if (!keyword) {
    userOptions.value = []
    return
  }
  userSearching.value = true
  try {
    const result = await getUsersApi({ pageIndex: 1, pageSize: 50, keyword })
    userOptions.value = result.items
  } catch {
    userOptions.value = []
  } finally {
    userSearching.value = false
  }
}

/** 解析当前页出现但尚未缓存的用户名，最多 pageSize 次详情请求，仅首次出现时发生 */
async function resolveUserLabels() {
  const missing = [...new Set(items.value.map(item => item.userId))].filter(id => !userLabels.value[id])
  for (const id of missing) {
    try {
      const detail = await getUserDetailApi(id)
      userLabels.value[id] = `${detail.name}（${detail.loginName}）`
    } catch {
      userLabels.value[id] = id
    }
  }
}

function onSchoolChange() {
  form.subjectId = ''
  subjectOptions.value = []
}

function onSubjectTypeChange() {
  form.subjectId = ''
  subjectOptions.value = []
  searchSubjects()
}

function mergeSubjectOptions(items: SchoolOptionDto[]) {
  const selected = subjectOptions.value.filter(item => item.id === form.subjectId)
  const merged = [...selected, ...items]
  subjectOptions.value = merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

async function searchSubjects(keyword = '') {
  if (!form.schoolId) {
    subjectOptions.value = []
    return
  }
  subjectSearching.value = true
  try {
    const query = { pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined }
    const result = form.subjectType === 'TEACHER'
      ? await getTeacherOptionsApi(query)
      : await getStudentOptionsApi(query)
    mergeSubjectOptions(result.items)
  } catch {
    mergeSubjectOptions([])
  } finally {
    subjectSearching.value = false
  }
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
    const result = await getAccountBindingsApi({ ...query, schoolId: query.schoolId || undefined, subjectType: query.subjectType || undefined })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
  await resolveUserLabels()
}

function search() { query.pageIndex = 1; loadData() }

function resetQuery() {
  query.schoolId = undefined
  query.subjectType = ''
  search()
}

function openForm(row?: SchoolAccountBindingDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.subjectType = row?.subjectType ?? 'TEACHER'
  form.subjectId = row?.subjectId ?? ''
  form.userId = row?.userId ?? ''
  form.enabled = row?.enabled ?? true
  userOptions.value = []
  subjectOptions.value = row
    ? [{ id: row.subjectId, code: row.subjectCode, name: row.subjectName }]
    : []
  formVisible.value = true
  if (!row) searchSubjects()
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveAccountBindingApi({
      id: form.id, schoolId: form.schoolId, subjectType: form.subjectType,
      subjectId: form.subjectId, userId: form.userId, enabled: form.enabled
    })
    if (form.userId) {
      const user = userOptions.value.find(item => item.id === form.userId)
      if (user) userLabels.value[form.userId] = `${user.name}（${user.loginName}）`
    }
    formVisible.value = false
    ElMessage.success('绑定已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolAccountBindingDto) {
  try {
    await ElMessageBox.confirm('删除该绑定记录？教师 / 学生档案本身不受影响。', '删除绑定', { type: 'warning' })
  } catch { return }
  await deleteAccountBindingApi(row.id)
  ElMessage.success('绑定已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学校', label: '学校', visible: true },
  { prop: '对象类型', label: '对象类型', visible: true },
  { prop: '对象', label: '对象', visible: true },
  { prop: '绑定用户', label: '绑定用户', visible: true },
  { prop: '启用', label: '启用', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
