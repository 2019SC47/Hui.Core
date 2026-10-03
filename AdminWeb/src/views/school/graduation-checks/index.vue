<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>毕业资格审核</h2>
        <p>基于已发布培养方案 + 已发布成绩生成审查快照；单次最多 500 名学生，审查结果含问题清单</p>
      </div>
      <div>
        <el-select v-model="schoolId" placeholder="请选择学校" filterable style="width: 200px; margin-right: 8px" @change="search">
          <el-option v-for="item in schools" :key="item.id" :label="item.name" :value="item.id" />
        </el-select>
        <el-button type="primary" :disabled="!schoolId" @click="openRun">发起审查</el-button>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="planId" placeholder="全部培养方案" clearable filterable style="width: 240px" @change="search">
        <el-option v-for="item in publishedPlans" :key="item.id"
          :label="`${item.majorName} ${item.gradeName} V${item.versionNo}`" :value="item.id" />
      </el-select>
      <el-select v-model="result" placeholder="全部结果" clearable style="width: 130px" @change="search">
        <el-option v-for="(text, key) in CHECK_RESULT" :key="key" :label="text" :value="key" />
      </el-select>
      <el-button @click="search">查询</el-button>
    </div>

    <el-table v-loading="loading" :data="items" border>
      <el-table-column prop="studentNo" label="学号" width="120" />
      <el-table-column prop="studentName" label="学生" width="110" />
      <el-table-column label="培养方案" min-width="200">
        <template #default="{ row }">{{ planLabel(row.trainingPlanId) }} V{{ row.trainingPlanVersion }}（规则 {{ row.ruleVersion }}）</template>
      </el-table-column>
      <el-table-column label="结果" width="110">
        <template #default="{ row }">
          <el-tag :type="statusTagIn(row.result, CHECK_RESULT)" effect="light">{{ statusTextIn(row.result, CHECK_RESULT) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="问题数" width="90" align="center">
        <template #default="{ row }">{{ row.issues.length }}</template>
      </el-table-column>
      <el-table-column label="审查时间" width="170">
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

    <el-pagination v-model:current-page="pageIndex" v-model:page-size="pageSize"
      :total="total" :page-sizes="[10, 20, 50]" layout="total, sizes, prev, pager, next"
      class="pagination" @current-change="loadData" @size-change="loadData" />

    <el-dialog v-model="runVisible" title="发起毕业审查" width="640px" destroy-on-close>
      <el-form ref="runFormRef" :model="runForm" :rules="runRules" label-width="100px">
        <el-form-item label="培养方案" prop="trainingPlanId">
          <el-select v-model="runForm.trainingPlanId" filterable style="width: 100%">
            <el-option v-for="item in publishedPlans" :key="item.id"
              :label="`${item.majorName} ${item.gradeName} V${item.versionNo}`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="审查学生" prop="studentIds">
          <el-select v-model="runForm.studentIds" multiple filterable style="width: 100%" placeholder="选择学生（最多 500 人）">
            <el-option v-for="item in studentOptions" :key="item.id" :label="item.name" :value="item.id" />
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
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import {
  getGraduationChecksApi, runGraduationChecksApi, getTrainingPlansApi,
  type SchoolGraduationCheckDto, type SchoolTrainingPlanDto
} from '@/api/school-affairs'
import { loadSchoolOptions, getStudentsApi, type SchoolDto, type SchoolStudentDto } from '@/api/school-base'
import { statusTextIn, statusTagIn, fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const CHECK_RESULT: Record<string, string> = { PASS: '通过', FAIL: '未通过' }

const schools = ref<SchoolDto[]>([])
const students = ref<SchoolStudentDto[]>([])
const plans = ref<SchoolTrainingPlanDto[]>([])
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

const studentOptions = computed(() => students.value.filter(item => item.schoolId === schoolId.value))
const publishedPlans = computed(() => plans.value.filter(item => item.schoolId === schoolId.value && item.status === 'PUBLISHED'))

function planLabel(id?: string | null): string {
  return id ? plans.value.find(item => item.id === id)?.majorName || id : '—'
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

function openRun() {
  runForm.trainingPlanId = ''
  runForm.studentIds = []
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

onMounted(async () => {
  const schoolList = await loadSchoolOptions().catch(() => [])
  schools.value = schoolList
  if (schoolList.length > 0) schoolId.value = schoolList[0].id
  getStudentsApi({ pageIndex: 1, pageSize: 500, enabled: true }).then(result => { students.value = result.items }).catch(() => { students.value = [] })
  getTrainingPlansApi({ pageIndex: 1, pageSize: 500, schoolId: schoolId.value })
    .then(checkResult => { plans.value = checkResult.items }).catch(() => { plans.value = [] })
  await loadData()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 6px; margin: 4px 0 16px; flex-wrap: wrap; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
.review-info { margin-bottom: 16px; }
</style>
