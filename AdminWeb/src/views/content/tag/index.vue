<template>
  <div class="tag-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">标签与主题分类</h2>
        <p class="page-desc">维护博客与论坛主题聚合标签及其视觉标识色</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'content.tag.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          新增标签
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 表格区 -->
    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="content-tag-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="list"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('name')" prop="name" label="标签名称" min-width="160">
          <template #default="{ row }">
            <el-tag :color="row.color" effect="dark" size="small" class="tag-badge">
              {{ row.name }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('color')" prop="color" label="颜色色值" width="140">
          <template #default="{ row }">
            <span class="font-mono text-xs">{{ row.color }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('postCount')" prop="postCount" label="关联内容数" width="120" align="center" />
        <el-table-column label="操作" width="140" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-permission="'content.tag.save'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'content.tag.delete'"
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
          <EmptyState v-else description="暂无标签数据" />
        </template>
      </el-table>
    </el-card>

    <!-- 弹窗：编辑标签 -->
    <el-dialog
      v-model="dialogVisible"
      :title="editingId ? '编辑标签' : '新增标签'"
      width="440px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="90px"
      >
        <el-form-item label="标签名称" prop="name">
          <el-input v-model="formData.name" placeholder="如: .NET 10 / 架构设计" clearable />
        </el-form-item>
        <el-form-item label="标识颜色" prop="color">
          <div class="color-picker-row">
            <el-color-picker v-model="formData.color" />
            <span class="font-mono text-xs ml-2">{{ formData.color }}</span>
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { getTagsApi, saveTagApi, deleteTagApi, type TagItem } from '@/api/content'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const list = ref<TagItem[]>([])

const dialogVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)

const formData = reactive<Partial<TagItem>>({
  id: '',
  name: '',
  color: '#3b82f6'
})

const formRules: FormRules = {
  name: [{ required: true, message: '请输入标签名称', trigger: 'blur' }]
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    list.value = await getTagsApi()
  } catch {
    loadError.value = true
    list.value = []
  } finally {
    loading.value = false
  }
}

function handleCreate() {
  editingId.value = null
  formData.id = ''
  formData.name = ''
  formData.color = '#3b82f6'
  dialogVisible.value = true
}

function handleEdit(row: TagItem) {
  editingId.value = row.id
  formData.id = row.id
  formData.name = row.name
  formData.color = row.color
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await saveTagApi(formData)
      ElMessage.success('标签保存成功')
      dialogVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function handleDelete(row: TagItem) {
  ElMessageBox.confirm(`确定删除标签 "${row.name}" 吗？`, '提示', {
    type: 'warning'
  }).then(async () => {
    await deleteTagApi(row.id)
    ElMessage.success(`标签 "${row.name}" 已删除`)
    await loadData()
  })
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '标签名称', visible: true },
  { prop: 'color', label: '颜色色值', visible: true },
  { prop: 'postCount', label: '关联内容数', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.tag-container {
  .compact-table {
    width: 100%;
  }

  .tag-badge {
    border: none;
  }

  .color-picker-row {
    display: flex;
    align-items: center;
    .ml-2 {
      margin-left: 8px;
    }
  }
}
</style>
