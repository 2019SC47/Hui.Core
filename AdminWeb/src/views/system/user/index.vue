<template>
  <div class="user-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">系统用户与凭据台账</h2>
        <p class="page-desc">维护登录账号、角色授权及所属组织</p>
      </div>
    </div>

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
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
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
      <div class="table-toolbar">
        <div class="toolbar-left">
          <span v-if="selectedRows.length" class="selection-info">
            已选 {{ selectedRows.length }} 项（仅当前页）
          </span>
          <span v-else class="selection-info muted">未选择任何行</span>
          <el-button
            v-if="selectedRows.length"
            link
            type="primary"
            @click="clearSelection"
          >
            清空选择
          </el-button>
          <el-button
            v-permission="'system.user.batch-enable'"
            plain
            :disabled="!selectedRows.length"
            :loading="batchOperating"
            @click="handleBatchEnable"
          >
            批量启用
          </el-button>
          <el-button
            v-permission="'system.user.batch-delete'"
            plain
            type="danger"
            :disabled="!selectedRows.length"
            :loading="batchOperating"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
        </div>
        <div class="toolbar-right">
          <el-tooltip
            content="按当前筛选与可见列导出全部结果（上限 5000 行）"
            placement="top"
          >
            <span class="batch-slot">
              <el-button
                v-permission="'system.user.export'"
                :icon="Download"
                :loading="exporting"
                @click="handleExport"
              >
                导出
              </el-button>
            </span>
          </el-tooltip>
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

      <GridTable
        ref="gridRef"
        :columns="tableColumns"
        :data="tableData"
        :loading="loading"
        selectable
        border
        stripe
        row-key="id"
        @selection-change="onSelectionChange"
      >
        <template #account="{ row }">
          <span class="account-code">{{ row.account }}</span>
        </template>
        <template #org="{ row }">
          <template v-if="row.orgNames && row.orgNames.length">
            <el-tag v-for="org in row.orgNames" :key="org" size="small" type="info" class="mr-1">
              {{ org }}
            </el-tag>
          </template>
          <span v-else class="text-muted">未分配</span>
        </template>
        <template #role="{ row }">
          <template v-if="row.roleNames && row.roleNames.length">
            <el-tag v-for="role in row.roleNames" :key="role" size="small" class="mr-1">
              {{ role }}
            </el-tag>
          </template>
          <span v-else class="text-muted">无角色</span>
        </template>
        <template #state="{ row }">
          <el-tag :type="row.state === 1 ? 'success' : 'danger'" size="small">
            {{ row.state === 1 ? '启用' : '停用' }}
          </el-tag>
        </template>
        <template #remark="{ row }">
          <el-tooltip v-if="row.remark" placement="top" :show-after="300">
            <template #content>
              <div class="remark-full">{{ row.remark }}</div>
            </template>
            <span class="remark-cell">{{ row.remark }}</span>
          </el-tooltip>
          <span v-else class="text-muted">—</span>
        </template>

        <template #append>
          <el-table-column label="操作" width="265" align="center" fixed="right">
            <template #default="{ row }">
              <el-button v-permission="'system.user.ai.configure'" link type="primary" size="small" :disabled="row.state !== 1" @click="aiTarget = row as UserListItem">AI 角色</el-button>
              <el-button
                link
                size="small"
                @click="openInspector(row as UserListItem)"
              >
                详情
              </el-button>
              <el-button
                v-permission="'system.user.save'"
                type="primary"
                link
                size="small"
                @click="handleEdit(row as UserListItem)"
              >
                编辑
              </el-button>
              <el-button
                v-permission="'system.user.reset-password'"
                type="warning"
                link
                size="small"
                @click="handleOpenReset(row as UserListItem)"
              >
                重置密码
              </el-button>
              <el-button
                v-permission="'system.user.delete'"
                type="danger"
                link
                size="small"
                @click="handleDelete(row as UserListItem)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
        </template>

        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="没有找到符合条件的用户" />
        </template>
      </GridTable>

      <PaginationBar
        :page-index="queryParam.pageIndex ?? 1"
        :page-size="queryParam.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>

    <!-- 用户详情聚合检查器：账号 / 角色 / 组织 / 最近登录（§7.1） -->
    <el-drawer v-model="inspectorVisible" title="用户详情" size="520px">
      <div v-if="inspectorTarget" v-loading="inspectorLoading" class="inspector">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="账号">{{ inspectorTarget.account }}</el-descriptions-item>
          <el-descriptions-item label="登录名">{{ inspectorTarget.loginName }}</el-descriptions-item>
          <el-descriptions-item label="姓名">{{ inspectorTarget.name }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="inspectorTarget.state === 1 ? 'success' : 'danger'" size="small">
              {{ inspectorTarget.state === 1 ? '启用' : '停用' }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="最后登录">{{ inspectorTarget.lastLoginAt || '—' }}</el-descriptions-item>
          <el-descriptions-item label="备注">{{ inspectorTarget.remark || '—' }}</el-descriptions-item>
        </el-descriptions>

        <div class="inspector-block">
          <p class="inspector-title">授权角色</p>
          <template v-if="inspectorFull?.roleIds?.length || inspectorTarget.roleNames?.length">
            <el-tag v-for="name in inspectorTarget.roleNames || []" :key="name" size="small" class="inspector-tag">{{ name }}</el-tag>
          </template>
          <span v-else class="text-muted">未分配</span>
        </div>

        <div class="inspector-block">
          <p class="inspector-title">所属组织</p>
          <template v-if="inspectorTarget.orgNames?.length">
            <el-tag v-for="name in inspectorTarget.orgNames" :key="name" size="small" type="info" class="inspector-tag">{{ name }}</el-tag>
          </template>
          <span v-else class="text-muted">未分配</span>
        </div>

        <div class="inspector-block">
          <p class="inspector-title">最近登录（含登录风险）</p>
          <p v-if="inspectorFailCount" class="inspector-risk">最近 {{ inspectorLogs.length }} 次登录中有 {{ inspectorFailCount }} 次失败</p>
          <el-table :data="inspectorLogs" border size="small">
            <el-table-column label="时间" width="150">
              <template #default="{ row }">{{ row.createdAt }}</template>
            </el-table-column>
            <el-table-column label="结果" width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.success ? 'success' : 'danger'" size="small">{{ row.success ? '成功' : '失败' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="IP" min-width="110">
              <template #default="{ row }">{{ row.ip || '—' }}</template>
            </el-table-column>
            <template #empty><EmptyState description="暂无登录记录" /></template>
          </el-table>
        </div>
      </div>
    </el-drawer>
    <AiUserConfigDialog v-if="aiTarget" :key="aiTarget.id" :user-id="aiTarget.id" :name="aiTarget.name || aiTarget.account" @close="aiTarget = null" />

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
                <el-radio :value="1">启用</el-radio>
                <el-radio :value="0">停用</el-radio>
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
import AiUserConfigDialog from './AiUserConfigDialog.vue'
import { computed, onMounted, onBeforeUnmount, reactive, ref } from 'vue'
const aiTarget = ref<{ id: string; name?: string; account: string } | null>(null)
import { getLoginLogsApi, type LoginLogItem } from '@/api/loginLog'
import { Plus, Search, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import GridTable from '@/components/common/GridTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import {
  getUsersApi,
  getUserDetailApi,
  saveUserApi,
  deleteUserApi,
  resetUserPasswordApi,
  exportUsersApi,
  getUserExportSchemaApi,
  batchEnableUsersApi,
  batchDeleteUsersApi,
  getRolesApi,
  getOrgsApi,
  type UserDetail,
  type UserListItem,
  type UserQueryRequest,
  type UserSaveInput,
  type UserExportRequest,
  type UserExportLeafColumn,
  type RoleItem,
  type OrgItem
} from '@/api/system'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const tableData = ref<UserListItem[]>([])
const total = ref<number>(0)
const gridRef = ref<InstanceType<typeof GridTable>>()
const selectedRows = ref<UserListItem[]>([])
const batchOperating = ref(false)

// 表格动态列设置
const tableColumns = ref<GridColumnItem[]>([
  { prop: 'account', label: '用户账号', visible: true },
  { prop: 'loginName', label: '登录名', visible: true },
  { prop: 'name', label: '用户姓名', visible: true },
  { prop: 'org', label: '所属组织', visible: true },
  { prop: 'role', label: '授权角色', visible: true },
  { prop: 'state', label: '状态', visible: true },
  { prop: 'lastLoginAt', label: '最后登录', visible: true },
  { prop: 'remark', label: '备注', visible: true, minWidth: 160 }
])

function onSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as UserListItem[]
}

function clearSelection() {
  gridRef.value?.clearSelection()
  selectedRows.value = []
}

const inspectorVisible = ref<boolean>(false)
const inspectorLoading = ref<boolean>(false)
const inspectorTarget = ref<UserListItem | null>(null)
const inspectorFull = ref<UserDetail | null>(null)
const inspectorLogs = ref<LoginLogItem[]>([])
const inspectorFailCount = computed(() => inspectorLogs.value.filter((log) => !log.success).length)

/** 详情检查器：账号 / 角色 / 组织来自列表与详情，最近登录按账号回查（§7.1 聚合口径） */
async function openInspector(row: UserListItem) {
  inspectorTarget.value = row
  inspectorFull.value = null
  inspectorLogs.value = []
  inspectorVisible.value = true
  inspectorLoading.value = true
  try {
    const [full, logs] = await Promise.all([
      getUserDetailApi(row.id).catch(() => null),
      getLoginLogsApi({ account: row.account, pageIndex: 1, pageSize: 8 }).catch(() => null),
    ])
    inspectorFull.value = full
    inspectorLogs.value = logs?.items ?? []
  } finally {
    inspectorLoading.value = false
  }
}

const queryParam = reactive<UserQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  state: undefined
})

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getUsersApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
    // 记录最后成功应用的查询条件，导出按这份口径取数，不用还没查询的输入值
    lastApplied.value = {
      keyword: queryParam.keyword?.trim() || undefined,
      state: queryParam.state ?? undefined
    }
  } catch {
    loadError.value = true
  } finally {
    // 翻页/查询后行数据已整体替换，同步清空本页选择
    selectedRows.value = []
    loading.value = false
  }
}

// —— 所见即所得导出（POST /admin/system/users/export） ——
const exporting = ref(false)
let exportAbort: AbortController | null = null
const lastApplied = ref<{ keyword?: string; state?: number }>({})

/** 导出列白名单与列宽（columnId 与服务端导出契约一致） */
const EXPORT_COLUMNS: Record<string, { title: string; width: number; formatId?: 'dateTimeMinute' }> = {
  account: { title: '用户账号', width: 150 },
  loginName: { title: '登录名', width: 130 },
  name: { title: '用户姓名', width: 130 },
  org: { title: '所属组织', width: 220 },
  role: { title: '授权角色', width: 220 },
  state: { title: '状态', width: 90 },
  lastLoginAt: { title: '最后登录时间', width: 180, formatId: 'dateTimeMinute' },
  remark: { title: '备注', width: 300 }
}

function parseExportFilename(disposition: string | undefined): string {
  if (disposition) {
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
    if (utf8) {
      try { return decodeURIComponent(utf8[1]) } catch { /* 回退到 filename */ }
    }
    const plain = /filename="?([^";]+)"?/i.exec(disposition)
    if (plain) return plain[1]
  }
  return '用户列表.xlsx'
}

async function handleExport() {
  if (exporting.value) return
  const columns: UserExportLeafColumn[] = tableColumns.value
    .filter(col => col.visible !== false && EXPORT_COLUMNS[col.prop])
    .map(col => ({ ...EXPORT_COLUMNS[col.prop], columnId: col.prop as UserExportLeafColumn['columnId'] }))
  if (!columns.length) {
    ElMessage.warning('请至少保留一列可见再导出')
    return
  }
  const body: UserExportRequest = {
    filters: {
      keyword: lastApplied.value.keyword,
      state: lastApplied.value.state
    },
    layout: {
      schemaVersion: 1,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai',
      columns
    }
  }
  exporting.value = true
  exportAbort = new AbortController()
  try {
    await getUserExportSchemaApi().catch(() => null)
    const response = await exportUsersApi(body, exportAbort.signal)
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = parseExportFilename(response.headers?.['content-disposition'])
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    ElMessage.success('导出文件已生成并开始下载')
  } finally {
    exporting.value = false
    exportAbort = null
  }
}

async function handleBatchEnable() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(`确定要批量启用选中的 ${ids.length} 个用户吗？`, '批量启用确认', {
      type: 'info',
      confirmButtonText: '确定启用',
      cancelButtonText: '取消'
    })
    batchOperating.value = true
    const res = await batchEnableUsersApi({ ids })
    ElMessage.success(`批量启用已完成：成功 ${res.successCount} 个，无需变更 ${res.unchangedCount} 个`)
    clearSelection()
    await loadData()
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error('批量启用失败')
    }
  } finally {
    batchOperating.value = false
  }
}

async function handleBatchDelete() {
  if (!selectedRows.value.length) return
  const ids = selectedRows.value.map(r => r.id)
  try {
    await ElMessageBox.confirm(`确定要彻底批量删除选中的 ${ids.length} 个用户吗？此操作不可恢复。`, '批量删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    batchOperating.value = true
    const res = await batchDeleteUsersApi({ ids })
    ElMessage.success(`批量删除已完成：成功删除 ${res.successCount} 个用户`)
    clearSelection()
    await loadData()
  } catch (err) {
    if (err !== 'cancel') {
      ElMessage.error('批量删除失败')
    }
  } finally {
    batchOperating.value = false
  }
}

onBeforeUnmount(() => {
  // 离页取消进行中的导出，避免悬挂请求继续占用服务端执行槽
  exportAbort?.abort()
})

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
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

// 重置密码
const resetDialogVisible = ref<boolean>(false)
const resetting = ref<boolean>(false)
const targetUser = ref<UserListItem | null>(null)
const resetForm = reactive<{ newPassword: string }>({
  newPassword: ''
})

const allRoles = ref<RoleItem[]>([])
const allOrgs = ref<OrgItem[]>([])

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
      newPassword: resetForm.newPassword.trim()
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
  ElMessageBox.confirm(
    `确定要彻底删除用户 "${row.name} (${row.account})" 吗？将一并删除其角色授权与登录凭据，且无法恢复。`,
    '危险操作确认',
    {
      confirmButtonText: '确定删除',
      cancelButtonText: '取消',
      type: 'warning'
    }
  ).then(async () => {
    await deleteUserApi(row.id)
    ElMessage.success(`用户 "${row.name}" 已删除`)
    clearSelection()
    // 末页删空后回退一页，避免停留在空页
    if (tableData.value.length === 1 && (queryParam.pageIndex ?? 1) > 1) {
      queryParam.pageIndex = (queryParam.pageIndex ?? 1) - 1
    }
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
    .table-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;

      .toolbar-left,
      .toolbar-right {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .selection-info {
        font-size: 13px;
        color: var(--el-text-color-secondary);

        &.muted {
          color: var(--el-text-color-placeholder);
        }
      }
    }

    .account-code {
      font-family: monospace;
      font-weight: 600;
      color: var(--el-color-primary);
    }

    .remark-cell {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .remark-full {
      white-space: pre-line;
      max-width: 360px;
      max-height: 240px;
      overflow: auto;
    }

    .batch-slot {
      display: inline-flex;
    }
  }

  .inspector {
    .inspector-block {
      margin-top: 14px;
    }
    .inspector-title {
      margin: 0 0 8px;
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
    .inspector-tag {
      margin-right: 6px;
      margin-bottom: 4px;
    }
    .inspector-risk {
      margin: 0 0 8px;
      font-size: 12px;
      color: var(--el-color-danger);
    }
  }

  .pwd-tip {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-top: 4px;

    code {
      background-color: var(--el-fill-color-light);
      padding: 2px 4px;
      border-radius: var(--pems-radius-sm);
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
