<template>
  <div class="menu-management-container">
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">系统菜单列表</div>
        <div class="toolbar-buttons">
          <el-button
            v-permission="'system:menu:add'"
            type="primary"
            :icon="Plus"
            @click="handleAdd"
          >
            新增菜单
          </el-button>
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        row-key="id"
        border
        default-expand-all
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
        style="width: 100%"
      >
        <el-table-column prop="name" label="菜单名称" width="220" />
        <el-table-column prop="code" label="权限标识" width="180" />
        <el-table-column prop="route" label="路由地址" width="180" />
        <el-table-column prop="component" label="组件路径" min-width="180" />
        <el-table-column label="图标" width="80" align="center">
          <template #default="{ row }">
            <el-icon v-if="row.icon">
              <component :is="row.icon" />
            </el-icon>
          </template>
        </el-table-column>
        <el-table-column prop="sort" label="排序" width="80" align="center" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'system:menu:edit'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'system:menu:delete'"
              type="danger"
              link
              size="small"
              @click="handleDelete(row as any)"
            >
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getMenuListApi } from '@/api/system'
import type { MenuItem } from '@/types/api'

const loading = ref<boolean>(false)
const tableData = ref<MenuItem[]>([])

async function loadData() {
  loading.value = true
  try {
    const res = await getMenuListApi()
    tableData.value = res
  } finally {
    loading.value = false
  }
}

function handleAdd() {
  ElMessage.info('新增菜单项 (对齐 Hui-Web Permission/MenuConfig)')
}

function handleEdit(row: MenuItem) {
  ElMessage.info(`编辑菜单: ${row.name}`)
}

function handleDelete(row: MenuItem) {
  ElMessageBox.confirm(`确定删除菜单 "${row.name}" 吗？`, '警告', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(() => {
    ElMessage.success('已删除')
  })
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.menu-management-container {
  .table-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;

    .toolbar-title {
      font-size: 16px;
      font-weight: 600;
      color: #303133;
    }
  }
}
</style>
