<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">印章管理</h2>
        <p class="page-desc">印章台账与用印申请执行</p>
      </div>
    </div>

    <el-tabs v-model="tab">
      <el-tab-pane label="印章台账" name="seals">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="query.keyword" placeholder="编码 / 名称" clearable style="width: 180px" @keyup.enter="loadSeals" />
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px">
                <el-option label="启用" :value="true" />
                <el-option label="停用" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadSeals">查询</el-button>
              <el-button type="success" @click="openForm()">新增印章</el-button>
            </el-form-item>
          </el-form>
          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-seals-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="seals" v-loading="loading" border>
            <el-table-column v-if="isColVisible('code')" prop="code" label="编码" width="140" />
            <el-table-column v-if="isColVisible('name')" prop="name" label="名称" min-width="160" />
            <el-table-column v-if="isColVisible('keeperName')" prop="keeperName" label="保管人" width="120" />
            <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="(row as OaSealRow).enabled ? 'success' : 'info'" effect="light">{{ (row as OaSealRow).enabled ? '启用' : '停用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="170">
              <template #default="{ row }">{{ fmtDateTime((row as OaSealRow).createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openForm(row as OaSealRow)">编辑</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="loadError" @retry="loadSeals" />
              <EmptyState v-else :description="query.keyword ? '没有找到符合条件的印章' : '还没有印章，先新增一个再发起用印申请。'" />
            </template>
          </el-table>
          <PaginationBar
            :page-index="query.pageIndex ?? 1"
            :page-size="query.pageSize ?? 20"
            :total="sealTotal"
            @change="handleSealPageChange"
            @refresh="loadSeals"
          />
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="用印申请" name="requests">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="reqQuery.keyword" placeholder="申请单号 / 事由" clearable style="width: 180px" @keyup.enter="loadRequests" />
            </el-form-item>
            <el-form-item label="审批状态">
              <el-select v-model="reqQuery.status" clearable placeholder="全部" style="width: 130px">
                <el-option v-for="(item, key) in OA_REQUEST_STATUS" :key="key" :label="item.text" :value="Number(key)" />
              </el-select>
            </el-form-item>
            <el-form-item label="执行状态">
              <el-select v-model="reqQuery.executionStatus" clearable placeholder="全部" style="width: 130px">
                <el-option label="待执行" value="PENDING" />
                <el-option label="已执行" value="EXECUTED" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadRequests">查询</el-button>
            </el-form-item>
          </el-form>
          <el-table :data="requests" v-loading="reqLoading" border>
            <el-table-column prop="requestNo" label="申请单号" width="160" />
            <el-table-column prop="sealName" label="印章" width="140" />
            <el-table-column prop="documentTitle" label="用印文件" min-width="160" show-overflow-tooltip />
            <el-table-column prop="applicantName" label="申请人" width="100" />
            <el-table-column prop="copies" label="申请份数" width="90" align="right" />
            <el-table-column label="审批状态" width="100">
              <template #default="{ row }">
                <el-tag :type="requestStatusTag((row as OaSealRequestRow).status)" effect="light">{{ requestStatusText((row as OaSealRequestRow).status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="执行状态" width="100">
              <template #default="{ row }">
                <el-tag :type="(row as OaSealRequestRow).executionStatus === 'EXECUTED' ? 'success' : 'warning'" effect="light">{{ (row as OaSealRequestRow).executionStatus === 'EXECUTED' ? '已执行' : '待执行' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="实际份数" width="90" align="right">
              <template #default="{ row }">{{ (row as OaSealRequestRow).actualCopies ?? '—' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="110" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openDetail(row as OaSealRequestRow)">详情</el-button>
                <el-button v-if="(row as OaSealRequestRow).status === 2 && (row as OaSealRequestRow).executionStatus === 'PENDING'" v-permission="'oa.seal.execute'" link type="success" @click="openExecute(row as OaSealRequestRow)">执行登记</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="reqError" @retry="loadRequests" />
              <EmptyState v-else :description="reqQuery.keyword ? '没有找到符合条件的用印申请' : '还没有用印申请。'" />
            </template>
          </el-table>
          <PaginationBar
              :page-index="reqQuery.pageIndex ?? 1"
              :page-size="reqQuery.pageSize ?? 20"
              :total="reqTotal"
              @change="handlePageChange"
              @refresh="loadRequests"
            />
        </el-card>
      </el-tab-pane>
    </el-tabs>

    <el-dialog v-model="formVisible" :title="form.id ? '编辑印章' : '新增印章'" width="480px">
      <el-form label-width="90px">
        <el-form-item label="编码" required><el-input v-model="form.code" maxlength="40" /></el-form-item>
        <el-form-item label="名称" required><el-input v-model="form.name" maxlength="100" /></el-form-item>
        <el-form-item label="保管人" required>
          <el-select v-model="form.keeperEmployeeId" filterable remote :remote-method="searchEmployees" :loading="employeeLoading" placeholder="搜索员工" style="width: 100%">
            <el-option v-for="item in employeeOptions" :key="item.id" :label="`${item.name}（${item.employeeNo}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="用印申请详情" width="520px">
      <el-descriptions v-if="detail" :column="1" border>
        <el-descriptions-item label="申请单号">{{ detail.requestNo }}</el-descriptions-item>
        <el-descriptions-item label="印章">{{ detail.sealCode }} / {{ detail.sealName }}</el-descriptions-item>
        <el-descriptions-item label="用印文件">{{ detail.documentTitle }}</el-descriptions-item>
        <el-descriptions-item label="申请人">{{ detail.applicantName }}</el-descriptions-item>
        <el-descriptions-item label="份数">{{ detail.copies }}</el-descriptions-item>
        <el-descriptions-item label="事由">{{ detail.purpose }}</el-descriptions-item>
        <el-descriptions-item label="提交时间">{{ detail.submittedAt ? fmtDateTime(detail.submittedAt) : '—' }}</el-descriptions-item>
        <el-descriptions-item label="审批时间">{{ detail.approvedAt ? fmtDateTime(detail.approvedAt) : '—' }}</el-descriptions-item>
        <el-descriptions-item label="执行时间">{{ detail.usedAt ? fmtDateTime(detail.usedAt) : '—' }}</el-descriptions-item>
      </el-descriptions>
    </el-dialog>

    <el-dialog v-model="executeVisible" title="用印执行登记" width="420px">
      <el-form label-width="100px">
        <el-form-item label="实际用印份数" required>
          <el-input-number v-model="executeForm.copies" :min="1" :max="executeTarget?.copies ?? 1000" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="executeVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitExecute">登记执行</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getSealsApi, saveSealApi, getSealRequestsApi, getSealRequestApi, executeSealRequestApi,
  OA_REQUEST_STATUS, requestStatusText, requestStatusTag, newCommandId,
  type OaSealRow, type OaSealQuery, type OaSealRequestRow, type OaSealRequestQuery,
  type SaveOaSealInput
} from '@/api/oa-admin'
import { getEmployeesApi, type EmployeeItem } from '@/api/internalOrg'
import { fmtDateTime } from '@/views/erp/purchase/shared'

const tab = ref('seals')
const loading = ref(false)
const loadError = ref(false)
const reqLoading = ref(false)
const reqError = ref(false)
const saving = ref(false)
const employeeLoading = ref(false)

const query = reactive<OaSealQuery>({ pageIndex: 1, pageSize: 20 })
const seals = ref<OaSealRow[]>([])
const sealTotal = ref(0)

const reqQuery = reactive<OaSealRequestQuery>({ pageIndex: 1, pageSize: 20 })
const requests = ref<OaSealRequestRow[]>([])
const reqTotal = ref(0)

const formVisible = ref(false)
const form = reactive<SaveOaSealInput>({ id: null, code: '', name: '', keeperEmployeeId: '', enabled: true, expectedRevision: 0 })

const detailVisible = ref(false)
const detail = ref<OaSealRequestRow | null>(null)

const executeVisible = ref(false)
const executeTarget = ref<OaSealRequestRow | null>(null)
const executeForm = reactive({ copies: 1 })

const employeeOptions = ref<EmployeeItem[]>([])

function handleSealPageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadSeals()
}

async function loadSeals() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getSealsApi(query)
    seals.value = result.items
    sealTotal.value = result.totalCount
  } catch {
    loadError.value = true
    seals.value = []
    sealTotal.value = 0
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  reqQuery.pageIndex = page.pageIndex
  reqQuery.pageSize = page.pageSize
  loadRequests()
}

async function loadRequests() {
  reqLoading.value = true
  reqError.value = false
  try {
    const result = await getSealRequestsApi(reqQuery)
    requests.value = result.items
    reqTotal.value = result.totalCount
  } catch {
    reqError.value = true
    requests.value = []
    reqTotal.value = 0
  } finally {
    reqLoading.value = false
  }
}

function searchEmployees(keyword: string) {
  if (!keyword) return
  employeeLoading.value = true
  getEmployeesApi({ keyword, state: 1, pageIndex: 1, pageSize: 50 }).then(result => {
    employeeOptions.value = result.items
  }).catch(() => {
    employeeOptions.value = []
  }).finally(() => {
    employeeLoading.value = false
  })
}

function openForm(row?: OaSealRow) {
  form.id = row?.id ?? null
  form.code = row?.code ?? ''
  form.name = row?.name ?? ''
  form.keeperEmployeeId = row?.keeperEmployeeId ?? ''
  form.enabled = row?.enabled ?? true
  form.expectedRevision = row?.revision ?? 0
  if (row?.keeperEmployeeId) {
    employeeOptions.value = [{ id: row.keeperEmployeeId, name: row.keeperName, employeeNo: '', orgId: '', deptId: '', state: 1, createdAt: '' } as EmployeeItem]
  }
  formVisible.value = true
}

async function save() {
  if (!form.code.trim() || !form.name.trim()) { ElMessage.warning('编码和名称不能为空'); return }
  if (!form.keeperEmployeeId) { ElMessage.warning('请选择保管人'); return }
  saving.value = true
  try {
    await saveSealApi({ ...form })
    ElMessage.success('印章已保存')
    formVisible.value = false
    await loadSeals()
  } finally {
    saving.value = false
  }
}

async function openDetail(row: OaSealRequestRow) {
  detail.value = await getSealRequestApi(row.id)
  detailVisible.value = true
}

function openExecute(row: OaSealRequestRow) {
  executeTarget.value = row
  executeForm.copies = row.copies
  executeVisible.value = true
}

async function submitExecute() {
  const target = executeTarget.value
  if (!target) return
  if (executeForm.copies <= 0 || executeForm.copies > target.copies) {
    ElMessage.warning(`实际份数必须大于零且不超过审批份数 ${target.copies}`)
    return
  }
  saving.value = true
  try {
    await executeSealRequestApi(target.id, { commandId: newCommandId(), copies: executeForm.copies, expectedRevision: target.revision })
    ElMessage.success('用印执行已登记')
    executeVisible.value = false
    await loadRequests()
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '编码', visible: true },
  { prop: 'name', label: '名称', visible: true },
  { prop: 'keeperName', label: '保管人', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadSeals()
  loadRequests()
})
</script>
