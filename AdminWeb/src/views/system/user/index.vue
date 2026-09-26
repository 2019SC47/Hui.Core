<template>
  <div class="user-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">用户管理</h2>
        <p class="page-desc">维护系统登录账号、个人资料、角色授权及所属组织归属</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'system.user.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          新增用户
        </el-button>
      </div>
    </div>

    <!-- 筛选区 -->
    <div class="filter-section">
      <el-form :inline="true" :model="queryParam" class="filter-form">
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
    </div>

    <!-- 主表格区 -->
    <div class="table-wrapper">
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        class="compact-table"
      >
        <el-table-column prop="account" label="用户账号" width="130">
          <template #default="{ row }">
            <span class="font-mono font-medium text-gray-800">{{ row.account }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="loginName" label="登录名" width="130" />
        <el-table-column prop="name" label="用户姓名" width="130" />
        <el-table-column label="所属组织" min-width="160">
          <template #default="{ row }">
            <template v-if="row.orgNames && row.orgNames.length">
              <el-tag
                v-for="org in row.orgNames"
                :key="org"
                size="small"
                type="info"
                class="mr-1"
              >
                {{ org }}
              </el-tag>
            </template>
            <span v-else class="text-gray-400 text-xs">未分配</span>
          </template>
        </el-table-column>
        <el-table-column label="授权角色" min-width="160">
          <template #default="{ row }">
            <template v-if="row.roleNames && row.roleNames.length">
              <el-tag
                v-for="role in row.roleNames"
                :key="role"
                size="small"
                class="mr-1"
              >
                {{ role }}
              </el-tag>
            </template>
            <span v-else class="text-gray-400 text-xs">无角色</span>
          </template>
        </el-table-column>
        <el-table-column prop="state" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.state === 1 ? 'success' : 'danger'" size="small">
              {{ row.state === 1 ? '正常' : '锁定' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="lastLoginAt" label="最后登录时间" width="160" />
        <el-table-column label="操作" width="190" fixed="right">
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
              v-permission="'system.user.save'"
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

      <!-- 重置密码对话框 -->
      <el-dialog v-model="resetDialogVisible" title="重置用户登录密码" width="440px" destroy-on-close>
        <div class="reset-tip text-sm text-gray-500 mb-4">
          管理员可直接为用户指定新密码，或留空直接重置为系统默认密码 <code>Admin@123</code>。
        </div>
        <el-form :model="resetForm" label-width="90px">
          <el-form-item label="目标用户">
            <el-input :model-value="`${targetUser?.name || ''} (${targetUser?.account || ''})`" disabled />
          </el-form-item>
          <el-form-item label="设置新密码">
            <el-input
              v-model="resetForm.newPassword"
              placeholder="请输入新密码或留空使用默认密码"
              show-password
            />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="resetDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="resetting" @click="handleConfirmReset">确定重置</el-button>
        </template>
      </el-dialog>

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
    </div>

    <!-- 用户新增 / 编辑抽屉 (字段丰富，高信息密度分组展示) -->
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
            show-password
            :placeholder="editingId ? '留空表示不修改密码' : '请输入初始登录密码'"
          />
        </el-form-item>

        <div class="form-group-title">组织与角色分配</div>
        <el-form-item label="授权角色">
          <el-select
            v-model="formData.roleIds"
            multiple
            placeholder="请选择分配的角色"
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

        <el-form-item label="所属组织">
          <el-select
            v-model="selectedOrgIds"
            multiple
            placeholder="请选择归属组织机构"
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

        <div class="form-group-title">个人资料与备注</div>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="昵称" prop="nickname">
              <el-input v-model="formData.nickname" placeholder="个性昵称" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="英文名称" prop="nameEn">
              <el-input v-model="formData.nameEn" placeholder="English Name" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="备注说明" prop="remark">
          <el-input
            v-model="formData.remark"
            type="textarea"
            :rows="3"
            placeholder="个人情况或账号职责说明"
          />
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
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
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
  } catch (err) {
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
  } catch (err) {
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
  padding: 20px;
  background-color: #ffffff;
  border-radius: 6px;
  border: 1px solid #e5e7eb;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 16px;
    padding-bottom: 16px;
    border-bottom: 1px solid #f3f4f6;

    .header-info {
      .page-title {
        font-size: 18px;
        font-weight: 600;
        color: #111827;
        margin: 0 0 4px;
      }
      .page-desc {
        font-size: 13px;
        color: #6b7280;
        margin: 0;
      }
    }
  }

  .filter-section {
    margin-bottom: 16px;
    .filter-form {
      :deep(.el-form-item) {
        margin-bottom: 0;
        margin-right: 16px;
      }
    }
  }

  .table-wrapper {
    .compact-table {
      width: 100%;
    }
    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .drawer-form {
    padding: 0 10px;

    .form-group-title {
      font-size: 14px;
      font-weight: 600;
      color: #111827;
      margin: 16px 0 12px;
      padding-left: 8px;
      border-left: 3px solid #2563eb;

      &:first-child {
        margin-top: 0;
      }
    }
  }

  .mr-1 {
    margin-right: 4px;
  }
}
</style>
