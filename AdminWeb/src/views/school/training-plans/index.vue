<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>培养方案</h2>
        <p>专业+年级+版本唯一；发布后冻结不可改，毕业审查只认已发布版本</p>
      </div>
      <div>
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px; margin-right: 8px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openForm()">新建方案</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="majorId" placeholder="全部专业" clearable filterable remote reserve-keyword
        :remote-method="searchMajorOptions" :loading="majorSearching" style="width: 190px" @change="search">
        <el-option v-for="item in majorOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="gradeId" placeholder="全部年级" clearable filterable remote reserve-keyword
        :remote-method="searchGradeOptions" :loading="gradeSearching" style="width: 170px" @change="search">
        <el-option v-for="item in gradeOptions" :key="item.id" :label="item.name" :value="item.id" />
      </el-select>
      <el-select v-model="status" placeholder="全部状态" clearable style="width: 120px" @change="search">
        <el-option v-for="(text, key) in PLAN_STATUS" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-training-plans-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('majorName')" prop="majorName" label="专业" min-width="160" />
      <el-table-column v-if="isColVisible('gradeName')" prop="gradeName" label="年级" width="130" />
      <el-table-column v-if="isColVisible('版本')" label="版本" width="80" align="center">
        <template #default="{ row }">V{{ row.versionNo }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('requiredCredits')" prop="requiredCredits" label="毕业总学分" width="110" align="right" />
      <el-table-column v-if="isColVisible('passScore')" prop="passScore" label="及格线" width="90" align="right" />
      <el-table-column v-if="isColVisible('课程数')" label="课程数" width="90" align="center">
        <template #default="{ row }">{{ row.items.length }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('状态')" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.status, PLAN_STATUS)" effect="light">{{ statusTextIn(row.status, PLAN_STATUS) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('发布时间')" label="发布时间" width="170">
        <template #default="{ row }">{{ row.publishedAt ? fmtDateTime(row.publishedAt) : '—' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as SchoolTrainingPlanDto)">明细</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="primary" @click="openForm(row as SchoolTrainingPlanDto)">编辑</el-button>
          <el-button v-if="row.status === 'DRAFT'" link type="success" @click="publish(row as SchoolTrainingPlanDto)">发布</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无培养方案" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="pageIndex ?? 1"
          :page-size="pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="formVisible" :title="form.id ? '编辑培养方案' : '新建培养方案'" width="860px" destroy-on-close>
      <el-form ref="formRef" :model="form" :rules="formRules" label-width="110px">
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="专业" prop="majorId">
              <el-select v-model="form.majorId" filterable remote reserve-keyword :remote-method="searchMajorOptions"
                :loading="majorSearching" style="width: 100%" :disabled="!!form.id">
                <el-option v-for="item in majorOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="年级" prop="gradeId">
              <el-select v-model="form.gradeId" filterable remote reserve-keyword :remote-method="searchGradeOptions"
                :loading="gradeSearching" style="width: 100%" :disabled="!!form.id">
                <el-option v-for="item in gradeOptions" :key="item.id" :label="item.name" :value="item.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="版本号" prop="versionNo">
              <el-input-number v-model="form.versionNo" :min="1" controls-position="right" style="width: 100%" :disabled="!!form.id" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="毕业总学分" prop="requiredCredits">
              <el-input-number v-model="form.requiredCredits" :min="0.01" :max="99999.99" :precision="2" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="及格线" prop="passScore">
              <el-input-number v-model="form.passScore" :min="1" :max="100" :precision="1" controls-position="right" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="课程明细">
          <el-button size="small" type="primary" plain @click="addLine">添加课程</el-button>
        </el-form-item>
        <el-table :data="form.lines" border size="small" class="line-table">
          <el-table-column label="课程" min-width="220">
            <template #default="{ $index }">
              <el-select v-model="form.lines[$index].courseId" filterable remote reserve-keyword size="small"
                :remote-method="searchCourseOptions" :loading="courseSearching" @change="onLineCourseChange($index)">
                <el-option v-for="item in courseOptions" :key="item.id"
                  :label="`${item.name}（${item.credits ?? '—'}学分）`" :value="item.id" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="必修" width="80" align="center">
            <template #default="{ $index }">
              <el-switch v-model="form.lines[$index].required" size="small" />
            </template>
          </el-table-column>
          <el-table-column label="最低学分" width="150">
            <template #default="{ $index }">
              <el-input-number v-model="form.lines[$index].minCredits" :min="0.01" :max="999.99" :precision="2" size="small" controls-position="right" style="width: 100%" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" align="center">
            <template #default="{ $index }">
              <el-button link type="danger" size="small" @click="form.lines.splice($index, 1)">移除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-alert v-if="creditHint" :type="creditHint.ok ? 'success' : 'error'" :closable="false" show-icon class="credit-hint"
          :title="creditHint.text" />
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="培养方案明细" width="720px" destroy-on-close>
      <el-descriptions :column="3" border class="review-info">
        <el-descriptions-item label="专业">{{ detail?.majorName }}</el-descriptions-item>
        <el-descriptions-item label="年级">{{ detail?.gradeName }}</el-descriptions-item>
        <el-descriptions-item label="版本">V{{ detail?.versionNo }}</el-descriptions-item>
        <el-descriptions-item label="毕业总学分">{{ detail?.requiredCredits }}</el-descriptions-item>
        <el-descriptions-item label="及格线">{{ detail?.passScore }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ detail ? (PLAN_STATUS[detail.status] || detail.status) : '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="detail?.items || []" border size="small">
        <el-table-column prop="lineNo" label="行号" width="70" align="center" />
        <el-table-column prop="courseCode" label="课程编码" width="120" />
        <el-table-column prop="courseName" label="课程" min-width="180" />
        <el-table-column prop="courseCredits" label="课程学分" width="100" align="right" />
        <el-table-column label="必修" width="80" align="center">
          <template #default="{ row }">{{ row.required ? '是' : '否' }}</template>
        </el-table-column>
        <el-table-column prop="minCredits" label="最低学分" width="100" align="right" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getTrainingPlansApi, saveTrainingPlanApi, publishTrainingPlanApi,
  type SchoolTrainingPlanDto
} from '@/api/school-affairs'
import {
  loadSchoolOptions, getMajorOptionsApi, getGradeOptionsApi, getCourseOptionsApi,
  type SchoolDto, type SchoolOptionDto
} from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const PLAN_STATUS: Record<string, string> = { DRAFT: '草稿', PUBLISHED: '已发布' }

const schools = ref<SchoolDto[]>([])
const schoolId = ref('')
const majorId = ref<string | undefined>()
const gradeId = ref<string | undefined>()
const status = ref<string | undefined>()
const pageIndex = ref(1)
const pageSize = ref(20)
const items = ref<SchoolTrainingPlanDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const formVisible = ref(false)
const saving = ref(false)
const formRef = ref<FormInstance>()
const form = reactive<{
  id?: string | null; majorId: string; gradeId: string; versionNo: number;
  requiredCredits: number; passScore: number; expectedRevision: number;
  lines: { courseId: string; required: boolean; minCredits: number }[]
}>({
  id: null, majorId: '', gradeId: '', versionNo: 1, requiredCredits: 0, passScore: 60,
  expectedRevision: 0, lines: []
})
const formRules: FormRules = {
  majorId: [{ required: true, message: '请选择专业', trigger: 'change' }],
  gradeId: [{ required: true, message: '请选择年级', trigger: 'change' }],
  versionNo: [{ required: true, message: '请填写版本号', trigger: 'change' }],
  requiredCredits: [{ required: true, message: '请填写毕业总学分', trigger: 'change' }],
  passScore: [{ required: true, message: '请填写及格线', trigger: 'change' }]
}

const detailVisible = ref(false)
const detail = ref<SchoolTrainingPlanDto | null>(null)

const majorOptions = ref<SchoolOptionDto[]>([])
const gradeOptions = ref<SchoolOptionDto[]>([])
const courseOptions = ref<SchoolOptionDto[]>([])
const majorSearching = ref(false)
const gradeSearching = ref(false)
const courseSearching = ref(false)

function mergeById(current: SchoolOptionDto[], incoming: SchoolOptionDto[], selectedIds: string[]): SchoolOptionDto[] {
  const selected = current.filter(item => selectedIds.includes(item.id))
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

async function searchMajorOptions(keyword = '') {
  if (!schoolId.value) return
  majorSearching.value = true
  try {
    const result = await getMajorOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    majorOptions.value = mergeById(majorOptions.value, result.items, [majorId.value || '', form.majorId].filter(Boolean))
  } finally { majorSearching.value = false }
}

async function searchGradeOptions(keyword = '') {
  if (!schoolId.value) return
  gradeSearching.value = true
  try {
    const result = await getGradeOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    gradeOptions.value = mergeById(gradeOptions.value, result.items, [gradeId.value || '', form.gradeId].filter(Boolean))
  } finally { gradeSearching.value = false }
}

async function searchCourseOptions(keyword = '') {
  if (!schoolId.value) return
  courseSearching.value = true
  try {
    const result = await getCourseOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    courseOptions.value = mergeById(courseOptions.value, result.items, form.lines.map(line => line.courseId).filter(Boolean))
  } finally { courseSearching.value = false }
}

const creditHint = computed(() => {
  if (form.lines.length === 0) return null
  let requiredSum = 0
  let totalSum = 0
  for (const line of form.lines) {
    if (!line.courseId) continue
    totalSum += line.minCredits
    if (line.required) requiredSum += line.minCredits
  }
  const parts: string[] = []
  const okRequired = form.requiredCredits >= requiredSum
  const okTotal = form.requiredCredits <= totalSum
  parts.push(`必修最低学分合计 ${requiredSum}`)
  parts.push(`全部课程最低学分合计 ${totalSum}`)
  if (!okRequired) parts.push('毕业总学分不能低于必修最低学分合计')
  if (!okTotal) parts.push('毕业总学分不能超过课程可取得学分合计')
  return { ok: okRequired && okTotal, text: parts.join('；') }
})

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
    const result = await getTrainingPlansApi({
      pageIndex: pageIndex.value, pageSize: pageSize.value, schoolId: schoolId.value,
      majorId: majorId.value || undefined, gradeId: gradeId.value || undefined, status: status.value || undefined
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

function onSchoolChange() {
  majorId.value = undefined
  gradeId.value = undefined
  majorOptions.value = []
  gradeOptions.value = []
  courseOptions.value = []
  Promise.all([searchMajorOptions(), searchGradeOptions(), searchCourseOptions()])
  search()
}

function addLine() {
  form.lines.push({ courseId: '', required: true, minCredits: 1 })
  searchCourseOptions()
}

/** 选课程带入学分默认值（Core 要求 minCredits ≤ 课程学分） */
function onLineCourseChange(index: number) {
  const course = courseOptions.value.find(item => item.id === form.lines[index].courseId)
  if (course?.credits != null) form.lines[index].minCredits = course.credits
}

function openForm(row?: SchoolTrainingPlanDto) {
  form.id = row?.id ?? null
  form.majorId = row?.majorId ?? ''
  form.gradeId = row?.gradeId ?? ''
  form.versionNo = row?.versionNo ?? 1
  form.requiredCredits = row?.requiredCredits ?? 0
  form.passScore = row?.passScore ?? 60
  form.expectedRevision = row?.revision ?? 0
  form.lines = row ? row.items.map(item => ({ courseId: item.courseId, required: item.required, minCredits: item.minCredits })) : []
  if (row) {
    majorOptions.value = mergeById(majorOptions.value, [{ id: row.majorId, code: '', name: row.majorName }], [row.majorId])
    gradeOptions.value = mergeById(gradeOptions.value, [{ id: row.gradeId, code: '', name: row.gradeName }], [row.gradeId])
    courseOptions.value = mergeById(courseOptions.value, row.items.map(item => ({
      id: item.courseId, code: item.courseCode, name: item.courseName, credits: item.courseCredits
    })), row.items.map(item => item.courseId))
  }
  formVisible.value = true
  Promise.all([searchMajorOptions(), searchGradeOptions(), searchCourseOptions()])
}

async function save() {
  if (!formRef.value || !(await formRef.value.validate())) return
  if (form.lines.length === 0) {
    ElMessage.warning('培养方案课程不能为空')
    return
  }
  if (form.lines.some(line => !line.courseId)) {
    ElMessage.warning('存在未选择课程的明细行')
    return
  }
  const courseIds = form.lines.map(line => line.courseId)
  if (new Set(courseIds).size !== courseIds.length) {
    ElMessage.warning('培养方案课程不能重复')
    return
  }
  saving.value = true
  try {
    await saveTrainingPlanApi({
      id: form.id, schoolId: schoolId.value, majorId: form.majorId, gradeId: form.gradeId,
      versionNo: form.versionNo, requiredCredits: form.requiredCredits, passScore: form.passScore,
      expectedRevision: form.expectedRevision,
      items: form.lines.map(line => ({ courseId: line.courseId, required: line.required, minCredits: line.minCredits }))
    })
    formVisible.value = false
    ElMessage.success('培养方案已保存')
    await loadData()
  } finally {
    saving.value = false
  }
}

async function publish(row: SchoolTrainingPlanDto) {
  try {
    await ElMessageBox.confirm(
      `发布「${row.majorName} ${row.gradeName} V${row.versionNo}」？发布后不可修改，毕业审查将使用该版本。`,
      '发布培养方案', { type: 'warning' })
  } catch { return }
  await publishTrainingPlanApi(row.id, {
    schoolId: row.schoolId, commandId: crypto.randomUUID(), expectedRevision: row.revision
  })
  ElMessage.success('培养方案已发布')
  await loadData()
}

function openDetail(row: SchoolTrainingPlanDto) {
  detail.value = row
  detailVisible.value = true
}

const columns = ref<GridColumnItem[]>([
  { prop: 'majorName', label: '专业', visible: true },
  { prop: 'gradeName', label: '年级', visible: true },
  { prop: '版本', label: '版本', visible: true },
  { prop: 'requiredCredits', label: '毕业总学分', visible: true },
  { prop: 'passScore', label: '及格线', visible: true },
  { prop: '课程数', label: '课程数', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: '发布时间', label: '发布时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  await Promise.all([searchMajorOptions(), searchGradeOptions(), searchCourseOptions()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.line-table { margin-bottom: 12px; }
.credit-hint { margin-bottom: 8px; }
.review-info { margin-bottom: 16px; }
</style>
