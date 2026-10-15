<template>
  <div class="api-action-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">API 端点与接口权限</h2>
        <p class="page-desc">系统后端端点自动发现与动态鉴权治理，支持在线绑定权限编码与熔断启停</p>
      </div>
      <div class="header-actions">
        <el-tag type="info">已注册端点：{{ filteredData.length }}</el-tag>
        <el-button :icon="Refresh" circle @click="fetchData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="filters" class="filter-form">
        <el-form-item label="请求方式">
          <el-select v-model="filters.httpMethod" placeholder="全部方法" clearable style="width: 120px">
            <el-option label="GET" value="GET" />
            <el-option label="POST" value="POST" />
            <el-option label="PUT" value="PUT" />
            <el-option label="DELETE" value="DELETE" />
          </el-select>
        </el-form-item>
        <el-form-item label="鉴权模式">
          <el-select v-model="filters.authType" placeholder="全部模式" clearable style="width: 150px">
            <el-option label="Authorize (需鉴权)" value="Authorize" />
            <el-option label="AllowAnonymous (公开)" value="AllowAnonymous" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键字">
          <el-input
            v-model="filters.keyword"
            placeholder="搜索 URL、名称或控制器"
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
        <GridColumnSetting grid-key="system-api-action-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="filteredData"
        border
        style="width: 100%"
      >
        <el-table-column v-if="isColVisible('httpMethod')" prop="httpMethod" label="方法" width="90" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getMethodTag(row.httpMethod)" effect="dark" class="method-tag">
              {{ row.httpMethod }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('url')" prop="url" label="请求路由 (URL)" min-width="240" show-overflow-tooltip>
          <template #default="{ row }">
            <code class="url-code">{{ row.url }}</code>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('name')" prop="name" label="接口中文名称" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">
            <strong>{{ row.name || '未命名端点' }}</strong>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('后端定位')" label="后端定位" min-width="190" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="controller-target">{{ row.controller }}.{{ row.action }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('authType')" prop="authType" label="鉴权策略" width="130" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.authType === 'AllowAnonymous' ? 'info' : 'warning'">
              {{ row.authType }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('permissionCode')" prop="permissionCode" label="受控权限标识" min-width="180" show-overflow-tooltip>
          <template #default="{ row }">
            <el-tag v-if="row.permissionCode" size="small" type="success" class="perm-tag">
              {{ row.permissionCode }}
            </el-tag>
            <span v-else class="text-muted">（全授权通行）</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="可用状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              v-model="row.enabled"
              :loading="row._switchLoading"
              @change="(val: any) => handleToggleEnabled(row as any, !!val)"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleEdit(row as any)">
              配置
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无 API 端点记录" />
        </template>
      </el-table>
    </el-card>

    <!-- 接口配置抽屉 -->
    <el-drawer
      v-model="drawerVisible"
      title="配置 API 端点鉴权"
      size="480px"
      append-to-body
      destroy-on-close
    >
      <div v-if="activeItem" class="drawer-body">
        <el-descriptions title="端点物理特征" :column="1" border size="small">
          <el-descriptions-item label="请求方式">
            <el-tag size="small" :type="getMethodTag(activeItem.httpMethod)">{{ activeItem.httpMethod }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="端点路由">
            <code>{{ activeItem.url }}</code>
          </el-descriptions-item>
          <el-descriptions-item label="控制器">
            {{ activeItem.controller }}
          </el-descriptions-item>
          <el-descriptions-item label="动作方法">
            {{ activeItem.action }}
          </el-descriptions-item>
          <el-descriptions-item label="鉴权基线">
            {{ activeItem.authType }}
          </el-descriptions-item>
        </el-descriptions>

        <el-divider content-position="left">策略配置</el-divider>

        <el-form
          ref="formRef"
          :model="formData"
          label-width="110px"
          label-position="top"
        >
          <el-form-item label="接口中文名称">
            <el-input v-model="formData.name" placeholder="请输入接口中文业务说明" />
          </el-form-item>
          <el-form-item label="关联权限编码 (PermissionCode)">
            <el-input
              v-model="formData.permissionCode"
              placeholder="如: System.User.Manage，留空表示任何有效 Token 皆可调用"
              clearable
            />
            <div class="field-tip">配置权限编码后，只有被授予该权限角色的用户才能请求成功。</div>
          </el-form-item>
          <el-form-item label="服务启停">
            <el-switch v-model="formData.enabled" active-text="正常开放" inactive-text="熔断下线" />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="drawerVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">应用配置</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { ref, reactive, computed, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getApiActionsApi,
  saveApiActionApi,
  type ApiActionItem,
  type ApiActionSaveInput
} from '@/api/apiAction'

interface TableActionItem extends ApiActionItem {
  _switchLoading?: boolean
}

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const rawList = ref<TableActionItem[]>([])

const filters = reactive({
  httpMethod: '',
  authType: '',
  keyword: ''
})

const drawerVisible = ref(false)
const activeItem = ref<TableActionItem | null>(null)
const formData = reactive<ApiActionSaveInput>({
  id: '',
  name: '',
  permissionCode: '',
  enabled: true
})

function getMethodTag(method: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'success'
    case 'POST':
      return 'primary'
    case 'PUT':
      return 'warning'
    case 'DELETE':
      return 'danger'
    default:
      return 'info'
  }
}

const filteredData = computed(() => {
  return rawList.value.filter(item => {
    if (filters.httpMethod && item.httpMethod.toUpperCase() !== filters.httpMethod.toUpperCase()) {
      return false
    }
    if (filters.authType && item.authType !== filters.authType) {
      return false
    }
    if (filters.keyword) {
      const kw = filters.keyword.toLowerCase()
      const matchUrl = item.url.toLowerCase().includes(kw)
      const matchName = item.name.toLowerCase().includes(kw)
      const matchCtrl = item.controller.toLowerCase().includes(kw)
      if (!matchUrl && !matchName && !matchCtrl) return false
    }
    return true
  })
})

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getApiActionsApi()
    rawList.value = res.map(i => ({ ...i, _switchLoading: false }))
  } catch (err) {
    loadError.value = true
    console.error(err)
  } finally {
    loading.value = false
  }
}

function handleReset() {
  filters.httpMethod = ''
  filters.authType = ''
  filters.keyword = ''
}

function handleEdit(row: TableActionItem) {
  activeItem.value = row
  formData.id = row.id
  formData.name = row.name
  formData.permissionCode = row.permissionCode || ''
  formData.enabled = row.enabled
  drawerVisible.value = true
}

async function handleToggleEnabled(row: TableActionItem, val: boolean) {
  row._switchLoading = true
  try {
    await saveApiActionApi({
      id: row.id,
      name: row.name,
      permissionCode: row.permissionCode,
      enabled: val
    })
    ElMessage.success(`接口 [${row.name || row.url}] 状态已更新`)
  } catch (err) {
    row.enabled = !val
    console.error(err)
  } finally {
    row._switchLoading = false
  }
}

async function handleSubmit() {
  submitting.value = true
  try {
    await saveApiActionApi(formData)
    ElMessage.success('端点配置已成功保存')
    drawerVisible.value = false
    fetchData()
  } catch (err) {
    console.error(err)
  } finally {
    submitting.value = false
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'httpMethod', label: '方法', visible: true },
  { prop: 'url', label: '请求路由 (URL)', visible: true },
  { prop: 'name', label: '接口中文名称', visible: true },
  { prop: '后端定位', label: '后端定位', visible: true },
  { prop: 'authType', label: '鉴权策略', visible: true },
  { prop: 'permissionCode', label: '受控权限标识', visible: true },
  { prop: 'enabled', label: '可用状态', visible: true },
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
.api-action-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.method-tag {
  font-weight: 700;
  font-family: monospace;
}

.url-code {
  font-family: monospace;
  font-size: 13px;
  color: var(--el-color-primary);
}

.controller-target {
  font-family: monospace;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.perm-tag {
  font-family: monospace;
}

.text-muted {
  color: var(--el-text-color-placeholder);
  font-size: 12px;
}

.drawer-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 4px;
}
</style>
