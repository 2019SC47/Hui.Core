<template>
  <div class="user-management-container">
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="demo-form-inline">
        <el-form-item label="用户名">
          <el-input v-model="queryParam.userName" placeholder="请输入用户名" clearable />
        </el-form-item>
        <el-form-item label="手机号">
          <el-input v-model="queryParam.phoneNumber" placeholder="请输入手机号" clearable />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card mt-4">
      <div class="table-toolbar">
        <div class="toolbar-title">用户列表</div>
        <div class="toolbar-buttons">
          <el-button
            v-permission="'system:user:add'"
            type="primary"
            :icon="Plus"
            @click="handleAdd"
          >
            新增用户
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
        <el-table-column prop="userName" label="用户名" width="140" />
        <el-table-column prop="nickName" label="昵称" width="140" />
        <el-table-column prop="email" label="邮箱" min-width="180" />
        <el-table-column prop="phoneNumber" label="手机号码" width="140" />
        <el-table-column label="角色" min-width="160">
          <template #default="{ row }">
            <el-tag
              v-for="r in row.roles"
              :key="r"
              size="small"
              class="mr-1"
            >
              {{ r }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'system:user:edit'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'system:user:delete'"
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
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getUserListApi, type UserQueryRequest } from '@/api/system'
import type { CurrentUser } from '@/types/api'

const loading = ref<boolean>(false)
const tableData = ref<CurrentUser[]>([])
const total = ref<number>(0)

const queryParam = reactive<UserQueryRequest>({
  pageIndex: 1,
  pageSize: 10,
  userName: '',
  phoneNumber: ''
})

async function loadData() {
  loading.value = true
  try {
    const res = await getUserListApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.userName = ''
  queryParam.phoneNumber = ''
  handleSearch()
}

function handleAdd() {
  ElMessage.info('触发新增用户弹窗 (业务骨架示例)')
}

function handleEdit(row: CurrentUser) {
  ElMessage.info(`编辑用户: ${row.userName}`)
}

function handleDelete(row: CurrentUser) {
  ElMessageBox.confirm(`确定删除用户 "${row.userName}" 吗？`, '警告', {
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
.user-management-container {
  .mt-4 {
    margin-top: 16px;
  }
  .mr-1 {
    margin-right: 6px;
  }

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

  .pagination-container {
    margin-top: 16px;
    display: flex;
    justify-content: flex-end;
  }
}
</style>
