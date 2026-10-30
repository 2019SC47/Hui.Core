<template>
  <div class="page-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">车辆管理</h2>
        <p class="page-desc">车辆台账与派车、出车、归车执行</p>
      </div>
    </div>

    <el-tabs v-model="tab">
      <el-tab-pane label="车辆台账" name="vehicles">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="query.keyword" placeholder="车牌 / 名称" clearable style="width: 180px" @keyup.enter="loadVehicles" />
            </el-form-item>
            <el-form-item label="状态">
              <el-select v-model="query.enabled" clearable placeholder="全部" style="width: 120px">
                <el-option label="启用" :value="true" />
                <el-option label="停用" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadVehicles">查询</el-button>
              <el-button type="success" @click="openForm()">新增车辆</el-button>
            </el-form-item>
          </el-form>
          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="oa-vehicles-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table :data="vehicles" v-loading="loading" border>
            <el-table-column v-if="isColVisible('plateNo')" prop="plateNo" label="车牌号" width="130" />
            <el-table-column v-if="isColVisible('name')" prop="name" label="车辆名称" min-width="150" />
            <el-table-column v-if="isColVisible('capacity')" prop="capacity" label="核载人数" width="100" align="right" />
            <el-table-column v-if="isColVisible('状态')" label="状态" width="90">
              <template #default="{ row }">
                <el-tag :type="(row as OaVehicleRow).enabled ? 'success' : 'info'" effect="light">{{ (row as OaVehicleRow).enabled ? '启用' : '停用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="170">
              <template #default="{ row }">{{ fmtDateTime((row as OaVehicleRow).createdAt) }}</template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openForm(row as OaVehicleRow)">编辑</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="loadError" @retry="loadVehicles" />
              <EmptyState v-else :description="query.keyword ? '没有找到符合条件的车辆' : '还没有车辆，先新增一个再发起用车申请。'" />
            </template>
          </el-table>
          <PaginationBar
            :page-index="query.pageIndex ?? 1"
            :page-size="query.pageSize ?? 20"
            :total="vehicleTotal"
            @change="handleVehiclePageChange"
            @refresh="loadVehicles"
          />
        </el-card>
      </el-tab-pane>

      <el-tab-pane label="派车管理" name="dispatches">
        <el-card shadow="never">
          <el-form inline @submit.prevent>
            <el-form-item label="关键字">
              <el-input v-model="reqQuery.keyword" placeholder="申请单号 / 目的地" clearable style="width: 180px" @keyup.enter="loadRequests" />
            </el-form-item>
            <el-form-item label="审批状态">
              <el-select v-model="reqQuery.status" clearable placeholder="全部" style="width: 130px">
                <el-option v-for="(item, key) in OA_REQUEST_STATUS" :key="key" :label="item.text" :value="Number(key)" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="loadRequests">查询</el-button>
            </el-form-item>
          </el-form>
          <el-table :data="requests" v-loading="reqLoading" border>
            <el-table-column prop="requestNo" label="申请单号" width="160" />
            <el-table-column prop="applicantName" label="申请人" width="100" />
            <el-table-column prop="destination" label="目的地" min-width="130" show-overflow-tooltip />
            <el-table-column label="用车时间" width="290">
              <template #default="{ row }">{{ fmtDateTime((row as OaVehicleRequestRow).startAt) }} ~ {{ fmtDateTime((row as OaVehicleRequestRow).endAt) }}</template>
            </el-table-column>
            <el-table-column prop="passengerCount" label="人数" width="70" align="right" />
            <el-table-column label="审批状态" width="100">
              <template #default="{ row }">
                <el-tag :type="requestStatusTag((row as OaVehicleRequestRow).status)" effect="light">{{ requestStatusText((row as OaVehicleRequestRow).status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="派车状态" width="110">
              <template #default="{ row }">
                <el-tag v-if="(row as OaVehicleRequestRow).dispatchStatus" :type="dispatchTag((row as OaVehicleRequestRow).dispatchStatus!)" effect="light">{{ dispatchText((row as OaVehicleRequestRow).dispatchStatus!) }}</el-tag>
                <span v-else>—</span>
              </template>
            </el-table-column>
            <el-table-column label="车辆 / 司机" min-width="150">
              <template #default="{ row }">
                <span v-if="(row as OaVehicleRequestRow).assignedPlateNo">{{ (row as OaVehicleRequestRow).assignedPlateNo }} / {{ (row as OaVehicleRequestRow).driverName ?? '—' }}</span>
                <span v-else>—</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="110" fixed="right">
              <template #default="{ row }">
                <el-button v-if="(row as OaVehicleRequestRow).status === 2 && !(row as OaVehicleRequestRow).dispatchId" v-permission="'oa.vehicle.dispatch'" link type="success" @click="openDispatch(row as OaVehicleRequestRow)">派车</el-button>
                <el-button v-if="(row as OaVehicleRequestRow).dispatchStatus === 'ASSIGNED'" link type="primary" @click="openDepart(row as OaVehicleRequestRow)">出车</el-button>
                <el-button v-if="(row as OaVehicleRequestRow).dispatchStatus === 'DEPARTED'" link type="warning" @click="openReturn(row as OaVehicleRequestRow)">归车</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="reqError" @retry="loadRequests" />
              <EmptyState v-else :description="reqQuery.keyword ? '没有找到符合条件的用车申请' : '还没有用车申请。'" />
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

    <el-dialog v-model="formVisible" :title="form.id ? '编辑车辆' : '新增车辆'" width="480px">
      <el-alert type="info" :closable="false" show-icon title="存在未结束派车的车辆，Core 将拒绝停用或修改核载人数" style="margin-bottom: 12px" />
      <el-form label-width="90px">
        <el-form-item label="车牌号" required><el-input v-model="form.plateNo" maxlength="30" /></el-form-item>
        <el-form-item label="车辆名称" required><el-input v-model="form.name" maxlength="100" /></el-form-item>
        <el-form-item label="核载人数" required><el-input-number v-model="form.capacity" :min="1" :max="100" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="form.enabled" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="formVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="dispatchVisible" title="派车" width="480px">
      <el-descriptions v-if="dispatchTarget" :column="1" border size="small" style="margin-bottom: 12px">
        <el-descriptions-item label="申请单号">{{ dispatchTarget.requestNo }}</el-descriptions-item>
        <el-descriptions-item label="目的地">{{ dispatchTarget.destination }}</el-descriptions-item>
        <el-descriptions-item label="乘车人数">{{ dispatchTarget.passengerCount }}</el-descriptions-item>
      </el-descriptions>
      <el-form label-width="90px">
        <el-form-item label="车辆" required>
          <el-select v-model="dispatchForm.vehicleId" filterable placeholder="选择车辆" style="width: 100%">
            <el-option v-for="item in enabledVehicles" :key="item.id" :label="`${item.plateNo} / ${item.name}（核载 ${item.capacity}）`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="司机" required>
          <el-select v-model="dispatchForm.driverEmployeeId" filterable remote :remote-method="searchEmployees" :loading="employeeLoading" placeholder="搜索员工" style="width: 100%">
            <el-option v-for="item in employeeOptions" :key="item.id" :label="`${item.name}（${item.employeeNo}）`" :value="item.id" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dispatchVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitDispatch">确认派车</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="departVisible" title="出车登记" width="420px">
      <el-form label-width="100px">
        <el-form-item label="出车里程" required><el-input-number v-model="departForm.startKm" :min="0" :precision="1" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="departVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitDepart">登记出车</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="returnVisible" title="归车登记" width="420px">
      <el-form label-width="100px">
        <el-form-item label="归车里程" required><el-input-number v-model="returnForm.endKm" :min="0" :precision="1" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="returnVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submitReturn">登记归车</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getVehiclesApi, saveVehicleApi, getVehicleRequestsApi,
  dispatchVehicleApi, departVehicleApi, returnVehicleApi,
  OA_REQUEST_STATUS, requestStatusText, requestStatusTag, newCommandId,
  type OaVehicleRow, type OaVehicleQuery, type OaVehicleRequestRow, type OaVehicleRequestQuery,
  type SaveOaVehicleInput
} from '@/api/oa-admin'
import { getEmployeesApi, type EmployeeItem } from '@/api/internalOrg'
import { fmtDateTime } from '@/views/erp/purchase/shared'

const DISPATCH_TEXT: Record<string, string> = { ASSIGNED: '已派车', DEPARTED: '已出车', RETURNED: '已归车' }
function dispatchText(status: string): string { return DISPATCH_TEXT[status] ?? status }
function dispatchTag(status: string): 'warning' | 'primary' | 'success' { return status === 'ASSIGNED' ? 'warning' : status === 'DEPARTED' ? 'primary' : 'success' }

const tab = ref('vehicles')
const loading = ref(false)
const loadError = ref(false)
const reqLoading = ref(false)
const reqError = ref(false)
const saving = ref(false)
const employeeLoading = ref(false)

const query = reactive<OaVehicleQuery>({ pageIndex: 1, pageSize: 20 })
const vehicles = ref<OaVehicleRow[]>([])
const vehicleTotal = ref(0)
const enabledVehicles = computed(() => vehicles.value.filter(item => item.enabled))

const reqQuery = reactive<OaVehicleRequestQuery>({ pageIndex: 1, pageSize: 20 })
const requests = ref<OaVehicleRequestRow[]>([])
const reqTotal = ref(0)

const formVisible = ref(false)
const form = reactive<SaveOaVehicleInput>({ id: null, plateNo: '', name: '', capacity: 5, enabled: true, expectedRevision: 0 })

const dispatchVisible = ref(false)
const dispatchTarget = ref<OaVehicleRequestRow | null>(null)
const dispatchForm = reactive({ vehicleId: '', driverEmployeeId: '' })

const departVisible = ref(false)
const departTarget = ref<OaVehicleRequestRow | null>(null)
const departForm = reactive({ startKm: 0 })

const returnVisible = ref(false)
const returnTarget = ref<OaVehicleRequestRow | null>(null)
const returnForm = reactive({ endKm: 0 })

const employeeOptions = ref<EmployeeItem[]>([])

function handleVehiclePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadVehicles()
}

async function loadVehicles() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getVehiclesApi(query)
    vehicles.value = result.items
    vehicleTotal.value = result.totalCount
  } catch {
    loadError.value = true
    vehicles.value = []
    vehicleTotal.value = 0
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
    const result = await getVehicleRequestsApi(reqQuery)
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

function openForm(row?: OaVehicleRow) {
  form.id = row?.id ?? null
  form.plateNo = row?.plateNo ?? ''
  form.name = row?.name ?? ''
  form.capacity = row?.capacity ?? 5
  form.enabled = row?.enabled ?? true
  form.expectedRevision = row?.revision ?? 0
  formVisible.value = true
}

async function save() {
  if (!form.plateNo.trim() || !form.name.trim()) { ElMessage.warning('车牌号和车辆名称不能为空'); return }
  if (form.capacity <= 0) { ElMessage.warning('核载人数必须大于零'); return }
  saving.value = true
  try {
    await saveVehicleApi({ ...form })
    ElMessage.success('车辆已保存')
    formVisible.value = false
    await loadVehicles()
  } finally {
    saving.value = false
  }
}

function openDispatch(row: OaVehicleRequestRow) {
  dispatchTarget.value = row
  dispatchForm.vehicleId = ''
  dispatchForm.driverEmployeeId = ''
  dispatchVisible.value = true
}

async function submitDispatch() {
  const target = dispatchTarget.value
  if (!target) return
  if (!dispatchForm.vehicleId || !dispatchForm.driverEmployeeId) { ElMessage.warning('请选择车辆和司机'); return }
  const vehicle = vehicles.value.find(item => item.id === dispatchForm.vehicleId)
  if (vehicle && vehicle.capacity < target.passengerCount) {
    ElMessage.warning(`车辆核载 ${vehicle.capacity} 人，不足申请人数 ${target.passengerCount}`)
    return
  }
  saving.value = true
  try {
    await dispatchVehicleApi(target.id, { commandId: newCommandId(), vehicleId: dispatchForm.vehicleId, driverEmployeeId: dispatchForm.driverEmployeeId, expectedRevision: target.revision })
    ElMessage.success('派车完成')
    dispatchVisible.value = false
    await loadRequests()
  } finally {
    saving.value = false
  }
}

function openDepart(row: OaVehicleRequestRow) {
  departTarget.value = row
  departForm.startKm = row.startKm ?? 0
  departVisible.value = true
}

async function submitDepart() {
  const target = departTarget.value
  if (!target?.dispatchId) return
  saving.value = true
  try {
    await departVehicleApi(target.dispatchId, { commandId: newCommandId(), startKm: departForm.startKm, expectedRevision: target.dispatchRevision ?? 0 })
    ElMessage.success('出车已登记')
    departVisible.value = false
    await loadRequests()
  } finally {
    saving.value = false
  }
}

function openReturn(row: OaVehicleRequestRow) {
  returnTarget.value = row
  returnForm.endKm = row.endKm ?? row.startKm ?? 0
  returnVisible.value = true
}

async function submitReturn() {
  const target = returnTarget.value
  if (!target?.dispatchId) return
  if (returnForm.endKm < (target.startKm ?? 0)) {
    ElMessage.warning(`归车里程不能小于出车里程 ${target.startKm ?? 0}`)
    return
  }
  saving.value = true
  try {
    await returnVehicleApi(target.dispatchId, { commandId: newCommandId(), endKm: returnForm.endKm, expectedRevision: target.dispatchRevision ?? 0 })
    ElMessage.success('归车已登记')
    returnVisible.value = false
    await loadRequests()
  } finally {
    saving.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'plateNo', label: '车牌号', visible: true },
  { prop: 'name', label: '车辆名称', visible: true },
  { prop: 'capacity', label: '核载人数', visible: true },
  { prop: '状态', label: '状态', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadVehicles()
  loadRequests()
})
</script>
