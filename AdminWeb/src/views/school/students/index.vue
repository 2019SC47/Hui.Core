<template>
  <div class="page">
    <header class="page-header">
      <div><h2>学生管理</h2><p>学生学籍档案（学号、班级归属、状态）；被成绩、宿舍、资助引用，删除受阻时改为停用</p></div>
      <el-button type="primary" @click="openForm()">新增学生</el-button>
    </header>

    <div class="toolbar">
      <el-select v-model="query.schoolId" placeholder="全部学校" clearable filterable style="width: 150px" @change="onQuerySchoolChange"><el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" /></el-select>
      <el-select v-model="query.departmentId" placeholder="院系" clearable filterable remote reserve-keyword :remote-method="searchQueryDepartments" :loading="queryDepartmentSearching" style="width: 150px" @change="onQueryDepartmentChange"><el-option v-for="item in queryDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select>
      <el-select v-model="query.majorId" placeholder="专业" clearable filterable remote reserve-keyword :remote-method="searchQueryMajors" :loading="queryMajorSearching" style="width: 150px" @change="onQueryMajorChange"><el-option v-for="item in queryMajorOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select>
      <el-select v-model="query.gradeId" placeholder="年级" clearable filterable remote reserve-keyword :remote-method="searchQueryGrades" :loading="queryGradeSearching" style="width: 130px" @change="onQueryGradeChange"><el-option v-for="item in queryGradeOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select>
      <el-select v-model="query.classId" placeholder="班级" clearable filterable remote reserve-keyword :remote-method="searchQueryClasses" :loading="queryClassSearching" style="width: 150px" @change="search"><el-option v-for="item in queryClassOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select>
      <el-select v-model="query.status" placeholder="状态" clearable style="width: 110px" @change="search"><el-option v-for="item in STUDENT_STATUSES" :key="item.value" :label="item.label" :value="item.value" /></el-select>
      <el-input v-model="query.keyword" placeholder="学号 / 姓名" clearable style="width: 160px" @keyup.enter="search" />
      <el-button @click="search">查询</el-button><el-button @click="resetQuery">重置</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-students-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('studentNo')" prop="studentNo" label="学号" width="130" /><el-table-column v-if="isColVisible('name')" prop="name" label="姓名" width="100" />
      <el-table-column v-if="isColVisible('gender')" prop="gender" label="性别" width="65" align="center"><template #default="{ row }">{{ row.gender || '—' }}</template></el-table-column>
      <el-table-column v-if="isColVisible('departmentName')" prop="departmentName" label="院系" min-width="140" /><el-table-column v-if="isColVisible('majorName')" prop="majorName" label="专业" min-width="150" />
      <el-table-column v-if="isColVisible('gradeName')" prop="gradeName" label="年级" width="100" /><el-table-column v-if="isColVisible('className')" prop="className" label="班级" min-width="140" />
      <el-table-column v-if="isColVisible('enrollmentYear')" prop="enrollmentYear" label="入学年" width="85" align="center" />
      <el-table-column v-if="isColVisible('状态')" label="状态" width="90"><template #default="{ row }">{{ dictLabel(STUDENT_STATUSES, row.status) }}</template></el-table-column>
      <el-table-column v-if="isColVisible('启用')" label="启用" width="75" align="center"><template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag></template></el-table-column>
      <el-table-column label="操作" width="140" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openForm(row as SchoolStudentDto)">编辑</el-button><el-button link type="danger" @click="remove(row as SchoolStudentDto)">删除</el-button></template></el-table-column>
      <template #empty><ErrorState v-if="loadError" @retry="loadData" /><EmptyState v-else description="暂无学生" /></template>
    </el-table>
    <PaginationBar
          :page-index="query.pageIndex ?? 1"
          :page-size="query.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑学生' : '新增学生'" width="680px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="100px">
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="学校" prop="schoolId"><el-select v-model="form.schoolId" filterable style="width: 100%" @change="onSchoolChange"><el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="院系" prop="departmentId"><el-select v-model="form.departmentId" filterable remote reserve-keyword :remote-method="searchFormDepartments" :loading="formDepartmentSearching" style="width: 100%" @change="onDepartmentChange"><el-option v-for="item in formDepartmentOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item></el-col></el-row>
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="专业" prop="majorId"><el-select v-model="form.majorId" filterable remote reserve-keyword :remote-method="searchFormMajors" :loading="formMajorSearching" style="width: 100%" @change="onMajorChange"><el-option v-for="item in formMajorOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item></el-col>
          <el-col :span="12"><el-form-item label="年级" prop="gradeId"><el-select v-model="form.gradeId" filterable remote reserve-keyword :remote-method="searchFormGrades" :loading="formGradeSearching" style="width: 100%" @change="onGradeChange"><el-option v-for="item in formGradeOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item></el-col></el-row>
        <el-form-item label="行政班" prop="classId"><el-select v-model="form.classId" filterable remote reserve-keyword :remote-method="searchFormClasses" :loading="formClassSearching" style="width: 100%"><el-option v-for="item in formClassOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item>
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="学号" prop="studentNo"><el-input v-model="form.studentNo" maxlength="40" /></el-form-item></el-col><el-col :span="12"><el-form-item label="姓名" prop="name"><el-input v-model="form.name" maxlength="100" /></el-form-item></el-col></el-row>
        <el-row :gutter="16"><el-col :span="8"><el-form-item label="性别"><el-select v-model="form.gender" clearable style="width: 100%"><el-option label="男" value="男" /><el-option label="女" value="女" /></el-select></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="入学年份" prop="enrollmentYear"><el-input-number v-model="form.enrollmentYear" :min="1900" :max="3000" controls-position="right" style="width: 100%" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="状态" prop="status"><el-select v-model="form.status" style="width: 100%"><el-option v-for="item in STUDENT_STATUSES" :key="item.value" :label="item.label" :value="item.value" /></el-select></el-form-item></el-col></el-row>
        <el-row :gutter="16"><el-col :span="12"><el-form-item label="入学日期"><el-date-picker v-model="form.enrollmentDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" /></el-form-item></el-col><el-col :span="12"><el-form-item label="毕业日期"><el-date-picker v-model="form.graduationDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" /></el-form-item></el-col></el-row>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="formVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getStudentsApi, saveStudentApi, deleteStudentApi,
  getSchoolDepartmentOptionsApi, getMajorOptionsApi, getGradeOptionsApi, getSchoolClassOptionsApi,
  loadSchoolOptions, STUDENT_STATUSES, dictLabel,
  type SchoolStudentDto, type SchoolStudentQuery, type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const query = reactive<SchoolStudentQuery>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined, departmentId: undefined, majorId: undefined, gradeId: undefined, classId: undefined, status: '' })
const items = ref<SchoolStudentDto[]>([]); const total = ref(0); const loading = ref(false); const loadError = ref(false); const schools = ref<SchoolDto[]>([])
const queryDepartmentOptions = ref<SchoolOptionDto[]>([]); const queryMajorOptions = ref<SchoolOptionDto[]>([]); const queryGradeOptions = ref<SchoolOptionDto[]>([]); const queryClassOptions = ref<SchoolOptionDto[]>([])
const queryDepartmentSearching = ref(false); const queryMajorSearching = ref(false); const queryGradeSearching = ref(false); const queryClassSearching = ref(false)

const formVisible = ref(false); const saving = ref(false); const formRef = ref<FormInstance>()
const formDepartmentOptions = ref<SchoolOptionDto[]>([]); const formMajorOptions = ref<SchoolOptionDto[]>([]); const formGradeOptions = ref<SchoolOptionDto[]>([]); const formClassOptions = ref<SchoolOptionDto[]>([])
const formDepartmentSearching = ref(false); const formMajorSearching = ref(false); const formGradeSearching = ref(false); const formClassSearching = ref(false)
const form = reactive<{ id?: string | null; schoolId: string; departmentId: string; majorId: string; gradeId: string; classId: string; studentNo: string; name: string; gender: string; enrollmentYear: number; enrollmentDate: string | null; graduationDate: string | null; status: string; enabled: boolean }>({
  id: null, schoolId: '', departmentId: '', majorId: '', gradeId: '', classId: '', studentNo: '', name: '', gender: '', enrollmentYear: new Date().getFullYear(), enrollmentDate: null, graduationDate: null, status: 'ACTIVE', enabled: true
})
const formRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }], departmentId: [{ required: true, message: '请选择院系', trigger: 'change' }],
  majorId: [{ required: true, message: '请选择专业', trigger: 'change' }], gradeId: [{ required: true, message: '请选择年级', trigger: 'change' }],
  classId: [{ required: true, message: '请选择行政班（须与院系/专业/年级匹配）', trigger: 'change' }], studentNo: [{ required: true, message: '请填写学号', trigger: 'blur' }],
  name: [{ required: true, message: '请填写姓名', trigger: 'blur' }], enrollmentYear: [{ required: true, message: '请填写入学年份', trigger: 'blur' }], status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedId?: string | null) { const selected = selectedId ? current.filter(x => x.id === selectedId) : []; const merged = [...selected, ...incoming]; return merged.filter((x, i) => merged.findIndex(y => y.id === x.id) === i) }
async function searchQueryDepartments(keyword = '') { queryDepartmentSearching.value = true; try { const r = await getSchoolDepartmentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, keyword: keyword.trim() || undefined }); queryDepartmentOptions.value = mergeById(queryDepartmentOptions.value, r.items, query.departmentId) } finally { queryDepartmentSearching.value = false } }
async function searchQueryMajors(keyword = '') { queryMajorSearching.value = true; try { const r = await getMajorOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, departmentId: query.departmentId, keyword: keyword.trim() || undefined }); queryMajorOptions.value = mergeById(queryMajorOptions.value, r.items, query.majorId) } finally { queryMajorSearching.value = false } }
async function searchQueryGrades(keyword = '') { queryGradeSearching.value = true; try { const r = await getGradeOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, keyword: keyword.trim() || undefined }); queryGradeOptions.value = mergeById(queryGradeOptions.value, r.items, query.gradeId) } finally { queryGradeSearching.value = false } }
async function searchQueryClasses(keyword = '') { queryClassSearching.value = true; try { const r = await getSchoolClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: query.schoolId, departmentId: query.departmentId, majorId: query.majorId, gradeId: query.gradeId, keyword: keyword.trim() || undefined }); queryClassOptions.value = mergeById(queryClassOptions.value, r.items, query.classId) } finally { queryClassSearching.value = false } }
async function searchFormDepartments(keyword = '') { if (!form.schoolId) return; formDepartmentSearching.value = true; try { const r = await getSchoolDepartmentOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined }); formDepartmentOptions.value = mergeById(formDepartmentOptions.value, r.items, form.departmentId) } finally { formDepartmentSearching.value = false } }
async function searchFormMajors(keyword = '') { if (!form.schoolId || !form.departmentId) return; formMajorSearching.value = true; try { const r = await getMajorOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, departmentId: form.departmentId, keyword: keyword.trim() || undefined }); formMajorOptions.value = mergeById(formMajorOptions.value, r.items, form.majorId) } finally { formMajorSearching.value = false } }
async function searchFormGrades(keyword = '') { if (!form.schoolId) return; formGradeSearching.value = true; try { const r = await getGradeOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, keyword: keyword.trim() || undefined }); formGradeOptions.value = mergeById(formGradeOptions.value, r.items, form.gradeId) } finally { formGradeSearching.value = false } }
async function searchFormClasses(keyword = '') { if (!form.schoolId || !form.departmentId || !form.majorId || !form.gradeId) return; formClassSearching.value = true; try { const r = await getSchoolClassOptionsApi({ pageIndex: 1, pageSize: 30, schoolId: form.schoolId, departmentId: form.departmentId, majorId: form.majorId, gradeId: form.gradeId, keyword: keyword.trim() || undefined }); formClassOptions.value = mergeById(formClassOptions.value, r.items, form.classId) } finally { formClassSearching.value = false } }

function onQuerySchoolChange() { query.departmentId = undefined; query.majorId = undefined; query.gradeId = undefined; query.classId = undefined; queryDepartmentOptions.value = []; queryMajorOptions.value = []; queryGradeOptions.value = []; queryClassOptions.value = []; Promise.all([searchQueryDepartments(), searchQueryMajors(), searchQueryGrades(), searchQueryClasses()]); search() }
function onQueryDepartmentChange() { query.majorId = undefined; query.classId = undefined; queryMajorOptions.value = []; queryClassOptions.value = []; Promise.all([searchQueryMajors(), searchQueryClasses()]); search() }
function onQueryMajorChange() { query.classId = undefined; queryClassOptions.value = []; searchQueryClasses(); search() }
function onQueryGradeChange() { query.classId = undefined; queryClassOptions.value = []; searchQueryClasses(); search() }
function onSchoolChange() { form.departmentId = ''; form.majorId = ''; form.gradeId = ''; form.classId = ''; formDepartmentOptions.value = []; formMajorOptions.value = []; formGradeOptions.value = []; formClassOptions.value = []; Promise.all([searchFormDepartments(), searchFormGrades()]) }
function onDepartmentChange() { form.majorId = ''; form.classId = ''; formMajorOptions.value = []; formClassOptions.value = []; searchFormMajors() }
function onMajorChange() { form.classId = ''; formClassOptions.value = []; searchFormClasses() }
function onGradeChange() { form.classId = ''; formClassOptions.value = []; searchFormClasses() }

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() { loading.value = true; loadError.value = false; try { const r = await getStudentsApi({ ...query, keyword: query.keyword || undefined, schoolId: query.schoolId || undefined, departmentId: query.departmentId || undefined, majorId: query.majorId || undefined, gradeId: query.gradeId || undefined, classId: query.classId || undefined, status: query.status || undefined }); items.value = r.items; total.value = r.totalCount } catch { loadError.value = true; items.value = []; total.value = 0 } finally { loading.value = false } }
function search() { query.pageIndex = 1; loadData() }
function resetQuery() { query.schoolId = undefined; query.departmentId = undefined; query.majorId = undefined; query.gradeId = undefined; query.classId = undefined; query.status = ''; query.keyword = ''; queryDepartmentOptions.value = []; queryMajorOptions.value = []; queryGradeOptions.value = []; queryClassOptions.value = []; Promise.all([searchQueryDepartments(), searchQueryMajors(), searchQueryGrades(), searchQueryClasses()]); search() }

function openForm(row?: SchoolStudentDto) {
  form.id = row?.id ?? null; form.schoolId = row?.schoolId ?? ''; form.departmentId = row?.departmentId ?? ''; form.majorId = row?.majorId ?? ''; form.gradeId = row?.gradeId ?? ''; form.classId = row?.classId ?? ''
  form.studentNo = row?.studentNo ?? ''; form.name = row?.name ?? ''; form.gender = row?.gender ?? ''; form.enrollmentYear = row?.enrollmentYear ?? new Date().getFullYear(); form.enrollmentDate = row?.enrollmentDate ?? null; form.graduationDate = row?.graduationDate ?? null; form.status = row?.status ?? 'ACTIVE'; form.enabled = row?.enabled ?? true
  formDepartmentOptions.value = row ? [{ id: row.departmentId, code: '', name: row.departmentName || row.departmentId }] : []; formMajorOptions.value = row ? [{ id: row.majorId, code: '', name: row.majorName || row.majorId }] : []; formGradeOptions.value = row ? [{ id: row.gradeId, code: '', name: row.gradeName || row.gradeId }] : []; formClassOptions.value = row ? [{ id: row.classId, code: '', name: row.className || row.classId }] : []
  formVisible.value = true
  if (form.schoolId) Promise.all([searchFormDepartments(), searchFormGrades()]); if (form.departmentId) searchFormMajors(); if (form.majorId && form.gradeId) searchFormClasses()
}
async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.graduationDate && form.enrollmentDate && form.graduationDate < form.enrollmentDate) { ElMessage.warning('毕业日期不能早于入学日期'); return }
  saving.value = true
  try { await saveStudentApi({ id: form.id, schoolId: form.schoolId, departmentId: form.departmentId, majorId: form.majorId, gradeId: form.gradeId, classId: form.classId, studentNo: form.studentNo.trim(), name: form.name.trim(), gender: form.gender || null, enrollmentYear: form.enrollmentYear, enrollmentDate: form.enrollmentDate || null, graduationDate: form.graduationDate || null, status: form.status, enabled: form.enabled }); formVisible.value = false; ElMessage.success('学生已保存'); await loadData() } finally { saving.value = false }
}
async function remove(row: SchoolStudentDto) { try { await ElMessageBox.confirm(`删除学生「${row.name}」？已有成绩、宿舍、资助等记录将被拒绝，可改为停用。`, '删除学生', { type: 'warning' }) } catch { return }; await deleteStudentApi(row.id); ElMessage.success('学生已删除'); await loadData() }

const columns = ref<GridColumnItem[]>([
  { prop: 'studentNo', label: '学号', visible: true },
  { prop: 'name', label: '姓名', visible: true },
  { prop: 'gender', label: '性别', visible: true },
  { prop: 'departmentName', label: '院系', visible: true },
  { prop: 'majorName', label: '专业', visible: true },
  { prop: 'gradeName', label: '年级', visible: true },
  { prop: 'className', label: '班级', visible: true },
  { prop: 'enrollmentYear', label: '入学年', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '启用', label: '启用', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => { loadSchoolOptions().then(r => { schools.value = r }).catch(() => { schools.value = [] }); await Promise.all([searchQueryDepartments(), searchQueryMajors(), searchQueryGrades(), searchQueryClasses()]); await loadData() })
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
