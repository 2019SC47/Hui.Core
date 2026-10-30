<template>
  <div class="config-manage-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">系统参数与全局配置</h2>
        <p class="page-desc">维护全平台运行参数，支持公共配置按需向前端客户端广播与动态热加载</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" :icon="Plus" @click="handleCreate">新增配置项</el-button>
        <el-button :icon="Refresh" circle @click="fetchData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="filters" class="filter-form">
        <el-form-item label="配置分组">
          <el-select v-model="filters.groupCode" placeholder="全部分组" clearable style="width: 150px" @change="fetchData">
            <el-option label="System (系统基础)" value="System" />
            <el-option label="Security (安全风控)" value="Security" />
            <el-option label="Storage (存储配置)" value="Storage" />
            <el-option label="Community (社区论坛)" value="Community" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="filters.keyword"
            placeholder="搜索配置键、值或说明"
            clearable
            style="width: 240px"
          />
        </el-form-item>
        <el-form-item>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格卡片 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="system-config-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="filteredData"
        border
        style="width: 100%"
      >
        <el-table-column v-if="isColVisible('groupCode')" prop="groupCode" label="分组" width="130" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getGroupTag(row.groupCode)">
              {{ row.groupCode || '通用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('configKey')" prop="configKey" label="配置键 (ConfigKey)" min-width="210" show-overflow-tooltip>
          <template #default="{ row }">
            <code class="key-code">{{ row.configKey }}</code>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('configValue')" prop="configValue" label="配置值 (Value)" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="value-text">{{ row.configValue ?? '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('description')" prop="description" label="说明" min-width="200" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('isPublic')" prop="isPublic" label="开放访问" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.isPublic ? 'success' : 'info'">
              {{ row.isPublic ? '公共可读' : '内部私有' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleEdit(row as any)">
              编辑
            </el-button>
            <el-button type="danger" link size="small" :loading="deletingId === row.id" @click="handleDelete(row as any)">
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无系统配置" />
        </template>
      </el-table>
    </el-card>

    <!-- 弹窗：配置编辑 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="560px"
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
        <el-form-item label="所属分组" prop="groupCode">
          <el-select
            v-model="formData.groupCode"
            placeholder="请选择或输入分组"
            filterable
            allow-create
            style="width: 100%"
          >
            <el-option label="System (系统基础)" value="System" />
            <el-option label="Security (安全风控)" value="Security" />
            <el-option label="Storage (存储配置)" value="Storage" />
            <el-option label="Community (社区论坛)" value="Community" />
          </el-select>
        </el-form-item>
        <el-form-item label="配置键名" prop="configKey">
          <el-input
            v-model="formData.configKey"
            placeholder="如: security.password.min_length"
            :disabled="!!formData.id"
          />
        </el-form-item>
        <el-form-item label="配置数值" prop="configValue">
          <el-input
            v-model="formData.configValue"
            type="textarea"
            :rows="3"
            placeholder="请输入配置参数值"
          />
        </el-form-item>
        <el-form-item label="说明备注" prop="description">
          <el-input
            v-model="formData.description"
            placeholder="配置项的作用与取值范围提示"
          />
        </el-form-item>
        <el-form-item label="客户端公开" prop="isPublic">
          <el-switch
            v-model="formData.isPublic"
            active-text="允许外部客户端免密获取 (GET /api/v1/config/public)"
          />
        </el-form-item>
        <el-form-item label="生效状态" prop="enabled">
          <el-switch v-model="formData.enabled" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { ref, reactive, computed, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getConfigsApi,
  saveConfigApi,
  deleteConfigApi,
  type ConfigItem,
  type ConfigSaveInput
} from '@/api/config'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const deletingId = ref<string | null>(null)
const rawList = ref<ConfigItem[]>([])

const filters = reactive({
  groupCode: '',
  keyword: ''
})

const dialogVisible = ref(false)
const dialogTitle = ref('新增配置项')
const formRef = ref<FormInstance>()

const formData = reactive<ConfigSaveInput>({
  id: null,
  configKey: '',
  configValue: '',
  groupCode: 'System',
  description: '',
  isPublic: false,
  enabled: true
})

const formRules: FormRules = {
  configKey: [{ required: true, message: '请输入配置键名', trigger: 'blur' }]
}

function getGroupTag(group?: string | null): 'primary' | 'success' | 'warning' | 'info' | 'danger' {
  switch (group) {
    case 'Security':
      return 'danger'
    case 'System':
      return 'primary'
    case 'Storage':
      return 'success'
    case 'Community':
      return 'warning'
    default:
      return 'info'
  }
}

const filteredData = computed(() => {
  return rawList.value.filter(item => {
    if (filters.keyword) {
      const kw = filters.keyword.toLowerCase()
      const matchKey = item.configKey.toLowerCase().includes(kw)
      const matchVal = (item.configValue || '').toLowerCase().includes(kw)
      const matchDesc = (item.description || '').toLowerCase().includes(kw)
      if (!matchKey && !matchVal && !matchDesc) return false
    }
    return true
  })
})

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    rawList.value = await getConfigsApi(filters.groupCode || undefined)
  } catch (err) {
    loadError.value = true
    console.error(err)
  } finally {
    loading.value = false
  }
}

function handleReset() {
  filters.groupCode = ''
  filters.keyword = ''
  fetchData()
}

function handleCreate() {
  formData.id = null
  formData.configKey = ''
  formData.configValue = ''
  formData.groupCode = filters.groupCode || 'System'
  formData.description = ''
  formData.isPublic = false
  formData.enabled = true
  dialogTitle.value = '新增配置项'
  dialogVisible.value = true
}

function handleEdit(row: ConfigItem) {
  formData.id = row.id
  formData.configKey = row.configKey
  formData.configValue = row.configValue ?? ''
  formData.groupCode = row.groupCode ?? 'System'
  formData.description = row.description ?? ''
  formData.isPublic = row.isPublic
  formData.enabled = row.enabled
  dialogTitle.value = '编辑配置项'
  dialogVisible.value = true
}

async function handleDelete(row: ConfigItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确认删除配置项「${row.configKey}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteConfigApi(row.id)
    ElMessage.success('配置项已成功删除')
    fetchData()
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
    await saveConfigApi(formData)
    ElMessage.success('配置保存成功')
    dialogVisible.value = false
    fetchData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'groupCode', label: '分组', visible: true },
  { prop: 'configKey', label: '配置键 (ConfigKey)', visible: true },
  { prop: 'configValue', label: '配置值 (Value)', visible: true },
  { prop: 'description', label: '说明', visible: true },
  { prop: 'isPublic', label: '开放访问', visible: true },
  { prop: 'enabled', label: '状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.config-manage-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.key-code {
  font-family: monospace;
  font-size: 12px;
  background-color: var(--el-fill-color-light);
  padding: 2px 6px;
  border-radius: var(--pems-radius-sm);
  color: var(--el-color-primary);
}

.value-text {
  color: var(--el-text-color-primary);
}
</style>
