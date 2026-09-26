<template>
  <div class="user-container">
    <!-- 筛选区 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="search-form">
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="账号 / 登录名 / 姓名"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select
            v-model="queryParam.state"
            placeholder="全部状态"
            clearable
            style="width: 130px"
          >
            <el-option label="正常启用" :value="1" />
            <el-option label="停用锁定" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 主表格区 -->
    <el-card shadow="never" class="table-card">
      <div class="table-header">
        <div class="left-actions">
          <span class="table-title">系统用户与凭据台账</span>
          <el-tag size="small" type="primary" effect="plain">维护登录账号、角色授权及所属组织</el-tag>
        </div>
        <div class="right-actions">
          <el-button :icon="Download" @click="handleExport">导出数据</el-button>
          <el-button
            v-permission="'system.user.save'"
            type="primary"
            :icon="Plus"
            @click="handleCreate"
          >
            新增用户
          </el-button>
          <GridColumnSetting grid-key="system-user" v-model:columns="tableColumns" />
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        style="width: 100%;"
      >
        <el-table-column v-if="isColVisible('account')" prop="account" label="用户账号" width="130">
          <template #default="{ row }">
            <span class="account-code">{{ (row as any).account }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('loginName')" prop="loginName" label="登录名" width="130" />
        <el-table-column v-if="isColVisible('name')" prop="name" label="用户姓名" width="130" />
        <el-table-column v-if="isColVisible('org')" label="所属组织" min-width="160">
          <template #default="{ row }">
            <template v-if="(row as any).orgNames && (row as any).orgNames.length">
              <el-tag
                v-for="org in (row as any).orgNames"
                :key="org"
                size="small"
                type="info"
                class="mr-1"
              >
                {{ org }}
              </el-tag>
            </template>
            <span v-else class="text-muted">未分配</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('role')" label="授权角色" min-width="160">
          <template #default="{ row }">
            <template v-if="(row as any).roleNames && (row as any).roleNames.length">
              <el-tag
                v-for="role in (row as any).roleNames"
                :key="role"
                size="small"
                class="mr-1"
              >
                {{ role }}
              </el-tag>
            </template>
            <span v-else class="text-muted">无角色</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('state')" prop="state" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="(row as any).state === 1 ? 'success' : 'danger'" size="small">
              {{ (row as any).state === 1 ? '正常' : '锁定' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('lastLoginAt')" prop="lastLoginAt" label="最后登录时间" width="160" align="center" />
        <el-table-column label="操作" width="200" align="center" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'system.user.save'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'system.user.reset-password'"
              type="warning"
              link
              size="small"
              @click="handleOpenReset(row as any)"
            >
              重置密码
            </el-button>
            <el-button
              v-permission="'system.user.delete'"
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>

        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无符合条件的用户数据" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-container">
        <el-pagination
          v-model:current-page="queryParam.pageIndex"
          v-model:page-size="queryParam.pageSize"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="loadData"
          @current-change="loadData"
        />
      </div>
    </el-card>

    <!-- 管理员重置密码对话框 -->
    <el-dialog
      v-model="resetDialogVisible"
      title="管理员重置用户密码"
      width="440px"
      destroy-on-close
    >
      <el-form label-position="top">
        <el-form-item label="目标用户">
          <el-input :model-value="`${targetUser?.name} (${targetUser?.account})`" disabled />
        </el-form-item>
        <el-form-item label="新设登录密码" required>
          <el-input
            v-model="resetForm.newPassword"
            type="password"
            placeholder="留空则自动重置为默认强密码 [Pems@2026]"
            show-password
          />
          <div class="pwd-tip">
            留空将统一重置为: <code>Pems@2026</code>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="resetDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="resetting" @click="handleConfirmReset">
          确认重置密码
        </el-button>
      </template>
    </el-dialog>

    <!-- 用户新增 / 编辑抽屉 -->
    <el-drawer
      v-model="drawerVisible"
      :title="editingId ? '编辑用户信息' : '新增系统用户'"
      size="560px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="95px"
        class="drawer-form"
      >
        <div class="form-group-title">基础账号信息</div>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="用户账号" prop="account">
              <el-input v-model="formData.account" placeholder="如: U000001" :disabled="!!editingId" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="登录名" prop="loginName">
              <el-input v-model="formData.loginName" placeholder="如: zhangsan" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="用户姓名" prop="name">
              <el-input v-model="formData.name" placeholder="真实姓名" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="账号状态" prop="state">
              <el-radio-group v-model="formData.state">
                <el-radio :value="1">正常</el-radio>
                <el-radio :value="0">锁定</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item
          label="登录密码"
          prop="password"
          :rules="editingId ? [] : [{ required: true, message: '新增用户必须设置初始密码', trigger: 'blur' }]"
        >
          <el-input
            v-model="formData.password"
            type="password"
            :placeholder="editingId ? '若不修改请留空' : '默认建议: 123456'"
            show-password
          />
        </el-form-item>

        <div class="form-group-title">拓展资料</div>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="用户昵称" prop="nickname">
              <el-input v-model="formData.nickname" placeholder="显示昵称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="英文名称" prop="nameEn">
              <el-input v-model="formData.nameEn" placeholder="英文名 / 拼音" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="备注说明" prop="remark">
          <el-input
            v-model="formData.remark"
            type="textarea"
            :rows="2"
            placeholder="账号备注说明"
          />
        </el-form-item>

        <div class="form-group-title">权限与组织分配</div>
        <el-form-item label="授权角色" prop="roleIds">
          <el-select
            v-model="formData.roleIds"
            multiple
            placeholder="请分配关联的角色"
            style="width: 100%"
          >
            <el-option
              v-for="role in allRoles"
              :key="role.id"
              :label="role.name"
              :value="role.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="所属组织" prop="orgs">
          <el-select
            v-model="selectedOrgIds"
            multiple
            placeholder="可关联多个组织 (首个为主组织)"
            style="width: 100%"
          >
            <el-option
              v-for="org in allOrgs"
              :key="org.id"
              :label="org.name"
              :value="org.id"
            />
          </el-select>
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="drawer-footer">
          <el-button @click="drawerVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            保存提交
          </el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { exportToCsv } from '@/utils/export'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import {
  getUsersApi,
  getUserDetailApi,
  saveUserApi,
  deleteUserApi,
  resetUserPasswordApi,
  getRolesApi,
  getOrgsApi,
  type UserListItem,
  type UserQueryRequest,
  type UserSaveInput,
  type RoleItem,
  type OrgItem
} from '@/api/system'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const tableData = ref<UserListItem[]>([])
const total = ref<number>(0)

// 表格动态列设置
const tableColumns = ref<GridColumnItem[]>([
  { prop: 'account', label: '用户账号', visible: true },
  { prop: 'loginName', label: '登录名', visible: true },
  { prop: 'name', label: '用户姓名', visible: true },
  { prop: 'org', label: '所属组织', visible: true },
  { prop: 'role', label: '授权角色', visible: true },
  { prop: 'state', label: '状态', visible: true },
  { prop: 'lastLoginAt', label: '最后登录', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = tableColumns.value.find(c => c.prop === prop)
  return item ? item.visible !== false : true
}

function handleExport() {
  if (!tableData.value.length) {
    ElMessage.warning('暂无数据可导出')
    return
  }
  exportToCsv(
    tableData.value,
    [
      { prop: 'account', label: '用户账号' },
      { prop: 'loginName', label: '登录名' },
      { prop: 'name', label: '真实姓名' },
      {
        prop: 'orgNames',
        label: '所属组织',
        formatter: val => (Array.isArray(val) ? val.join(' / ') : '')
      },
      {
        prop: 'roleNames',
        label: '授权角色',
        formatter: val => (Array.isArray(val) ? val.join(' / ') : '')
      },
      {
        prop: 'state',
        label: '状态',
        formatter: val => (val === 1 ? '正常启用' : '锁定停用')
      },
      { prop: 'lastLoginAt', label: '最后登录时间' }
    ],
    '系统用户列表'
  )
  ElMessage.success('用户列表数据已成功导出')
}

// 重置密码
const resetDialogVisible = ref<boolean>(false)
const resetting = ref<boolean>(false)
const targetUser = ref<UserListItem | null>(null)
const resetForm = reactive<{ newPassword: string }>({
  newPassword: ''
})

const allRoles = ref<RoleItem[]>([])
const allOrgs = ref<OrgItem[]>([])

const queryParam = reactive<UserQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  state: undefined
})

// 抽屉表单
const drawerVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)
const selectedOrgIds = ref<string[]>([])

const formData = reactive<UserSaveInput>({
  id: null,
  account: '',
  loginName: '',
  password: '',
  state: 1,
  name: '',
  nickname: '',
  nameEn: '',
  remark: '',
  roleIds: [],
  orgs: []
})

const formRules: FormRules = {
  account: [{ required: true, message: '请输入用户账号', trigger: 'blur' }],
  loginName: [{ required: true, message: '请输入登录名', trigger: 'blur' }],
  name: [{ required: true, message: '请输入用户真实姓名', trigger: 'blur' }]
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getUsersApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

async function loadMetadata() {
  try {
    const [roles, orgs] = await Promise.all([getRolesApi(), getOrgsApi()])
    allRoles.value = roles
    allOrgs.value = orgs
  } catch {
    // 忽略预加载错误
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.keyword = ''
  queryParam.state = undefined
  handleSearch()
}

function handleCreate() {
  editingId.value = null
  formData.id = null
  formData.account = ''
  formData.loginName = ''
  formData.password = '123456'
  formData.state = 1
  formData.name = ''
  formData.nickname = ''
  formData.nameEn = ''
  formData.remark = ''
  formData.roleIds = []
  formData.orgs = []
  selectedOrgIds.value = []
  drawerVisible.value = true
}

async function handleEdit(row: UserListItem) {
  editingId.value = row.id
  try {
    const detail = await getUserDetailApi(row.id)
    formData.id = detail.id
    formData.account = detail.account
    formData.loginName = detail.loginName
    formData.password = ''
    formData.state = detail.state
    formData.name = detail.name
    formData.nickname = detail.nickname || ''
    formData.nameEn = detail.nameEn || ''
    formData.remark = detail.remark || ''
    formData.roleIds = detail.roleIds || []
    selectedOrgIds.value = (detail.orgs || []).map(o => o.orgId)
    drawerVisible.value = true
  } catch {
    // 拦截器处理
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      formData.orgs = selectedOrgIds.value.map((orgId, idx) => ({
        orgId,
        isPrimary: idx === 0
      }))

      await saveUserApi(formData)
      ElMessage.success('用户保存成功')
      drawerVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function handleOpenReset(row: UserListItem) {
  targetUser.value = row
  resetForm.newPassword = ''
  resetDialogVisible.value = true
}

async function handleConfirmReset() {
  if (!targetUser.value) return
  resetting.value = true
  try {
    await resetUserPasswordApi({
      userId: targetUser.value.id,
      newPassword: resetForm.newPassword.trim() || undefined
    })
    ElMessage.success(`用户 "${targetUser.value.name}" 密码重置成功`)
    resetDialogVisible.value = false
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '重置密码失败')
  } finally {
    resetting.value = false
  }
}

function handleDelete(row: UserListItem) {
  ElMessageBox.confirm(`确定要彻底删除用户 "${row.name} (${row.account})" 吗？此操作将一并物理删除其所属角色及凭据数据。`, '危险操作确认', {
    confirmButtonText: '确定物理删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteUserApi(row.id)
    ElMessage.success('用户删除成功')
    await loadData()
  })
}

onMounted(() => {
  loadData()
  loadMetadata()
})
</script>

<style scoped lang="scss">
.user-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;

      .left-actions {
        display: flex;
        align-items: center;
        gap: 10px;

        .table-title {
          font-size: 15px;
          font-weight: 600;
          color: var(--el-text-color-primary);
        }
      }

      .right-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }
    }

    .account-code {
      font-family: monospace;
      font-weight: 600;
      color: var(--el-color-primary);
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .pwd-tip {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-top: 4px;

    code {
      background-color: var(--el-fill-color-light);
      padding: 2px 4px;
      border-radius: 4px;
    }
  }

  .drawer-form {
    padding: 0 10px;

    .form-group-title {
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
      margin: 16px 0 12px;
      padding-left: 8px;
      border-left: 3px solid var(--el-color-primary);

      &:first-child {
        margin-top: 0;
      }
    }
  }

  .text-muted {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
  }

  .mr-1 {
    margin-right: 4px;
  }
}
</style>
