<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>School 概览</h2>
        <p>学校运行全貌：规模 / 宿舍 / 成绩进度 / 学期运行 / 院系专业分布 / 学生预警</p>
      </div>
      <div class="toolbar-header">
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-select v-model="termId" placeholder="当前学期" clearable filterable remote
          :remote-method="searchTerms" :loading="termSearching" style="width: 190px" @change="loadTermScoped">
          <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
      </div>
    </header>

    <template v-if="schoolId">
      <el-row :gutter="12" class="stat-grid">
        <el-col :span="4" v-for="card in overviewCards" :key="card.label">
          <div class="stat-card">
            <div class="stat-value">{{ card.value }}</div>
            <div class="stat-label">{{ card.label }}</div>
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="12" class="stat-grid">
        <el-col :span="4" v-for="card in dormGradeCards" :key="card.label">
          <div class="stat-card">
            <div class="stat-value">{{ card.value }}</div>
            <div class="stat-label">{{ card.label }}</div>
          </div>
        </el-col>
      </el-row>

      <h3 class="section-title">学期运行（{{ termOperation?.termName || '—' }}）</h3>
      <el-descriptions :column="5" border v-if="termOperation">
        <el-descriptions-item label="开课计划">{{ termOperation.offeringCount }}</el-descriptions-item>
        <el-descriptions-item label="教学班">{{ termOperation.teachingClassCount }}</el-descriptions-item>
        <el-descriptions-item label="选课人次">{{ termOperation.enrolledStudentCount }}</el-descriptions-item>
        <el-descriptions-item label="排课">{{ termOperation.scheduleCount }}</el-descriptions-item>
        <el-descriptions-item label="课次（完成/取消）">{{ termOperation.sessionCount }}（{{ termOperation.completedSessionCount }} / {{ termOperation.cancelledSessionCount }}）</el-descriptions-item>
        <el-descriptions-item label="考勤记录">{{ termOperation.attendanceRecordCount }}</el-descriptions-item>
        <el-descriptions-item label="考试">{{ termOperation.examCount }}</el-descriptions-item>
        <el-descriptions-item label="成绩（草稿/提交/发布）">{{ termOperation.draftGradeCount }} / {{ termOperation.submittedGradeCount }} / {{ termOperation.publishedGradeCount }}</el-descriptions-item>
        <el-descriptions-item label="待审请假">{{ termOperation.pendingLeaveCount }}</el-descriptions-item>
        <el-descriptions-item label="学期区间">{{ termOperation.startDate }} ~ {{ termOperation.endDate }}</el-descriptions-item>
      </el-descriptions>

      <el-row :gutter="16">
        <el-col :span="12">
          <h3 class="section-title">院系规模</h3>
          <el-table :data="departmentStats" border size="small" v-loading="deptLoading">
            <el-table-column prop="departmentName" label="院系" min-width="140" />
            <el-table-column prop="majorCount" label="专业" width="70" align="right" />
            <el-table-column prop="teacherCount" label="教师" width="70" align="right" />
            <el-table-column prop="studentCount" label="学生" width="70" align="right" />
            <el-table-column prop="courseCount" label="课程" width="70" align="right" />
            <el-table-column prop="teachingClassCount" label="教学班" width="80" align="right" />
            <template #empty><EmptyState description="暂无数据" /></template>
          </el-table>
        </el-col>
        <el-col :span="12">
          <h3 class="section-title">专业概况</h3>
          <el-table :data="majorStats" border size="small" v-loading="majorLoading">
            <el-table-column prop="majorName" label="专业" min-width="130" />
            <el-table-column prop="departmentName" label="院系" min-width="110" show-overflow-tooltip />
            <el-table-column prop="studentCount" label="学生" width="70" align="right" />
            <el-table-column prop="classCount" label="行政班" width="80" align="right" />
            <el-table-column prop="publishedGradeCount" label="已发成绩" width="90" align="right" />
            <el-table-column label="均分" width="80" align="right">
              <template #default="{ row }">{{ row.averagePublishedScore ?? '—' }}</template>
            </el-table-column>
            <template #empty><EmptyState description="暂无数据" /></template>
          </el-table>
        </el-col>
      </el-row>

      <h3 class="section-title">学生预警</h3>
      <div class="toolbar">
        <span class="threshold-label">缺勤 ≥</span>
        <el-input-number v-model="absenceThreshold" :min="1" :max="99" size="small" controls-position="right" />
        <span class="threshold-label">挂科 ≥</span>
        <el-input-number v-model="failedCourseThreshold" :min="1" :max="99" size="small" controls-position="right" />
        <el-button size="small" @click="loadWarnings">刷新预警</el-button>
        <span class="warning-count">共 {{ warnings.length }} 人</span>
      </div>
      <el-table :data="warnings" border size="small" v-loading="warningLoading">
        <el-table-column prop="studentNo" label="学号" width="120" />
        <el-table-column prop="studentName" label="学生" width="100" />
        <el-table-column prop="departmentName" label="院系" min-width="130" show-overflow-tooltip />
        <el-table-column prop="majorName" label="专业" min-width="120" show-overflow-tooltip />
        <el-table-column prop="className" label="班级" min-width="110" show-overflow-tooltip />
        <el-table-column prop="absenceCount" label="缺勤" width="70" align="right" />
        <el-table-column prop="failedCourseCount" label="挂科" width="70" align="right" />
        <el-table-column label="原因" min-width="240">
          <template #default="{ row }">
            <el-tag v-for="reason in row.reasons" :key="reason" size="small" type="danger" effect="plain" class="reason-tag">{{ reason }}</el-tag>
          </template>
        </el-table-column>
        <template #empty><EmptyState description="当前阈值下无预警学生" /></template>
      </el-table>
    </template>
    <el-empty v-else description="请选择学校查看概览" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  getSchoolDashboardApi, getDashboardDepartmentStatsApi, getDashboardMajorStatsApi,
  getDashboardTermOperationApi, getDashboardStudentWarningsApi,
  type SchoolAdminDashboardDto, type SchoolDepartmentStatsDto, type SchoolMajorStatsDto,
  type SchoolTermOperationDto, type SchoolStudentWarningDto
} from '@/api/school-affairs'
import { loadSchoolOptions, getTermOptionsApi, type SchoolDto, type SchoolOptionDto } from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'

const schools = ref<SchoolDto[]>([])
const termOptions = ref<SchoolOptionDto[]>([])
const termSearching = ref(false)
const schoolId = ref('')
const termId = ref<string | undefined>()

const dashboard = ref<SchoolAdminDashboardDto | null>(null)
const termOperation = ref<SchoolTermOperationDto | null>(null)
const departmentStats = ref<SchoolDepartmentStatsDto[]>([])
const majorStats = ref<SchoolMajorStatsDto[]>([])
const warnings = ref<SchoolStudentWarningDto[]>([])
const deptLoading = ref(false)
const majorLoading = ref(false)
const warningLoading = ref(false)

const absenceThreshold = ref(3)
const failedCourseThreshold = ref(2)

const overviewCards = computed(() => [
  { label: '院系', value: dashboard.value?.departmentCount ?? '—' },
  { label: '教师', value: dashboard.value?.teacherCount ?? '—' },
  { label: '学生', value: dashboard.value?.studentCount ?? '—' },
  { label: '课程', value: dashboard.value?.courseCount ?? '—' },
  { label: '在开教学班', value: dashboard.value?.activeTeachingClassCount ?? '—' },
  { label: '今日课次', value: dashboard.value?.todaySessionCount ?? '—' }
])

const dormGradeCards = computed(() => [
  { label: '宿舍床位', value: dashboard.value?.dormitoryBedCount ?? '—' },
  { label: '已占用床位', value: dashboard.value?.occupiedDormitoryBedCount ?? '—' },
  { label: '宿舍入住率', value: dashboard.value ? `${(dashboard.value.dormitoryOccupancyRate * 100).toFixed(1)}%` : '—' },
  { label: '待审请假', value: dashboard.value?.pendingLeaveCount ?? '—' },
  { label: '临近考试', value: dashboard.value?.upcomingExamCount ?? '—' },
  { label: '成绩（草/提/发）', value: dashboard.value ? `${dashboard.value.draftGradeCount} / ${dashboard.value.submittedGradeCount} / ${dashboard.value.publishedGradeCount}` : '—' }
])

function onSchoolChange() {
  termId.value = undefined
  termOptions.value = []
  searchTerms()
  loadAll()
}

async function searchTerms(keyword = '') {
  if (!schoolId.value) return
  termSearching.value = true
  try {
    const result = await getTermOptionsApi({
      pageIndex: 1, pageSize: 30, schoolId: schoolId.value,
      keyword: keyword.trim() || undefined
    })
    const selected = termId.value ? termOptions.value.filter(item => item.id === termId.value) : []
    termOptions.value = Array.from(new Map([...selected, ...result.items].map(item => [item.id, item])).values())
  } finally {
    termSearching.value = false
  }
}

/** 学期切换只影响学期口径的院系/专业/运行/预警四段 */
async function loadTermScoped() {
  if (!schoolId.value) return
  await Promise.all([loadTermOperation(), loadDepartmentStats(), loadMajorStats(), loadWarnings()])
}

async function loadAll() {
  if (!schoolId.value) return
  const overview = getSchoolDashboardApi(schoolId.value).then(result => { dashboard.value = result }).catch(() => { dashboard.value = null })
  await Promise.all([overview, loadTermScoped()])
}

async function loadTermOperation() {
  termOperation.value = await getDashboardTermOperationApi(schoolId.value, termId.value).catch(() => null)
}

async function loadDepartmentStats() {
  deptLoading.value = true
  try {
    departmentStats.value = await getDashboardDepartmentStatsApi(schoolId.value, termId.value).catch(() => [])
  } finally {
    deptLoading.value = false
  }
}

async function loadMajorStats() {
  majorLoading.value = true
  try {
    majorStats.value = await getDashboardMajorStatsApi(schoolId.value, termId.value).catch(() => [])
  } finally {
    majorLoading.value = false
  }
}

async function loadWarnings() {
  warningLoading.value = true
  try {
    warnings.value = await getDashboardStudentWarningsApi({
      schoolId: schoolId.value, termId: termId.value || null,
      absenceThreshold: absenceThreshold.value, failedCourseThreshold: failedCourseThreshold.value
    }).catch(() => [])
  } finally {
    warningLoading.value = false
  }
}

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  await searchTerms()
  await loadAll()
})
</script>

<style scoped lang="scss">
.toolbar-header { display: flex; gap: 8px; }
.toolbar { display: flex; gap: 8px; margin: 4px 0 12px; align-items: center; flex-wrap: wrap; }
.stat-grid { margin-bottom: 12px; }
.stat-card {
  background: var(--el-fill-color-light);
  border-radius: 8px;
  padding: 14px 16px;
  text-align: center;
  .stat-value { font-size: 22px; font-weight: 600; color: var(--el-color-primary); }
  .stat-label { margin-top: 4px; font-size: 13px; color: var(--el-text-color-secondary); }
}
.section-title { margin: 18px 0 10px; font-size: 15px; }
.threshold-label { font-size: 13px; color: var(--el-text-color-secondary); }
.warning-count { font-size: 13px; color: var(--el-text-color-secondary); }
.reason-tag { margin-right: 4px; margin-bottom: 2px; }
</style>
