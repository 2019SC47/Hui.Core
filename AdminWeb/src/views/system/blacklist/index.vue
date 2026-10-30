<template>
  <div class="blacklist-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">平台安全黑名单</h2>
        <p class="page-desc">管理平台层面的账号、IP 及恶意设备封禁，拦截登录换票与敏感操作</p>
      </div>
      <div class="header-actions">
        <el-button type="danger" :icon="Plus" @click="handleCreate">添加封禁记录</el-button>
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="封禁类型">
          <el-select v-model="queryParam.type" placeholder="全部类型" clearable style="width: 140px" @change="handleSearch">
            <el-option label="用户封禁 (User)" value="user" />
            <el-option label="IP 拦截 (IP)" value="ip" />
            <el-option label="设备黑名单 (Device)" value="device" />
          </el-select>
        </el-form-item>
        <el-form-item label="管控状态">
          <el-select v-model="queryParam.enabled" placeholder="全部状态" clearable style="width: 140px" @change="handleSearch">
            <el-option label="正在封禁中" :value="true" />
            <el-option label="已解封/失效" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格卡片 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-blacklist-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        style="width: 100%"
      >
        <el-table-column v-if="isColVisible('type')" prop="type" label="管控类型" width="130" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getTypeTag(row.type)">
              {{ getTypeLabel(row.type) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('封禁目标特征值')" label="封禁目标/特征值" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <code class="target-code">{{ row.value || row.userId || '-' }}</code>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('reason')" prop="reason" label="封禁原因与风控判定" min-width="240" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="reason-text">{{ row.reason || '无明确原因记录' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('expiresAt')" prop="expiresAt" label="有效期至" width="180" align="center">
          <template #default="{ row }">
            <el-tag v-if="!row.expiresAt" size="small" type="danger">永久生效</el-tag>
            <span v-else class="text-sm font-mono">{{ row.expiresAt }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="当前生效" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'danger' : 'info'" size="small">
              {{ row.enabled ? '封禁中' : '已失效' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="创建时间" width="170" align="center" />
        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleEdit(row as any)">
              修改
            </el-button>
            <el-button type="danger" link size="small" :loading="deletingId === row.id" @click="handleDelete(row as any)">
              解除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无黑名单记录" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <div class="pagination-wrapper">
        <PaginationBar
          :page-index="queryParam.pageIndex ?? 1"
          :page-size="queryParam.pageSize ?? 20"
          :total="total"
          @change="handlePageChange"
          @refresh="loadData"
        />
      </div>
    </el-card>

    <!-- 弹窗：编辑/添加黑名单 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="540px"
      append-to-body
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="100px"
        label-position="right"
      >
        <el-form-item label="管控类型" prop="type">
          <el-radio-group v-model="formData.type">
            <el-radio value="user">封禁用户 (User)</el-radio>
            <el-radio value="ip">封禁 IP 地址</el-radio>
            <el-radio value="device">封禁设备指纹</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item
          :label="formData.type === 'user' ? '用户标识/ID' : formData.type === 'ip' ? 'IP 地址' : '设备特征码'"
          prop="value"
        >
          <el-input
            v-model="formData.value"
            :placeholder="formData.type === 'user' ? '请输入用户 UUID 或账号' : formData.type === 'ip' ? '如: 192.168.1.1' : '请输入设备指纹 Hash'"
          />
        </el-form-item>

        <el-form-item label="封禁原因" prop="reason">
          <el-input
            v-model="formData.reason"
            type="textarea"
            :rows="3"
            placeholder="填写风控下发原因、工单号或违规举证"
          />
        </el-form-item>

        <el-form-item label="封禁时长">
          <div class="preset-buttons mb-2">
            <el-button size="small" @click="setExpirePreset(1)">1小时</el-button>
            <el-button size="small" @click="setExpirePreset(24)">24小时</el-button>
            <el-button size="small" @click="setExpirePreset(24 * 7)">7天</el-button>
            <el-button size="small" @click="setExpirePreset(24 * 30)">30天</el-button>
            <el-button size="small" type="danger" plain @click="formData.expiresAt = null">永久封禁</el-button>
          </div>
          <el-date-picker
            v-model="formData.expiresAt"
            type="datetime"
            placeholder="留空即为永久封禁"
            value-format="YYYY-MM-DD HH:mm:ss"
            style="width: 100%"
          />
        </el-form-item>

        <el-form-item label="立即生效" prop="enabled">
          <el-switch v-model="formData.enabled" active-text="启用封禁" inactive-text="暂停封禁" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="danger" :loading="submitting" @click="handleSubmit">确认封禁</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getBlacklistApi,
  saveBlacklistApi,
  deleteBlacklistApi,
  type BlacklistItem,
  type BlacklistQueryRequest,
  type BlacklistSaveInput
} from '@/api/blacklist'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const deletingId = ref<string | null>(null)
const tableData = ref<BlacklistItem[]>([])
const total = ref(0)

const queryParam = reactive<BlacklistQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  type: undefined,
  enabled: undefined
})

const dialogVisible = ref(false)
const dialogTitle = ref('添加封禁记录')
const formRef = ref<FormInstance>()

const formData = reactive<BlacklistSaveInput>({
  id: null,
  type: 'user',
  userId: null,
  value: '',
  reason: '',
  expiresAt: null,
  enabled: true
})

const formRules: FormRules = {
  type: [{ required: true, message: '请选择管控类型', trigger: 'change' }],
  value: [{ required: true, message: '请输入目标特征值或用户标识', trigger: 'blur' }],
  reason: [{ required: true, message: '请填写封禁原因', trigger: 'blur' }]
}

function getTypeTag(type: string): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (type) {
    case 'user':
      return 'danger'
    case 'ip':
      return 'warning'
    case 'device':
      return 'info'
    default:
      return 'primary'
  }
}

function getTypeLabel(type: string): string {
  switch (type) {
    case 'user':
      return '用户账号'
    case 'ip':
      return 'IP 地址'
    case 'device':
      return '硬件设备'
    default:
      return type
  }
}

function setExpirePreset(hours: number) {
  const d = new Date()
  d.setHours(d.getHours() + hours)
  const pad = (n: number) => n.toString().padStart(2, '0')
  formData.expiresAt = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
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
    const res = await getBlacklistApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch (err) {
    loadError.value = true
    console.error(err)
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.type = undefined
  queryParam.enabled = undefined
  queryParam.pageIndex = 1
  loadData()
}


function handleCreate() {
  formData.id = null
  formData.type = 'user'
  formData.userId = null
  formData.value = ''
  formData.reason = ''
  formData.expiresAt = null
  formData.enabled = true
  dialogTitle.value = '添加安全封禁记录'
  dialogVisible.value = true
}

function handleEdit(row: BlacklistItem) {
  formData.id = row.id
  formData.type = row.type
  formData.userId = row.userId || null
  formData.value = row.value || ''
  formData.reason = row.reason || ''
  formData.expiresAt = row.expiresAt || null
  formData.enabled = row.enabled
  dialogTitle.value = '修改封禁记录'
  dialogVisible.value = true
}

async function handleDelete(row: BlacklistItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确认解除该条封禁规则（${getTypeLabel(row.type)}: ${row.value || row.userId}）吗？`, '解除确认', {
      type: 'warning',
      confirmButtonText: '确认解封',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteBlacklistApi(row.id)
    ElMessage.success('已成功解除封禁')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  } finally {
    deletingId.value = null
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()
  submitting.value = true
  try {
    await saveBlacklistApi(formData)
    ElMessage.success('封禁规则已生效')
    dialogVisible.value = false
    loadData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'type', label: '管控类型', visible: true },
  { prop: '封禁目标特征值', label: '封禁目标/特征值', visible: true },
  { prop: 'reason', label: '封禁原因与风控判定', visible: true },
  { prop: 'expiresAt', label: '有效期至', visible: true },
  { prop: 'enabled', label: '当前生效', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadData()
})
</script>

<style scoped>
.blacklist-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.target-code {
  font-family: monospace;
  font-size: 13px;
  color: var(--el-color-danger);
  background-color: var(--el-color-danger-light-9);
  padding: 2px 6px;
  border-radius: var(--pems-radius-sm);
}

.reason-text {
  color: var(--el-text-color-primary);
}

.preset-buttons {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
