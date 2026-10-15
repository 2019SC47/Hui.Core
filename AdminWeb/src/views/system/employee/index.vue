<template>
  <div class="employee-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">员工花名册管理 (sys_employee)</h2>
        <p class="page-desc">按组织架构与部门归属管理企业员工身份档案，支持工号维护与系统账号一键绑定</p>
      </div>
      <div class="header-actions">
        <el-button
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          登记新员工
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 筛选区 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="所属组织">
          <el-select
            v-model="queryParam.orgId"
            placeholder="全部组织"
            clearable
            style="width: 220px"
            @change="handleSearch"
          >
            <el-option
              v-for="org in orgList"
              :key="org.id"
              :label="`${org.name} (${org.code})`"
              :value="org.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索员工姓名 / 工号 / 手机号"
            clearable
            style="width: 230px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="在职状态">
          <el-select
            v-model="queryParam.state"
            placeholder="全部状态"
            clearable
            style="width: 130px"
          >
            <el-option label="正式在职" :value="1" />
            <el-option label="已离职/停用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格区 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-employee-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('employeeNo')" prop="employeeNo" label="工号" width="130">
          <template #default="{ row }">
            <span class="font-mono font-semibold text-blue-700">{{ row.employeeNo }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('name')" prop="name" label="员工姓名" width="140">
          <template #default="{ row }">
            <span class="font-medium text-gray-900">{{ row.name }}</span>
            <div v-if="row.account" class="text-xs text-gray-400 font-mono">账号: {{ row.account }}</div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('orgName')" prop="orgName" label="所属组织" min-width="160" />
        <el-table-column v-if="isColVisible('deptName')" prop="deptName" label="归属部门" min-width="150" />
        <el-table-column v-if="isColVisible('jobTitle')" prop="jobTitle" label="职位/岗位" width="140" />

        <el-table-column v-if="isColVisible('mobile')" prop="mobile" label="手机号码" width="130">
          <template #default="{ row }">
            <span class="font-mono">{{ row.mobile || '-' }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('state')" prop="state" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.state === 1 ? 'success' : 'danger'" size="small">
              {{ row.state === 1 ? '在职' : '离职' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('joinedAt')" prop="joinedAt" label="入职日期" width="130" />

        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              移除
            </el-button>
          </template>
        </el-table-column>

        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无符合条件的员工记录" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-container">
        <PaginationBar
          :page-index="queryParam.pageIndex ?? 1"
          :page-size="queryParam.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
      </div>
    </el-card>

    <!-- 抽屉：编辑 / 新增员工档案 -->
    <el-drawer
      v-model="drawerVisible"
      :title="editingId ? '编辑员工档案' : '登记新员工'"
      size="520px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="95px"
        class="drawer-form"
      >
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="员工工号" prop="employeeNo">
              <el-input v-model="formData.employeeNo" placeholder="如: EMP001" :disabled="!!editingId" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="员工姓名" prop="name">
              <el-input v-model="formData.name" placeholder="真实姓名" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="所属组织" prop="orgId">
              <el-select
                v-model="formData.orgId"
                placeholder="选择组织"
                style="width: 100%"
                @change="handleOrgChange"
              >
                <el-option
                  v-for="org in orgList"
                  :key="org.id"
                  :label="`${org.name} (${org.code})`"
                  :value="org.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="所属部门" prop="deptId">
              <el-tree-select
                v-model="formData.deptId"
                :data="deptTreeOptions"
                node-key="id"
                :props="{ label: 'name', children: 'children' }"
                placeholder="请选择部门"
                check-strictly
                clearable
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="职位/头衔" prop="jobTitle">
              <el-input v-model="formData.jobTitle" placeholder="如: 架构总监" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="在职状态" prop="state">
              <el-radio-group v-model="formData.state">
                <el-radio :value="1">在职</el-radio>
                <el-radio :value="0">离职</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="联系电话" prop="mobile">
              <el-input v-model="formData.mobile" placeholder="手机号码" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="企业邮箱" prop="email">
              <el-input v-model="formData.email" placeholder="邮箱" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="入职日期" prop="joinedAt">
          <el-date-picker
            v-model="formData.joinedAt"
            type="date"
            placeholder="选择入职日期"
            value-format="YYYY-MM-DD"
            style="width: 100%"
          />
        </el-form-item>

        <div v-if="!editingId" class="account-link-section p-3 bg-gray-50 rounded mt-4">
          <div class="text-xs font-semibold text-gray-700 mb-2">登录账号绑定 (可选)</div>
          <el-checkbox v-model="formData.createAccount">同时创建并绑定系统登录账号</el-checkbox>
          <div v-if="formData.createAccount" class="mt-3">
            <el-form-item label="登录账号">
              <el-input v-model="formData.account" placeholder="默认使用工号" />
            </el-form-item>
            <el-form-item label="初始密码">
              <el-input v-model="formData.password" type="password" placeholder="默认 123456" show-password />
            </el-form-item>
          </div>
        </div>
      </el-form>

      <template #footer>
        <el-button @click="drawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          保存档案
        </el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getOrgsApi,
  getDepartmentsApi,
  getEmployeesApi,
  saveEmployeeApi,
  deleteEmployeeApi,
  type OrgItem,
  type DepartmentItem,
  type EmployeeItem,
  type EmployeeQueryRequest,
  type EmployeeSaveInput
} from '@/api/internalOrg'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const tableData = ref<EmployeeItem[]>([])
const total = ref<number>(0)
const orgList = ref<OrgItem[]>([])
const deptTreeOptions = ref<DepartmentItem[]>([])

const queryParam = reactive<EmployeeQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  orgId: undefined,
  keyword: '',
  state: undefined
})

const drawerVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)

const formData = reactive<EmployeeSaveInput>({
  id: null,
  userId: undefined,
  createAccount: false,
  account: '',
  password: '',
  orgId: '',
  deptId: '',
  employeeNo: '',
  name: '',
  jobTitle: '',
  mobile: '',
  email: '',
  state: 1,
  joinedAt: ''
})

const formRules: FormRules = {
  employeeNo: [{ required: true, message: '请输入工号', trigger: 'blur' }],
  name: [{ required: true, message: '请输入真实姓名', trigger: 'blur' }],
  orgId: [{ required: true, message: '请选择所属组织', trigger: 'change' }],
  deptId: [{ required: true, message: '请选择所属部门', trigger: 'change' }]
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getEmployeesApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.orgId = undefined
  queryParam.keyword = ''
  queryParam.state = undefined
  handleSearch()
}

async function loadDepartmentsForOrg(orgId: string) {
  if (!orgId) {
    deptTreeOptions.value = []
    return
  }
  try {
    deptTreeOptions.value = await getDepartmentsApi(orgId)
  } catch (err) {
    console.error(err)
    deptTreeOptions.value = []
  }
}

async function handleOrgChange(val: string) {
  formData.deptId = ''
  await loadDepartmentsForOrg(val)
}

async function handleCreate() {
  editingId.value = null
  formData.id = null
  formData.employeeNo = ''
  formData.name = ''
  formData.orgId = orgList.value.length > 0 ? orgList.value[0].id : ''
  formData.deptId = ''
  formData.jobTitle = ''
  formData.mobile = ''
  formData.email = ''
  formData.state = 1
  formData.joinedAt = ''
  formData.createAccount = false
  formData.account = ''
  formData.password = ''
  if (formData.orgId) {
    await loadDepartmentsForOrg(formData.orgId)
  }
  drawerVisible.value = true
}

async function handleEdit(row: EmployeeItem) {
  editingId.value = row.id
  formData.id = row.id
  formData.employeeNo = row.employeeNo
  formData.name = row.name
  formData.orgId = row.orgId
  formData.deptId = row.deptId
  formData.jobTitle = row.jobTitle || ''
  formData.mobile = row.mobile || ''
  formData.email = row.email || ''
  formData.state = row.state
  formData.joinedAt = row.joinedAt || ''
  formData.createAccount = false
  if (formData.orgId) {
    await loadDepartmentsForOrg(formData.orgId)
  }
  drawerVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveEmployeeApi(formData)
      ElMessage.success('员工档案保存成功')
      drawerVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function handleDelete(row: EmployeeItem) {
  ElMessageBox.confirm(`确定要移除员工 "${row.name} (${row.employeeNo})" 吗？`, '移除确认', {
    confirmButtonText: '确定移除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteEmployeeApi(row.id)
    ElMessage.success('员工已移除')
    await loadData()
  })
}

const columns = ref<GridColumnItem[]>([
  { prop: 'employeeNo', label: '工号', visible: true },
  { prop: 'name', label: '员工姓名', visible: true },
  { prop: 'orgName', label: '所属组织', visible: true },
  { prop: 'deptName', label: '归属部门', visible: true },
  { prop: 'jobTitle', label: '职位/岗位', visible: true },
  { prop: 'mobile', label: '手机号码', visible: true },
  { prop: 'state', label: '状态', visible: true },
  { prop: 'joinedAt', label: '入职日期', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(async () => {
  try {
    orgList.value = await getOrgsApi()
  } catch (err) {
    console.error(err)
  }
  loadData()
})
</script>

<style scoped lang="scss">
.employee-container {
  .search-card {
    margin-bottom: 16px;

    .filter-form {
      :deep(.el-form-item) {
        margin-bottom: 0;
        margin-right: 16px;
      }
    }
  }

  .table-card {
    .compact-table {
      width: 100%;
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>
