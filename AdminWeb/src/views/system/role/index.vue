<template>
  <div class="role-management-container">
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-title">角色列表</div>
        <div class="toolbar-buttons">
          <el-button
            v-permission="'system:role:add'"
            type="primary"
            :icon="Plus"
            @click="handleAdd"
          >
            新增角色
          </el-button>
        </div>
      </div>

      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        style="width: 100%"
      >
        <el-table-column prop="code" label="角色编码" width="180" />
        <el-table-column prop="name" label="角色名称" width="180" />
        <el-table-column prop="remark" label="角色描述" min-width="200" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'danger'" size="small">
              {{ row.enabled ? '启用' : '禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'system:role:edit'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'system:role:edit'"
              type="success"
              link
              size="small"
              @click="handleAssignPermission(row as any)"
            >
              权限分配
            </el-button>
            <el-button
              v-permission="'system:role:delete'"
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
import { getRoleListApi, type RoleItem } from '@/api/system'

const loading = ref<boolean>(false)
const tableData = ref<RoleItem[]>([])

async function loadData() {
  loading.value = true
  try {
    const res = await getRoleListApi()
    tableData.value = res.items
  } finally {
    loading.value = false
  }
}

function handleAdd() {
  ElMessage.info('新增角色 (业务骨架示例)')
}

function handleEdit(row: RoleItem) {
  ElMessage.info(`编辑角色: ${row.name}`)
}

function handleAssignPermission(row: RoleItem) {
  ElMessage.info(`为角色 [${row.name}] 分配权限 (对齐 Hui-Web Permission/Assign)`)
}

function handleDelete(row: RoleItem) {
  ElMessageBox.confirm(`确定删除角色 "${row.name}" 吗？`, '警告', {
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
.role-management-container {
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
