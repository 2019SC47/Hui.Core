<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>教室管理</h2>
        <p>校区下教学楼教室与容量；被排课引用，删除受阻时改为停用</p>
      </div>
      <el-button type="primary" @click="openForm()">新增教室</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 180px" @change="onQuerySchoolChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.campusId" placeholder="全部校区" clearable filterable remote
        :remote-method="searchQueryCampuses" :loading="queryCampusSearching" style="width: 180px" @change="search">
        <el-option v-for="item in queryCampusOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-input v-model="query.keyword" placeholder="名称 / 楼栋 / 房号关键词" clearable style="width: 220px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-classrooms-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('学校')" label="学校" min-width="140">
        <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('校区')" label="校区" min-width="140">
        <template #default="{ row }">{{ row.campusName || '—' }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('buildingName')" prop="buildingName" label="教学楼" min-width="140" />
      <el-table-column prop="roomNo" label="房号" width="110" />
      <el-table-column prop="name" label="名称" min-width="160" />
      <el-table-column prop="capacity" label="容量" width="80" align="right" />
      <el-table-column prop="classroomType" label="类型" width="100">
        <template #default="{ row }">{{ row.classroomType || '—' }}</template>
      </el-table-column>
      <el-table-column label="启用" width="80" align="center">
        <template #default="{ row }">
          <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolClassroomDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolClassroomDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无教室" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑教室' : '新增教室'" width="560px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="90px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
            <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="校区" prop="campusId">
          <el-select v-model="form.campusId" filterable remote :remote-method="searchFormCampuses"
            :loading="formCampusSearching" style="width: 100%">
            <el-option v-for="item in formCampusOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教学楼" prop="buildingName"><el-input v-model="form.buildingName" maxlength="100" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="房号" prop="roomNo"><el-input v-model="form.roomNo" maxlength="50" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" maxlength="150" /></el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="容量" prop="capacity">
              <el-input-number v-model="form.capacity" :min="0" :max="10000" controls-position="right" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="类型">
              <el-input v-model="form.classroomType" maxlength="30" placeholder="如 多媒体教室" />
            </el-form-item>
          </el-col>
        </el-row>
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
  getClassroomsApi, saveClassroomApi, deleteClassroomApi,
  getCampusOptionsApi, loadSchoolOptions,
  type SchoolClassroomDto, type SchoolClassroomQuery, type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolClassroomQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, campusId: undefined })
const items = ref<SchoolClassroomDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryCampusOptions = ref<SchoolOptionDto[]>([])
const formCampusOptions = ref<SchoolOptionDto[]>([])
const queryCampusSearching = ref(false)
const formCampusSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{ id?: string | null; schoolId: string; campusId: string; buildingName: string; roomNo: string; name: string; capacity: number; classroomType: string; enabled: boolean }>({
  id: null, schoolId: '', campusId: '', buildingName: '', roomNo: '', name: '', capacity: 0, classroomType: '', enabled: true
})

const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  campusId: [{ required: true, message: '请选择校区', trigger: 'change' }],
  buildingName: [{ required: true, message: '请填写教学楼', trigger: 'blur' }],
  roomNo: [{ required: true, message: '请填写房号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return schools.value.find(item => item.id === id)?.name || id
}

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedId?: string | null) {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  return Array.from(new Map([...selected, ...incoming].map(item => [item.id, item])).values())
}

async function searchQueryCampuses(keyword = '') {
  queryCampusSearching.value = true
  try {
    const result = await getCampusOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: query.schoolId || undefined,
      keyword: keyword.trim() || undefined
    })
    queryCampusOptions.value = mergeById(queryCampusOptions.value, result.items, query.campusId)
  } finally {
    queryCampusSearching.value = false
  }
}

async function searchFormCampuses(keyword = '') {
  if (!form.schoolId) return
  formCampusSearching.value = true
  try {
    const result = await getCampusOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: form.schoolId,
      keyword: keyword.trim() || undefined
    })
    formCampusOptions.value = mergeById(formCampusOptions.value, result.items, form.campusId)
  } finally {
    formCampusSearching.value = false
  }
}

function onQuerySchoolChange() {
  query.campusId = undefined
  queryCampusOptions.value = []
  searchQueryCampuses()
  search()
}

function onFormSchoolChange() {
  form.campusId = ''
  formCampusOptions.value = []
  searchFormCampuses()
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
    const result = await getClassroomsApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined, campusId: query.campusId || undefined })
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
  query.schoolId = undefined
  query.campusId = undefined
  query.keyword = ''
  search()
}

function openForm(row?: SchoolClassroomDto) {
  form.id = row?.id ?? null
  form.schoolId = row?.schoolId ?? ''
  form.campusId = row?.campusId ?? ''
  form.buildingName = row?.buildingName ?? ''
  form.roomNo = row?.roomNo ?? ''
  form.name = row?.name ?? ''
  form.capacity = row?.capacity ?? 0
  form.classroomType = row?.classroomType ?? ''
  form.enabled = row?.enabled ?? true
  formCampusOptions.value = row ? [{ id: row.campusId, code: '', name: row.campusName }] : []
  if (form.schoolId) searchFormCampuses()
  formVisible.value = true
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  saving.value = true
  try {
    await saveClassroomApi({
      id: form.id, schoolId: form.schoolId, campusId: form.campusId,
      buildingName: form.buildingName.trim(), roomNo: form.roomNo.trim(), name: form.name.trim(),
      capacity: form.capacity, classroomType: form.classroomType.trim() || null, enabled: form.enabled
    })
    formVisible.value = false
    ElMessage.success('教室已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function remove(row: SchoolClassroomDto) {
  try {
    await ElMessageBox.confirm(`删除教室「${row.name}」？已被排课引用将被拒绝，可改为停用。`, '删除教室', { type: 'warning' })
  } catch { return }
  await deleteClassroomApi(row.id)
  ElMessage.success('教室已删除')
  await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: '学校', label: '学校', visible: true },
  { prop: '校区', label: '校区', visible: true },
  { prop: 'buildingName', label: '教学楼', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await searchQueryCampuses()
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
