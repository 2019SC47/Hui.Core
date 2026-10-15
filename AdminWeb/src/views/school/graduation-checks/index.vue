<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>毕业资格审核</h2>
        <p>基于已发布培养方案 + 已发布成绩生成审查快照；单次最多 500 名学生，审查结果含问题清单</p>
      </div>
      <div>
        <el-select v-model="schoolId" placeholder="请选择学校" filterable remote reserve-keyword
          :remote-method="searchSchools" :loading="schoolSearching" style="width: 200px; margin-right: 8px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openRun">发起审查</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="planId" placeholder="全部培养方案" clearable filterable remote reserve-keyword
        :remote-method="searchPlans" :loading="planSearching" style="width: 260px" @change="search">
        <el-option v-for="item in plans" :key="item.id"
          :label="`${item.majorName} ${item.gradeName} V${item.versionNo}`" :value="item.id" />
      </el-select>
      <el-select v-model="result" placeholder="全部结果" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in CHECK_RESULT" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-graduation-checks-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="items" border>
      <el-table-column v-if="isColVisible('studentNo')" prop="studentNo" label="学号" width="120" />
      <el-table-column v-if="isColVisible('studentName')" prop="studentName" label="学生" width="110" />
      <el-table-column v-if="isColVisible('培养方案')" label="培养方案" min-width="200">
        <template #default="{ row }">{{ row.trainingPlanLabel }} V{{ row.trainingPlanVersion }}（规则 {{ row.ruleVersion }}）</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('结果')" label="结果" width="110">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.result, CHECK_RESULT)" effect="light">{{ statusTextIn(row.result, CHECK_RESULT) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('问题数')" label="问题数" width="90" align="center">
        <template #default="{ row }">{{ row.issues.length }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('审查时间')" label="审查时间" width="170">
        <template #default="{ row }">{{ fmtDateTime(row.checkedAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="90" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="showIssues(row as SchoolGraduationCheckDto)">明细</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无审查结果" />
      </template>
    </el-table>

    <PaginationBar
          :page-index="pageIndex ?? 1"
          :page-size="pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />

    <el-dialog v-model="runVisible" title="发起毕业审查" width="640px" destroy-on-close>
      <el-form ref="runFormRef" :model="runForm" :rules="runRules" label-width="100px">
        <el-form-item label="培养方案" prop="trainingPlanId">
          <el-select v-model="runForm.trainingPlanId" filterable remote reserve-keyword :remote-method="searchPlans"
            :loading="planSearching" style="width: 100%">
            <el-option v-for="item in plans" :key="item.id"
              :label="`${item.majorName} ${item.gradeName} V${item.versionNo}`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="审查学生" prop="studentIds">
          <el-select v-model="runForm.studentIds" multiple filterable remote reserve-keyword :remote-method="searchStudents"
            :loading="studentSearching" style="width: 100%" placeholder="输入姓名 / 学号搜索，可多次搜索累积选择（最多 500 人）">
            <el-option v-for="item in students" :key="item.id" :label="`${item.name}（${item.code}）`" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <el-alert type="info" :closable="false" show-icon
        title="只能使用已发布培养方案；审查基于已发布成绩，草稿/已提交成绩不会计入。" />
      <template #footer>
        <el-button @click="runVisible = false">取消</el-button>
        <el-button type="primary" :loading="runSaving" @click="saveRun">开始审查</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="issuesVisible" title="审查问题明细" width="640px" destroy-on-close>
      <el-descriptions :column="2" border class="review-info">
        <el-descriptions-item label="学生">{{ issueTarget ? `${issueTarget.studentName}（${issueTarget.studentNo}）` : '—' }}</el-descriptions-item>
        <el-descriptions-item label="结果">{{ issueTarget ? (CHECK_RESULT[issueTarget.result] || issueTarget.result) : '—' }}</el-descriptions-item>
      </el-descriptions>
      <el-table :data="issueTarget?.issues || []" border size="small">
        <el-table-column prop="code" label="问题码" width="160" />
        <el-table-column prop="message" label="说明" min-width="240" />
        <template #empty><EmptyState description="无问题（满足毕业条件）" /></template>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getGraduationChecksApi, runGraduationChecksApi, getTrainingPlanOptionsApi,
  type SchoolGraduationCheckDto, type SchoolTrainingPlanOptionDto
} from '@/api/school-affairs'
import { getSchoolOptionsApi, getStudentOptionsApi, type SchoolOptionDto } from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const CHECK_RESULT: Record<string, string> = { PASS: '通过', FAIL: '未通过' }

const schools = ref<SchoolOptionDto[]>([])
const students = ref<SchoolOptionDto[]>([])
const plans = ref<SchoolTrainingPlanOptionDto[]>([])
const schoolSearching = ref(false)
const studentSearching = ref(false)
const planSearching = ref(false)
const schoolId = ref('')
const planId = ref<string | undefined>()
const result = ref<string | undefined>()
const pageIndex = ref(1)
const pageSize = ref(20)
const items = ref<SchoolGraduationCheckDto[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const runVisible = ref(false)
const runSaving = ref(false)
const runFormRef = ref<FormInstance>()
const runForm = reactive<{ trainingPlanId: string; studentIds: string[] }>({ trainingPlanId: '', studentIds: [] })
const runRules: FormRules = {
  trainingPlanId: [{ required: true, message: '请选择培养方案', trigger: 'change' }],
  studentIds: [{ required: true, type: 'array', min: 1, message: '请选择审查学生', trigger: 'change' }]
}

const issuesVisible = ref(false)
const issueTarget = ref<SchoolGraduationCheckDto | null>(null)

function mergeOptions<T extends { id: string }>(current: T[], incoming: T[], selectedIds: string[]): T[] {
  const selected = current.filter(item => selectedIds.includes(item.id))
  const merged = [...selected, ...incoming]
  return merged.filter((item, index) => merged.findIndex(other => other.id === item.id) === index)
}

async function searchSchools(keyword = '') {
  schoolSearching.value = true
  try {
    const result = await getSchoolOptionsApi({ pageIndex: 1, pageSize: 30, keyword: keyword.trim() || undefined })
    schools.value = mergeOptions(schools.value, result.items, [schoolId.value])
  } finally { schoolSearching.value = false }
}

async function searchPlans(keyword = '') {
  if (!schoolId.value) { plans.value = []; return }
  planSearching.value = true
  try {
    const result = await getTrainingPlanOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      status: 'PUBLISHED', keyword: keyword.trim() || undefined
    })
    plans.value = mergeOptions(plans.value, result.items, [planId.value || '', runForm.trainingPlanId])
  } finally { planSearching.value = false }
}

async function searchStudents(keyword = '') {
  if (!schoolId.value) { students.value = []; return }
  studentSearching.value = true
  try {
    const result = await getStudentOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    students.value = mergeOptions(students.value, result.items, runForm.studentIds)
  } finally { studentSearching.value = false }
}

async function onSchoolChange() {
  planId.value = undefined
  runForm.trainingPlanId = ''
  runForm.studentIds = []
  plans.value = []
  students.value = []
  await Promise.all([searchPlans(), searchStudents()])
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
    const checkResult = await getGraduationChecksApi({
      pageIndex: pageIndex.value, pageSize: pageSize.value, schoolId: schoolId.value,
      trainingPlanId: planId.value || undefined, result: result.value || undefined
    })
    items.value = checkResult.items
    total.value = checkResult.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() { pageIndex.value = 1; loadData() }

async function openRun() {
  runForm.trainingPlanId = ''
  runForm.studentIds = []
  await Promise.all([searchPlans(), searchStudents()])
  runVisible.value = true
}

async function saveRun() {
  if (!runFormRef.value || !(await runFormRef.value.validate())) return
  runSaving.value = true
  try {
    const created = await runGraduationChecksApi({
      schoolId: schoolId.value, trainingPlanId: runForm.trainingPlanId,
      commandId: crypto.randomUUID(), studentIds: runForm.studentIds
    })
    runVisible.value = false
    const passCount = created.filter(item => item.result === 'PASS').length
    ElMessage.success(`审查完成：${created.length} 人，通过 ${passCount} 人`)
    await loadData()
  } finally {
    runSaving.value = false
  }
}

function showIssues(row: SchoolGraduationCheckDto) {
  issueTarget.value = row
  issuesVisible.value = true
}

const columns = ref<GridColumnItem[]>([
  { prop: 'studentNo', label: '学号', visible: true },
  { prop: 'studentName', label: '学生', visible: true },
  { prop: '培养方案', label: '培养方案', visible: true },
  { prop: '结果', label: '结果', visible: true },
  { prop: '问题数', label: '问题数', visible: true },
  { prop: '审查时间', label: '审查时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  await searchSchools().catch(() => { schools.value = [] })
  if (schools.value.length > 0) schoolId.value = schools.value[0].id
  await Promise.all([searchPlans(), searchStudents()])
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
</style>
