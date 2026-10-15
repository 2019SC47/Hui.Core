<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>课次管理</h2>
        <p>按课表批量生成实际课次（幂等，可重复执行）；已有考勤记录的课次不能删除，只能取消</p>
      </div>
      <div>
        <el-button type="warning" @click="openGenerate">按课表生成</el-button>
        <el-button type="primary" @click="openForm()">新增课次</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 170px" @change="onSchoolFilterChange">
        <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.termId" placeholder="全部学期" clearable filterable remote reserve-keyword
        :remote-method="searchQueryTerms" :loading="queryTermSearching" style="width: 180px" @change="onTermFilterChange">
        <el-option v-for="item in queryTermOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="query.teachingClassId" placeholder="全部教学班" clearable filterable remote reserve-keyword
        :remote-method="searchQueryClasses" :loading="queryClassSearching" style="width: 200px" @change="search">
        <el-option v-for="item in queryClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
      </el-select>
      <el-date-picker v-model="query.date" type="date" placeholder="上课日期" value-format="YYYY-MM-DD" clearable style="width: 150px" @change="search" />
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in SESSION_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
      <el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-sessions-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('sessionDate')" prop="sessionDate" label="上课日期" width="110" />
      <el-table-column v-if="isColVisible('节次')" label="节次" width="90" align="center"><template #default="{ row }">{{ row.startSection }} - {{ row.endSection }} 节</template></el-table-column>
      <el-table-column v-if="isColVisible('教学班')" label="教学班" min-width="170"><template #default="{ row }">{{ row.teachingClassName || row.teachingClassCode || row.teachingClassId }}</template></el-table-column>
      <el-table-column v-if="isColVisible('教师')" label="教师" width="120"><template #default="{ row }">{{ row.teacherName || row.teacherNo || row.teacherId }}</template></el-table-column>
      <el-table-column v-if="isColVisible('教室')" label="教室" width="150"><template #default="{ row }">{{ row.classroomName || row.classroomCode || row.classroomId }}</template></el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }"><el-tag :type="statusTagIn(row.status, SESSION_STATUS)" effect="light">{{ statusTextIn(row.status, SESSION_STATUS) }}</el-tag></template>
      </el-table-column>
      <el-table-column v-if="isColVisible('来源')" label="来源" width="90">
        <template #default="{ row }"><el-tag v-if="row.sourceType === 'SCHEDULE'" type="info" effect="plain">课表</el-tag><el-tag v-else effect="plain">手工</el-tag></template>
      </el-table-column>
      <el-table-column v-if="isColVisible('topic')" prop="topic" label="课题" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openForm(row as SchoolClassSessionDto)">编辑</el-button>
          <el-button link type="danger" @click="remove(row as SchoolClassSessionDto)">删除</el-button>
        </template>
      </el-table-column>
      <template #empty><ErrorState v-if="loadError" @retry="loadData" /><EmptyState v-else description="暂无课次" /></template>
    </el-table>

    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑课次' : '新增课次'" width="680px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="学校" prop="schoolId">
              <el-select v-model="form.schoolId" filterable style="width: 100%" @change="onFormSchoolChange">
                <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="学期" prop="termId">
              <el-select v-model="form.termId" filterable remote reserve-keyword :remote-method="searchFormTerms" :loading="formTermSearching" style="width: 100%" @change="onFormTermChange">
                <el-option v-for="item in formTermOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="教学班" prop="teachingClassId">
          <el-select v-model="form.teachingClassId" filterable remote reserve-keyword :remote-method="searchFormClasses" :loading="formClassSearching" style="width: 100%" @change="onFormClassChange">
            <el-option v-for="item in formClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="上课日期" prop="sessionDate"><el-date-picker v-model="form.sessionDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="12">
            <el-form-item label="节次" required><div class="section-range"><el-input-number v-model="form.startSection" :min="1" :max="30" controls-position="right" /><span>至</span><el-input-number v-model="form.endSection" :min="1" :max="30" controls-position="right" /></div></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="教师" prop="teacherId">
              <el-select v-model="form.teacherId" filterable remote reserve-keyword :remote-method="searchFormTeachers" :loading="formTeacherSearching" style="width: 100%">
                <el-option v-for="item in formTeacherOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="教室" prop="classroomId">
              <el-select v-model="form.classroomId" filterable remote reserve-keyword :remote-method="searchFormClassrooms" :loading="formClassroomSearching" style="width: 100%">
                <el-option v-for="item in formClassroomOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12"><el-form-item label="状态" prop="status"><el-select v-model="form.status" filterable allow-create default-first-option style="width: 100%"><el-option v-for="(text, key) in SESSION_STATUS" :key="key" :label="text" :value="key" /></el-select></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="课题"><el-input v-model="form.topic" maxlength="200" /></el-form-item></el-col>
        </el-row>
      </el-form>
      <template #footer><el-button @click="formVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="generateVisible" title="按课表生成课次" width="540px" destroy-on-close>
      <el-form ref="generateFormRef" :model="generateForm" :rules="generateRules" label-width="100px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="generateForm.schoolId" filterable style="width: 100%" @change="onGenerateSchoolChange"><el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" /></el-select>
        </el-form-item>
        <el-form-item label="学期" prop="termId">
          <el-select v-model="generateForm.termId" filterable remote reserve-keyword :remote-method="searchGenerateTerms" :loading="generateTermSearching" style="width: 100%" @change="onGenerateTermChange">
            <el-option v-for="item in generateTermOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="教学班">
          <el-select v-model="generateForm.teachingClassId" placeholder="留空生成全部教学班" clearable filterable remote reserve-keyword :remote-method="searchGenerateClasses" :loading="generateClassSearching" style="width: 100%">
            <el-option v-for="item in generateClassOptions" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon title="按学期的课表逐周生成实际课次，已生成的组合自动跳过，可重复执行补齐。" />
      <template #footer><el-button @click="generateVisible = false">取消</el-button><el-button type="primary" :loading="generating" @click="generate">生成</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getSessionsApi, saveSessionApi, deleteSessionApi, generateSessionsApi,
  type SchoolClassSessionDto, type SchoolClassSessionQuery
} from '@/api/school-teaching-operation'
import { getTeachingClassOptionsApi, type SchoolTeachingClassOptionDto } from '@/api/school-teaching'
import {
  loadSchoolOptions, getTermOptionsApi, getTeacherOptionsApi, getClassroomOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const SESSION_STATUS: Record<string, string> = { SCHEDULED: '未上课', COMPLETED: '已完成', CANCELLED: '已取消' }
const query = reactive<SchoolClassSessionQuery>({ pageIndex: 1, pageSize: 20, schoolId: undefined, termId: undefined, teachingClassId: undefined, date: undefined, status: undefined })
const items = ref<SchoolClassSessionDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const schools = ref<SchoolDto[]>([])
const queryTermOptions = ref<SchoolOptionDto[]>([])
const queryClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const queryTermSearching = ref(false)
const queryClassSearching = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const formTermOptions = ref<SchoolOptionDto[]>([])
const formClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const formTeacherOptions = ref<SchoolOptionDto[]>([])
const formClassroomOptions = ref<SchoolOptionDto[]>([])
const formTermSearching = ref(false)
const formClassSearching = ref(false)
const formTeacherSearching = ref(false)
const formClassroomSearching = ref(false)
const form = reactive<{
  id?: string | null; schoolId: string; termId: string; teachingClassId: string;
  sessionDate: string; teacherId: string; classroomId: string;
  startSection: number; endSection: number; status: string; topic: string
}>({ id: null, schoolId: '', termId: '', teachingClassId: '', sessionDate: '', teacherId: '', classroomId: '', startSection: 1, endSection: 2, status: 'SCHEDULED', topic: '' })
const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }], termId: [{ required: true, message: '请选择学期', trigger: 'change' }],
  teachingClassId: [{ required: true, message: '请选择教学班', trigger: 'change' }], sessionDate: [{ required: true, message: '请选择上课日期', trigger: 'change' }],
  teacherId: [{ required: true, message: '请选择教师', trigger: 'change' }], classroomId: [{ required: true, message: '请选择教室', trigger: 'change' }],
  status: [{ required: true, message: '请填写状态', trigger: 'change' }]
}

const generateVisible = ref(false)
const generating = ref(false)
const generateFormRef = ref<FormInstance>()
const generateForm = reactive<{ schoolId: string; termId: string; teachingClassId?: string | null }>({ schoolId: '', termId: '', teachingClassId: null })
const generateRules: FormRules = { schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }], termId: [{ required: true, message: '请选择学期', trigger: 'change' }] }
const generateTermOptions = ref<SchoolOptionDto[]>([])
const generateClassOptions = ref<SchoolTeachingClassOptionDto[]>([])
const generateTermSearching = ref(false)
const generateClassSearching = ref(false)

function mergeById<T extends { id: string }>(current: T[], incoming: T[], selectedId?: string | null): T[] {
  const selected = selectedId ? current.filter(item => item.id === selectedId) : []
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}
async function searchQueryTerms(keyword = '') {
  queryTermSearching.value = true
  try { const r = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, keyword: keyword.trim() || undefined }); queryTermOptions.value = mergeById(queryTermOptions.value, r.items, query.termId) }
  finally { queryTermSearching.value = false }
}
async function searchQueryClasses(keyword = '') {
  queryClassSearching.value = true
  try { const r = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, termId: query.termId, keyword: keyword.trim() || undefined }); queryClassOptions.value = mergeById(queryClassOptions.value, r.items, query.teachingClassId) }
  finally { queryClassSearching.value = false }
}
async function searchFormTerms(keyword = '') {
  if (!form.schoolId) return
  formTermSearching.value = true
  try { const r = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined }); formTermOptions.value = mergeById(formTermOptions.value, r.items, form.termId) }
  finally { formTermSearching.value = false }
}
async function searchFormClasses(keyword = '') {
  if (!form.schoolId || !form.termId) return
  formClassSearching.value = true
  try { const r = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, termId: form.termId, keyword: keyword.trim() || undefined }); formClassOptions.value = mergeById(formClassOptions.value, r.items, form.teachingClassId) }
  finally { formClassSearching.value = false }
}
async function searchFormTeachers(keyword = '') {
  if (!form.schoolId) return
  formTeacherSearching.value = true
  try { const r = await getTeacherOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined }); formTeacherOptions.value = mergeById(formTeacherOptions.value, r.items, form.teacherId) }
  finally { formTeacherSearching.value = false }
}
async function searchFormClassrooms(keyword = '') {
  if (!form.schoolId) return
  formClassroomSearching.value = true
  try { const r = await getClassroomOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined }); formClassroomOptions.value = mergeById(formClassroomOptions.value, r.items, form.classroomId) }
  finally { formClassroomSearching.value = false }
}
async function searchGenerateTerms(keyword = '') {
  if (!generateForm.schoolId) return
  generateTermSearching.value = true
  try { const r = await getTermOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: generateForm.schoolId, keyword: keyword.trim() || undefined }); generateTermOptions.value = mergeById(generateTermOptions.value, r.items, generateForm.termId) }
  finally { generateTermSearching.value = false }
}
async function searchGenerateClasses(keyword = '') {
  if (!generateForm.schoolId || !generateForm.termId) return
  generateClassSearching.value = true
  try { const r = await getTeachingClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: generateForm.schoolId, termId: generateForm.termId, keyword: keyword.trim() || undefined }); generateClassOptions.value = mergeById(generateClassOptions.value, r.items, generateForm.teachingClassId) }
  finally { generateClassSearching.value = false }
}

function onSchoolFilterChange() { query.termId = undefined; query.teachingClassId = undefined; queryTermOptions.value = []; queryClassOptions.value = []; Promise.all([searchQueryTerms(), searchQueryClasses()]); search() }
function onTermFilterChange() { query.teachingClassId = undefined; queryClassOptions.value = []; searchQueryClasses(); search() }
function onFormSchoolChange() { form.termId = ''; form.teachingClassId = ''; form.teacherId = ''; form.classroomId = ''; formTermOptions.value = []; formClassOptions.value = []; formTeacherOptions.value = []; formClassroomOptions.value = []; Promise.all([searchFormTerms(), searchFormTeachers(), searchFormClassrooms()]) }
function onFormTermChange() { form.teachingClassId = ''; formClassOptions.value = []; searchFormClasses() }
function onFormClassChange() {
  const cls = formClassOptions.value.find(item => item.id === form.teachingClassId)
  if (cls?.teacherId) {
    form.teacherId = cls.teacherId
    formTeacherOptions.value = mergeById(formTeacherOptions.value, [{ id: cls.teacherId, code: cls.teacherNo, name: cls.teacherName }], cls.teacherId)
  }
}
function onGenerateSchoolChange() { generateForm.termId = ''; generateForm.teachingClassId = null; generateTermOptions.value = []; generateClassOptions.value = []; searchGenerateTerms() }
function onGenerateTermChange() { generateForm.teachingClassId = null; generateClassOptions.value = []; searchGenerateClasses() }
function openGenerate() { generateVisible.value = true; if (generateForm.schoolId) searchGenerateTerms(); if (generateForm.termId) searchGenerateClasses() }

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true; loadError.value = false
  try {
    const result = await getSessionsApi({ ...query, schoolId: query.schoolId || undefined, termId: query.termId || undefined, teachingClassId: query.teachingClassId || undefined, date: query.date || undefined, status: query.status || undefined })
    items.value = result.items; total.value = result.totalCount
  } catch { loadError.value = true; items.value = []; total.value = 0 }
  finally { loading.value = false }
}
function search() { query.pageIndex = 1; loadData() }
function resetQuery() { query.schoolId = undefined; query.termId = undefined; query.teachingClassId = undefined; query.date = undefined; query.status = undefined; queryTermOptions.value = []; queryClassOptions.value = []; Promise.all([searchQueryTerms(), searchQueryClasses()]); search() }

function openForm(row?: SchoolClassSessionDto) {
  form.id = row?.id ?? null; form.schoolId = row?.schoolId ?? ''; form.termId = row?.termId ?? ''; form.teachingClassId = row?.teachingClassId ?? ''
  form.sessionDate = row?.sessionDate ?? ''; form.teacherId = row?.teacherId ?? ''; form.classroomId = row?.classroomId ?? ''
  form.startSection = row?.startSection ?? 1; form.endSection = row?.endSection ?? 2; form.status = row?.status ?? 'SCHEDULED'; form.topic = row?.topic ?? ''
  formTermOptions.value = row ? [{ id: row.termId, code: '', name: row.termId }] : []
  formClassOptions.value = row ? [{ id: row.teachingClassId, schoolId: row.schoolId, termId: row.termId, offeringId: '', offeringCode: '', offeringName: '', enrollmentEnabled: false, teacherId: row.teacherId, teacherNo: row.teacherNo, teacherName: row.teacherName, code: row.teachingClassCode, name: row.teachingClassName }] : []
  formTeacherOptions.value = row ? [{ id: row.teacherId, code: row.teacherNo, name: row.teacherName }] : []
  formClassroomOptions.value = row ? [{ id: row.classroomId, code: row.classroomCode, name: row.classroomName }] : []
  formVisible.value = true
  if (form.schoolId) Promise.all([searchFormTerms(), searchFormTeachers(), searchFormClassrooms()])
  if (form.termId) searchFormClasses()
}
async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.endSection < form.startSection) { ElMessage.warning('结束节次不能早于开始节次'); return }
  saving.value = true
  try {
    await saveSessionApi({ id: form.id, schoolId: form.schoolId, termId: form.termId, teachingClassId: form.teachingClassId, sessionDate: form.sessionDate, teacherId: form.teacherId, classroomId: form.classroomId, startSection: form.startSection, endSection: form.endSection, status: form.status.trim().toUpperCase(), sourceType: 'MANUAL', topic: form.topic.trim() || null })
    formVisible.value = false; ElMessage.success('课次已保存'); await loadData()
  } finally { saving.value = false }
}
async function generate() {
  if (!generateFormRef.value || !(await generateFormRef.value.validate())) return
  generating.value = true
  try {
    const count = await generateSessionsApi({ schoolId: generateForm.schoolId, termId: generateForm.termId, teachingClassId: generateForm.teachingClassId || null })
    generateVisible.value = false; ElMessage.success(count > 0 ? `已生成 ${count} 个课次` : '没有需要生成的课次（均已存在）'); await loadData()
  } finally { generating.value = false }
}
async function remove(row: SchoolClassSessionDto) {
  try { await ElMessageBox.confirm(`删除 ${row.sessionDate} 的课次？已有考勤记录将被拒绝，可改为取消状态。`, '删除课次', { type: 'warning' }) } catch { return }
  await deleteSessionApi(row.id); ElMessage.success('课次已删除'); await loadData()
}

const columns = ref<GridColumnItem[]>([
  { prop: 'sessionDate', label: '上课日期', visible: true },
  { prop: '节次', label: '节次', visible: true },
  { prop: '教学班', label: '教学班', visible: true },
  { prop: '教师', label: '教师', visible: true },
  { prop: '教室', label: '教室', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '来源', label: '来源', visible: true },
  { prop: 'topic', label: '课题', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  loadSchoolOptions().then(result => { schools.value = result }).catch(() => { schools.value = [] })
  await Promise.all([searchQueryTerms(), searchQueryClasses()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.section-range { display: flex; align-items: center; gap: 8px; }
</style>
