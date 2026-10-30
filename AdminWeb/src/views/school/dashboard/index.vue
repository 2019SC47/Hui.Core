<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>School 概览</h2>
        <p>先看待办与风险，再看运行进度与院系概况</p>
      </div>
      <div class="toolbar-header">
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px" @change="onSchoolChange">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-select v-model="termId" placeholder="当前学期" clearable filterable remote
          :remote-method="searchTerms" :loading="termSearching" style="width: 190px" @change="loadTermScoped">
          <el-option v-for="item in termOptions" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button :icon="Refresh" :loading="loadingAny" @click="loadAll">刷新</el-button>
      </div>
    </header>

    <template v-if="schoolId">
      <el-alert v-if="partialError" title="部分统计数据加载失败，数值显示为 —，可点击右上角刷新重试。" type="warning" :closable="false" show-icon />
      <!-- 待处理 -->
      <section class="home-panel">
        <header class="panel-head"><h3>待处理</h3></header>
        <div class="todo-body">
          <button class="todo-item" @click="router.push('/school/leaves?status=PENDING')">
            <span class="todo-label">请假待审</span>
            <span class="todo-count" :class="{ danger: termOperation?.pendingLeaveCount }">{{ termOperation?.pendingLeaveCount ?? '—' }}</span>
            <el-icon class="todo-arrow"><ArrowRight /></el-icon>
          </button>
          <button class="todo-item" @click="router.push('/school/course-grades?status=DRAFT')">
            <span class="todo-label">成绩待提交</span>
            <span class="todo-count" :class="{ danger: termOperation?.draftGradeCount }">{{ termOperation?.draftGradeCount ?? '—' }}</span>
            <el-icon class="todo-arrow"><ArrowRight /></el-icon>
          </button>
          <button class="todo-item" @click="router.push('/school/course-grades?status=SUBMITTED')">
            <span class="todo-label">成绩待发布</span>
            <span class="todo-count" :class="{ danger: termOperation?.submittedGradeCount }">{{ termOperation?.submittedGradeCount ?? '—' }}</span>
            <el-icon class="todo-arrow"><ArrowRight /></el-icon>
          </button>
          <button class="todo-item" @click="router.push('/school/exams')">
            <span class="todo-label">临近考试</span>
            <span class="todo-count">{{ dashboard?.upcomingExamCount ?? '—' }}</span>
            <el-icon class="todo-arrow"><ArrowRight /></el-icon>
          </button>
        </div>
      </section>

      <!-- 今日教学 -->
      <section class="home-panel">
        <header class="panel-head"><h3>今日教学</h3></header>
        <div class="inline-stats">
          <div class="inline-stat"><span class="stat-value">{{ dashboard?.todaySessionCount ?? '—' }}</span><span class="stat-label">今日课次</span></div>
          <div class="inline-stat"><span class="stat-value">{{ termOperation?.completedSessionCount ?? '—' }}</span><span class="stat-label">已完成课次</span></div>
          <div class="inline-stat"><span class="stat-value">{{ termOperation?.cancelledSessionCount ?? '—' }}</span><span class="stat-label">已取消课次</span></div>
          <div class="inline-stat"><span class="stat-value">{{ termOperation?.attendanceRecordCount ?? '—' }}</span><span class="stat-label">考勤记录</span></div>
        </div>
      </section>

      <!-- 学生风险 -->
      <section class="home-panel">
        <header class="panel-head">
          <h3>学生风险</h3>
          <span class="panel-extra">预警 {{ warnings.length }} 人</span>
        </header>
        <div class="toolbar">
          <span class="threshold-label">缺勤 ≥</span>
          <el-input-number v-model="absenceThreshold" :min="1" :max="99" size="small" controls-position="right" />
          <span class="threshold-label">挂科 ≥</span>
          <el-input-number v-model="failedCourseThreshold" :min="1" :max="99" size="small" controls-position="right" />
          <el-button size="small" @click="loadWarnings">刷新预警</el-button>
        </div>
        <el-table :data="warnings" border size="small" v-loading="warningLoading" class="panel-table">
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
          <template #empty>
            <ErrorState v-if="warningError" @retry="loadWarnings" />
            <EmptyState v-else description="当前阈值下无预警学生" />
          </template>
        </el-table>
      </section>

      <!-- 教学运行 -->
      <section class="home-panel">
        <header class="panel-head">
          <h3>教学运行（{{ termOperation?.termName || '—' }}）</h3>
          <span class="panel-extra">{{ termOperation?.startDate }} ~ {{ termOperation?.endDate }}</span>
        </header>
        <div class="operation-body">
          <div class="progress-block">
            <div class="progress-title">成绩发布进度</div>
            <el-progress :percentage="publishPercent" :stroke-width="14" />
            <div class="progress-detail">已发布 {{ termOperation?.publishedGradeCount ?? 0 }} / 共 {{ gradeTotal }}（草稿 {{ termOperation?.draftGradeCount ?? 0 }} · 已提交 {{ termOperation?.submittedGradeCount ?? 0 }}）</div>
          </div>
          <div class="inline-stats">
            <div class="inline-stat"><span class="stat-value">{{ termOperation?.offeringCount ?? '—' }}</span><span class="stat-label">开课计划</span></div>
            <div class="inline-stat"><span class="stat-value">{{ termOperation?.teachingClassCount ?? '—' }}</span><span class="stat-label">教学班</span></div>
            <div class="inline-stat"><span class="stat-value">{{ termOperation?.enrolledStudentCount ?? '—' }}</span><span class="stat-label">选课人次</span></div>
            <div class="inline-stat"><span class="stat-value">{{ termOperation?.scheduleCount ?? '—' }}</span><span class="stat-label">排课</span></div>
            <div class="inline-stat"><span class="stat-value">{{ termOperation?.examCount ?? '—' }}</span><span class="stat-label">考试</span></div>
          </div>
        </div>
      </section>

      <!-- 院系概况 -->
      <section class="home-panel">
        <header class="panel-head"><h3>院系概况</h3></header>
        <el-table :data="departmentStats" border size="small" v-loading="deptLoading" class="panel-table">
          <el-table-column prop="departmentName" label="院系" min-width="150" />
          <el-table-column prop="majorCount" label="专业" width="80" align="right" />
          <el-table-column prop="teacherCount" label="教师" width="80" align="right" />
          <el-table-column prop="studentCount" label="学生" width="80" align="right" />
          <el-table-column prop="courseCount" label="课程" width="80" align="right" />
          <el-table-column prop="teachingClassCount" label="教学班" width="90" align="right" />
          <template #empty>
            <ErrorState v-if="deptError" @retry="loadDepartmentStats" />
            <EmptyState v-else description="当前学校暂无院系数据" />
          </template>
        </el-table>
      </section>

      <!-- 辅助信息（总量类降级到辅助区） -->
      <footer class="aux-line">
        教师 {{ dashboard?.teacherCount ?? '—' }} · 学生 {{ dashboard?.studentCount ?? '—' }} · 课程 {{ dashboard?.courseCount ?? '—' }} · 宿舍床位 {{ dashboard?.dormitoryBedCount ?? '—' }}（入住率 {{ dashboard ? (dashboard.dormitoryOccupancyRate * 100).toFixed(1) : '—' }}%）
      </footer>
    </template>
    <el-empty v-else description="请选择学校查看概览" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Refresh } from '@element-plus/icons-vue'
import {
  getSchoolDashboardApi, getDashboardDepartmentStatsApi,
  getDashboardTermOperationApi, getDashboardStudentWarningsApi,
  type SchoolAdminDashboardDto, type SchoolDepartmentStatsDto,
  type SchoolTermOperationDto, type SchoolStudentWarningDto
} from '@/api/school-affairs'
import { loadSchoolOptions, getTermOptionsApi, type SchoolDto, type SchoolOptionDto } from '@/api/school-base'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const router = useRouter()
const schools = ref<SchoolDto[]>([])
const termOptions = ref<SchoolOptionDto[]>([])
const termSearching = ref(false)
const schoolId = ref('')
const termId = ref<string | undefined>()

const dashboard = ref<SchoolAdminDashboardDto | null>(null)
const termOperation = ref<SchoolTermOperationDto | null>(null)
const departmentStats = ref<SchoolDepartmentStatsDto[]>([])
const warnings = ref<SchoolStudentWarningDto[]>([])
const deptLoading = ref(false)
const deptError = ref(false)
const warningLoading = ref(false)
const warningError = ref(false)
const partialError = ref(false)

const absenceThreshold = ref(3)
const failedCourseThreshold = ref(2)

const loadingAny = computed(() => deptLoading.value || warningLoading.value)

const gradeTotal = computed(() =>
  (termOperation.value?.draftGradeCount || 0) +
  (termOperation.value?.submittedGradeCount || 0) +
  (termOperation.value?.publishedGradeCount || 0))

const publishPercent = computed(() => {
  const published = termOperation.value?.publishedGradeCount || 0
  return gradeTotal.value ? Math.round((published / gradeTotal.value) * 100) : 0
})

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

/** 学期切换只影响学期口径的运行/院系/预警三段 */
async function loadTermScoped() {
  if (!schoolId.value) return
  partialError.value = false
  await Promise.all([loadTermOperation(), loadDepartmentStats(), loadWarnings()])
}

async function loadAll() {
  if (!schoolId.value) return
  const overview = getSchoolDashboardApi(schoolId.value).then(result => { dashboard.value = result }).catch(() => {
    dashboard.value = null
    partialError.value = true
  })
  await Promise.all([overview, loadTermScoped()])
}

async function loadTermOperation() {
  termOperation.value = await getDashboardTermOperationApi(schoolId.value, termId.value).catch(() => {
    partialError.value = true
    return null
  })
}

async function loadDepartmentStats() {
  deptLoading.value = true
  deptError.value = false
  try {
    departmentStats.value = await getDashboardDepartmentStatsApi(schoolId.value, termId.value).catch(() => {
      deptError.value = true
      return []
    })
  } finally {
    deptLoading.value = false
  }
}

async function loadWarnings() {
  warningLoading.value = true
  warningError.value = false
  try {
    warnings.value = await getDashboardStudentWarningsApi({
      schoolId: schoolId.value, termId: termId.value || null,
      absenceThreshold: absenceThreshold.value, failedCourseThreshold: failedCourseThreshold.value
    }).catch(() => {
      warningError.value = true
      return []
    })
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
.page { display: flex; flex-direction: column; gap: 14px; }
.page-header { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding: 4px 0 2px;
  h2 { margin: 0; font-size: 20px; font-weight: 650; color: var(--el-text-color-primary); }
  p { margin: 6px 0 0; font-size: 13px; color: var(--el-text-color-secondary); }
}
.toolbar-header { display: flex; gap: 8px; align-items: center; }

.home-panel {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--pems-radius-lg, 8px);
  overflow: hidden;
}
.panel-head {
  display: flex; justify-content: space-between; align-items: center;
  padding: 12px 18px; border-bottom: 1px solid var(--el-border-color-lighter);
  h3 { margin: 0; font-size: 14px; font-weight: 600; color: var(--el-text-color-primary); }
}
.panel-extra { font-size: 12px; color: var(--el-text-color-secondary); }

.todo-body { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; padding: 12px 18px 14px; }
.todo-item {
  display: flex; align-items: center; gap: 10px;
  padding: 11px 12px; text-align: left;
  background: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: var(--pems-radius, 6px);
  color: var(--el-text-color-regular); cursor: pointer;
  transition: border-color .15s, background-color .15s;
  &:hover { border-color: var(--el-color-primary-light-5); background: var(--el-color-primary-light-9); }
}
.todo-label { flex: 1; font-size: 13px; }
.todo-count { font-size: 15px; font-weight: 650; color: var(--el-text-color-primary);
  &.danger { color: var(--el-color-danger); } }
.todo-arrow { color: var(--el-text-color-placeholder); }

.inline-stats { display: flex; flex-wrap: wrap; gap: 28px; padding: 14px 18px 16px; }
.inline-stat { display: flex; flex-direction: column; gap: 4px;
  .stat-value { font-size: 20px; font-weight: 650; color: var(--el-text-color-primary); }
  .stat-label { font-size: 12px; color: var(--el-text-color-secondary); } }

.toolbar { display: flex; gap: 8px; margin: 10px 18px 6px; align-items: center; flex-wrap: wrap; }
.threshold-label { font-size: 13px; color: var(--el-text-color-secondary); }
.panel-table { margin: 0 18px 14px; width: auto; }

.operation-body { display: flex; gap: 40px; padding: 14px 18px 16px; flex-wrap: wrap;
  .progress-block { min-width: 300px; flex: 1;
    .progress-title { font-size: 13px; color: var(--el-text-color-secondary); margin-bottom: 8px; }
    .progress-detail { margin-top: 6px; font-size: 12px; color: var(--el-text-color-secondary); } }
  .inline-stats { padding: 0; } }

.aux-line { padding: 2px 4px; font-size: 12px; color: var(--el-text-color-secondary); }
.reason-tag { margin-right: 4px; margin-bottom: 2px; }
</style>
