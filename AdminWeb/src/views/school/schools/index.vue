<template>
  <div class="page">
    <header class="page-header">
      <div>
        <h2>学校与校区</h2>
        <p>学校主档与校区维护；校区被教室、宿舍引用，删除受阻时改为停用</p>
      </div>
    </header>

    <el-tabs v-model="activeTab">
      <el-tab-pane label="学校" name="schools">
        <div class="toolbar">
          <el-input v-model="schoolQuery.keyword" placeholder="编码 / 名称关键词" clearable style="width: 220px" @keyup.enter="searchSchools" />
          <el-button @click="searchSchools">查询</el-button>
          <el-button @click="resetSchoolQuery">重置</el-button>
          <el-button type="primary" class="right" @click="openSchoolForm()">新增学校</el-button>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="school-schools-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="schoolLoading" :data="schools" border>
          <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="160" />
          <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="220" />
          <el-table-column v-if="isColVisible('shortName')" prop="shortName" label="简称" min-width="140" />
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
              <el-button link type="primary" @click="openSchoolForm(row as SchoolDto)">编辑</el-button>
              <el-button link type="danger" @click="removeSchool(row as SchoolDto)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="schoolLoadError" @retry="loadSchools" />
            <EmptyState v-else description="暂无学校" />
          </template>
        </el-table>
        <PaginationBar
          :page-index="schoolQuery.pageIndex ?? 1"
          :page-size="schoolQuery.pageSize ?? 20"
          :total="schoolTotal"
          @change="handlePageChange"
          @refresh="loadSchools"
        />
      </el-tab-pane>

      <el-tab-pane label="校区" name="campuses">
        <div class="toolbar">
          <el-select v-model="campusQuery.schoolId" placeholder="全部学校" clearable filterable style="width: 220px" @change="searchCampuses">
            <el-option v-for="item in allSchools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
          <el-input v-model="campusQuery.keyword" placeholder="编码 / 名称关键词" clearable style="width: 200px" @keyup.enter="searchCampuses" />
          <el-button @click="searchCampuses">查询</el-button>
          <el-button @click="resetCampusQuery">重置</el-button>
          <el-button type="primary" class="right" @click="openCampusForm()">新增校区</el-button>
        </div>
        <el-table v-loading="campusLoading" :data="campuses" border>
          <el-table-column label="所属学校" min-width="180">
            <template #default="{ row }">{{ schoolLabel(row.schoolId) }}</template>
          </el-table-column>
          <el-table-column prop="code" label="编码" width="140" />
          <el-table-column prop="name" label="名称" min-width="180" />
          <el-table-column prop="address" label="地址" min-width="220" show-overflow-tooltip />
          <el-table-column label="启用" width="80" align="center">
            <template #default="{ row }">
              <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '启用' : '停用' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="140" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openCampusForm(row as SchoolCampusDto)">编辑</el-button>
              <el-button link type="danger" @click="removeCampus(row as SchoolCampusDto)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="campusLoadError" @retry="loadCampuses" />
            <EmptyState v-else description="暂无校区" />
          </template>
        </el-table>
        <PaginationBar
              :page-index="campusQuery.pageIndex ?? 1"
              :page-size="campusQuery.pageSize ?? 20"
              :total="campusTotal"
              @change="handlePageChange"
              @refresh="loadCampuses"
            />
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="schoolFormVisible" :title="schoolForm.id ? '编辑学校' : '新增学校'" width="560px" destroy-on-close>
      <el-form ref="schoolFormRef" :model="schoolForm" :rules="schoolRules" label-width="80px">
        <el-form-item label="编码" prop="code"><el-input v-model="schoolForm.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" prop="name"><el-input v-model="schoolForm.name" maxlength="150" /></el-form-item>
        <el-form-item label="简称"><el-input v-model="schoolForm.shortName" maxlength="100" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="schoolForm.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="schoolFormVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveSchool">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="campusFormVisible" :title="campusForm.id ? '编辑校区' : '新增校区'" width="560px" destroy-on-close>
      <el-form ref="campusFormRef" :model="campusForm" :rules="campusRules" label-width="80px">
        <el-form-item label="学校" prop="schoolId">
          <el-select v-model="campusForm.schoolId" filterable style="width: 100%">
            <el-option v-for="item in allSchools" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="编码" prop="code"><el-input v-model="campusForm.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" prop="name"><el-input v-model="campusForm.name" maxlength="150" /></el-form-item>
        <el-form-item label="地址"><el-input v-model="campusForm.address" maxlength="300" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="campusForm.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="campusFormVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveCampus">保存</el-button>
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
  getSchoolsApi, saveSchoolApi, deleteSchoolApi,
  getCampusesApi, saveCampusApi, deleteCampusApi,
  type SchoolDto, type SchoolCampusDto, type SchoolBaseQuery
} from '@/api/school-base'
import { fmtDateTime } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const activeTab = ref('schools')
const saving = ref(false)

// ---------------- 学校 ----------------

const schoolQuery = reactive<SchoolBaseQuery>({ pageIndex: 1, pageSize: 20, keyword: '' })
const schools = ref<SchoolDto[]>([])
const schoolTotal = ref(0)
const schoolLoading = ref(false)
const schoolLoadError = ref(false)
const allSchools = ref<SchoolDto[]>([])

const schoolFormVisible = ref(false)
const schoolFormRef = ref<FormInstance>()
const schoolForm = reactive<{ id?: string | null; code: string; name: string; shortName: string; enabled: boolean }>({ id: null, code: '', name: '', shortName: '', enabled: true })
const schoolRules: FormRules = {
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

function schoolLabel(id?: string | null): string {
  if (!id) return '—'
  return allSchools.value.find(item => item.id === id)?.name || id
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  schoolQuery.pageIndex = page.pageIndex
  schoolQuery.pageSize = page.pageSize
  loadSchools()
}

async function loadSchools() {
  schoolLoading.value = true
  schoolLoadError.value = false
  try {
    const result = await getSchoolsApi({ ...schoolQuery, keyword: schoolQuery.keyword || undefined })
    schools.value = result.items
    schoolTotal.value = result.totalCount
  } catch {
    schoolLoadError.value = true
    schools.value = []
    schoolTotal.value = 0
  } finally {
    schoolLoading.value = false
  }
}

function searchSchools() { schoolQuery.pageIndex = 1; loadSchools() }

function resetSchoolQuery() { schoolQuery.keyword = ''; searchSchools() }

function openSchoolForm(row?: SchoolDto) {
  schoolForm.id = row?.id ?? null
  schoolForm.code = row?.code ?? ''
  schoolForm.name = row?.name ?? ''
  schoolForm.shortName = row?.shortName ?? ''
  schoolForm.enabled = row?.enabled ?? true
  schoolFormVisible.value = true
}

async function saveSchool() {
  if (!schoolFormRef.value || !(await schoolFormRef.value.validate())) return
  saving.value = true
  try {
    await saveSchoolApi({ id: schoolForm.id, code: schoolForm.code.trim(), name: schoolForm.name.trim(), shortName: schoolForm.shortName.trim() || null, enabled: schoolForm.enabled })
    schoolFormVisible.value = false
    ElMessage.success('学校已保存')
    await Promise.all([loadSchools(), loadSchoolOptionsQuietly()])
  } finally {
    saving.value = false
  }
}

async function removeSchool(row: SchoolDto) {
  try {
    await ElMessageBox.confirm(`删除学校「${row.name}」？若下挂校区或教学数据将被拒绝。`, '删除学校', { type: 'warning' })
  } catch { return }
  await deleteSchoolApi(row.id)
  ElMessage.success('学校已删除')
  await Promise.all([loadSchools(), loadSchoolOptionsQuietly()])
}

// ---------------- 校区 ----------------

const campusQuery = reactive<SchoolBaseQuery & { schoolId?: string }>({ pageIndex: 1, pageSize: 20, keyword: '', schoolId: undefined })
const campuses = ref<SchoolCampusDto[]>([])
const campusTotal = ref(0)
const campusLoading = ref(false)
const campusLoadError = ref(false)

const campusFormVisible = ref(false)
const campusFormRef = ref<FormInstance>()
const campusForm = reactive<{ id?: string | null; schoolId: string; code: string; name: string; address: string; enabled: boolean }>({ id: null, schoolId: '', code: '', name: '', address: '', enabled: true })
const campusRules: FormRules = {
  schoolId: [{ required: true, message: '请选择学校', trigger: 'change' }],
  code: [{ required: true, message: '请填写编码', trigger: 'blur' }],
  name: [{ required: true, message: '请填写名称', trigger: 'blur' }]
}

async function loadCampuses() {
  campusLoading.value = true
  campusLoadError.value = false
  try {
    const result = await getCampusesApi({ ...campusQuery, keyword: campusQuery.keyword || undefined, schoolId: campusQuery.schoolId || undefined })
    campuses.value = result.items
    campusTotal.value = result.totalCount
  } catch {
    campusLoadError.value = true
    campuses.value = []
    campusTotal.value = 0
  } finally {
    campusLoading.value = false
  }
}

function searchCampuses() { campusQuery.pageIndex = 1; loadCampuses() }

function resetCampusQuery() { campusQuery.schoolId = undefined; campusQuery.keyword = ''; searchCampuses() }

function openCampusForm(row?: SchoolCampusDto) {
  campusForm.id = row?.id ?? null
  campusForm.schoolId = row?.schoolId ?? ''
  campusForm.code = row?.code ?? ''
  campusForm.name = row?.name ?? ''
  campusForm.address = row?.address ?? ''
  campusForm.enabled = row?.enabled ?? true
  campusFormVisible.value = true
}

async function saveCampus() {
  if (!campusFormRef.value || !(await campusFormRef.value.validate())) return
  saving.value = true
  try {
    await saveCampusApi({ id: campusForm.id, schoolId: campusForm.schoolId, code: campusForm.code.trim(), name: campusForm.name.trim(), address: campusForm.address.trim() || null, enabled: campusForm.enabled })
    campusFormVisible.value = false
    ElMessage.success('校区已保存')
    await loadCampuses()
  } finally {
    saving.value = false
  }
}

async function removeCampus(row: SchoolCampusDto) {
  try {
    await ElMessageBox.confirm(`删除校区「${row.name}」？若被教室或宿舍引用将被拒绝。`, '删除校区', { type: 'warning' })
  } catch { return }
  await deleteCampusApi(row.id)
  ElMessage.success('校区已删除')
  await loadCampuses()
}

async function loadSchoolOptionsQuietly() {
  try {
    const result = await getSchoolsApi({ pageIndex: 1, pageSize: 200, enabled: true })
    allSchools.value = result.items
  } catch {
    allSchools.value = []
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'shortName', label: '简称', visible: true },
  { prop: '启用', label: '启用', visible: true },
  { prop: '创建时间', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  await loadSchoolOptionsQuietly()
  await loadSchools()
  await loadCampuses()
})
</script>

<style scoped lang="scss">
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.toolbar .right { margin-left: auto; }
.pagination { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
