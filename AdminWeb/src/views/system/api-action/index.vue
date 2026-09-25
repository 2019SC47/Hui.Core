<template>
  <div class="api-action-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">API 接口动作</h2>
        <p class="page-desc">由后端 Host 启动自动扫描代码元数据，此处仅维护业务名称、动态权限编码及启用状态</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="loadData">刷新接口清单</el-button>
      </div>
    </div>

    <!-- 筛选栏 -->
    <div class="filter-section">
      <el-form :inline="true" class="filter-form">
        <el-form-item label="快速查找">
          <el-input
            v-model="keyword"
            placeholder="搜索 URL / 控制器 / 动作 / 权限"
            clearable
            style="width: 280px"
          />
        </el-form-item>
        <el-form-item label="HTTP Method">
          <el-select v-model="selectedMethod" placeholder="全部" clearable style="width: 120px">
            <el-option label="GET" value="GET" />
            <el-option label="POST" value="POST" />
            <el-option label="PUT" value="PUT" />
            <el-option label="DELETE" value="DELETE" />
          </el-select>
        </el-form-item>
        <el-form-item label="绑定状态">
          <el-select v-model="bindStatus" placeholder="全部" clearable style="width: 130px">
            <el-option label="已绑定权限" value="bound" />
            <el-option label="未绑定权限" value="unbound" />
          </el-select>
        </el-form-item>
      </el-form>
    </div>

    <!-- 紧凑高信息密度表格 -->
    <div class="table-wrapper">
      <el-table
        v-loading="loading"
        :data="filteredList"
        border
        stripe
        class="compact-table"
      >
        <el-table-column prop="httpMethod" label="Method" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="getMethodTag(row.httpMethod)" size="small" effect="plain" class="font-mono">
              {{ row.httpMethod }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="url" label="接口路由 (URL Pattern)" min-width="240">
          <template #default="{ row }">
            <span class="font-mono text-xs font-semibold text-gray-800">{{ row.url }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="name" label="业务名称" width="160" />
        <el-table-column prop="permissionCode" label="绑定权限编码 (permissionCode)" min-width="200">
          <template #default="{ row }">
            <el-tag v-if="row.permissionCode" size="small" type="primary" class="font-mono">
              {{ row.permissionCode }}
            </el-tag>
            <span v-else class="text-xs text-red-500 font-mono">未绑定权限 (默认拒绝)</span>
          </template>
        </el-table-column>
        <el-table-column label="代码定义 (Controller / Action)" min-width="220" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="text-xs text-gray-500 font-mono">
              {{ row.controller }}.{{ row.action }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="authType" label="认证方式" width="120" align="center">
          <template #default="{ row }">
            <el-tag size="small" type="info">{{ row.authType }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="enabled" label="启用" width="80" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '是' : '否' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              配置权限
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <el-empty description="未检索到匹配的 API 动作" />
        </template>
      </el-table>
    </div>

    <!-- 弹窗：配置接口权限编码与名称 -->
    <el-dialog
      v-model="dialogVisible"
      title="配置 API 接口动作权限"
      width="480px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="110px"
      >
        <el-form-item label="接口路径">
          <span class="font-mono text-xs">{{ activeItem?.httpMethod }} {{ activeItem?.url }}</span>
        </el-form-item>
        <el-form-item label="控制器/方法">
          <span class="font-mono text-xs text-gray-500">{{ activeItem?.controller }}.{{ activeItem?.action }}</span>
        </el-form-item>
        <el-form-item label="业务名称" prop="name">
          <el-input v-model="formData.name" placeholder="请输入接口中文描述" />
        </el-form-item>
        <el-form-item label="绑定权限编码" prop="permissionCode">
          <el-input
            v-model="formData.permissionCode"
            placeholder="如: system.user.save"
            clearable
          />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="formData.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          保存绑定
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { getApiActionsApi, saveApiActionApi, type ApiActionItem } from '@/api/system'

const loading = ref<boolean>(false)
const list = ref<ApiActionItem[]>([])
const keyword = ref<string>('')
const selectedMethod = ref<string>('')
const bindStatus = ref<string>('')

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const activeItem = ref<ApiActionItem | null>(null)

const formData = reactive({
  id: '',
  name: '',
  permissionCode: '',
  enabled: true
})

const formRules: FormRules = {
  name: [{ required: true, message: '请输入接口业务名称', trigger: 'blur' }]
}

const filteredList = computed(() => {
  return list.value.filter(item => {
    if (selectedMethod.value && item.httpMethod !== selectedMethod.value) return false
    if (bindStatus.value === 'bound' && !item.permissionCode) return false
    if (bindStatus.value === 'unbound' && item.permissionCode) return false

    if (keyword.value) {
      const kw = keyword.value.toLowerCase()
      return (
        item.url.toLowerCase().includes(kw) ||
        item.name.toLowerCase().includes(kw) ||
        item.controller.toLowerCase().includes(kw) ||
        (item.permissionCode && item.permissionCode.toLowerCase().includes(kw))
      )
    }
    return true
  })
})

async function loadData() {
  loading.value = true
  try {
    list.value = await getApiActionsApi()
  } finally {
    loading.value = false
  }
}

function handleEdit(row: ApiActionItem) {
  activeItem.value = row
  formData.id = row.id
  formData.name = row.name
  formData.permissionCode = row.permissionCode || ''
  formData.enabled = row.enabled
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveApiActionApi(formData)
      ElMessage.success('接口动作权限已保存')
      dialogVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function getMethodTag(method: string): 'primary' | 'success' | 'warning' | 'danger' | 'info' {
  switch (method) {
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

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.api-action-container {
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
  }
}
</style>
