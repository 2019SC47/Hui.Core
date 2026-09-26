<template>
  <div class="storage-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">文件资产与存储池治理 (Storage)</h2>
        <p class="page-desc">对齐 Core Storage 模块，管理全平台 FTP 物理文件资产池及与业务实体（头像、博客封面、聊天附件）的关联引用</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="handleRefreshCurrent">刷新</el-button>
      </div>
    </div>

    <!-- 标签页 -->
    <el-tabs v-model="activeTab" type="card" class="storage-tabs" @tab-change="handleTabChange">
      <!-- Tab 1: 物理文件池 -->
      <el-tab-pane label="物理存储文件 (file_storage)" name="physical">
        <!-- 筛选区 -->
        <div class="filter-section">
          <el-form :inline="true" :model="fileQuery" class="filter-form">
            <el-form-item label="关键字">
              <el-input
                v-model="fileQuery.keyword"
                placeholder="搜索文件名 / SHA256 Hash"
                clearable
                style="width: 240px"
                @keyup.enter="loadFiles"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="loadFiles">查询</el-button>
              <el-button :icon="Refresh" @click="resetFileQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <!-- 物理文件表格 -->
        <div class="table-wrapper">
          <el-table
            v-loading="fileLoading"
            :data="fileList"
            border
            stripe
            class="compact-table"
          >
            <el-table-column prop="fileName" label="原始文件名" min-width="180">
              <template #default="{ row }">
                <span class="font-medium text-gray-900">{{ row.fileName }}</span>
                <div class="text-xs text-gray-400 font-mono mt-0.5 truncate" :title="row.physicalName">
                  物理名: {{ row.physicalName }}
                </div>
              </template>
            </el-table-column>

            <el-table-column prop="extension" label="类型" width="80" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="info">{{ row.extension }}</el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="sizeBytes" label="大小" width="100" align="right">
              <template #default="{ row }">
                <span class="font-mono">{{ formatBytes(row.sizeBytes) }}</span>
              </template>
            </el-table-column>

            <el-table-column prop="ftpServerCode" label="存储节点" width="120" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="primary">{{ row.ftpServerCode }}</el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="ftpPath" label="存储路径" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="font-mono text-xs text-gray-500">{{ row.ftpPath }}</span>
              </template>
            </el-table-column>

            <el-table-column prop="relationCount" label="业务引用" width="95" align="center">
              <template #default="{ row }">
                <el-tag :type="row.relationCount ? 'success' : 'warning'" size="small">
                  {{ row.relationCount ? `${row.relationCount} 处引用` : '孤儿文件' }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="createdAt" label="入库时间" width="155" />

            <el-table-column label="操作" width="100" fixed="right" align="center">
              <template #default="{ row }">
                <el-button
                  type="danger"
                  link
                  size="small"
                  :disabled="!!row.relationCount"
                  @click="handleDeleteFile(row as any)"
                >
                  物理删除
                </el-button>
              </template>
            </el-table-column>

            <template #empty>
              <EmptyState description="存储池中暂无文件记录" />
            </template>
          </el-table>

          <!-- 分页 -->
          <div class="pagination-container">
            <el-pagination
              v-model:current-page="fileQuery.pageIndex"
              v-model:page-size="fileQuery.pageSize"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              :total="fileTotal"
              @size-change="loadFiles"
              @current-change="loadFiles"
            />
          </div>
        </div>
      </el-tab-pane>

      <!-- Tab 2: 业务关联记录 -->
      <el-tab-pane label="业务关联引用 (file_relation)" name="relations">
        <!-- 筛选区 -->
        <div class="filter-section">
          <el-form :inline="true" :model="relationQuery" class="filter-form">
            <el-form-item label="业务类型">
              <el-select
                v-model="relationQuery.businessType"
                placeholder="全部业务类型"
                clearable
                style="width: 170px"
              >
                <el-option label="用户头像 (Avatar)" value="Avatar" />
                <el-option label="博客封面 (BlogCover)" value="BlogCover" />
                <el-option label="聊天附件 (ChatAttachment)" value="ChatAttachment" />
                <el-option label="空间配图 (SpaceImage)" value="SpaceImage" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :icon="Search" @click="loadRelations">查询</el-button>
              <el-button :icon="Refresh" @click="resetRelationQuery">重置</el-button>
            </el-form-item>
          </el-form>
        </div>

        <!-- 关联表格 -->
        <div class="table-wrapper">
          <el-table
            v-loading="relationLoading"
            :data="relationList"
            border
            stripe
            class="compact-table"
          >
            <el-table-column prop="businessType" label="业务类型" width="150" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="primary">{{ row.businessType }}</el-tag>
              </template>
            </el-table-column>

            <el-table-column prop="businessId" label="关联实体 ID" min-width="180">
              <template #default="{ row }">
                <span class="font-mono text-xs text-gray-700">{{ row.businessId }}</span>
              </template>
            </el-table-column>

            <el-table-column prop="fileName" label="引用文件名" min-width="180" />

            <el-table-column prop="sizeBytes" label="文件大小" width="100" align="right">
              <template #default="{ row }">
                <span class="font-mono">{{ formatBytes(row.sizeBytes) }}</span>
              </template>
            </el-table-column>

            <el-table-column prop="createdAt" label="关联建立时间" width="155" />

            <el-table-column label="操作" width="100" fixed="right" align="center">
              <template #default="{ row }">
                <el-button
                  type="danger"
                  link
                  size="small"
                  @click="handleDeleteRelation(row as any)"
                >
                  解除关联
                </el-button>
              </template>
            </el-table-column>

            <template #empty>
              <EmptyState description="暂无业务关联记录" />
            </template>
          </el-table>

          <!-- 分页 -->
          <div class="pagination-container">
            <el-pagination
              v-model:current-page="relationQuery.pageIndex"
              v-model:page-size="relationQuery.pageSize"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next, jumper"
              :total="relationTotal"
              @size-change="loadRelations"
              @current-change="loadRelations"
            />
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getStorageFilesApi,
  deleteStorageFileApi,
  getFileRelationsApi,
  deleteFileRelationApi,
  type StorageFileItem,
  type StorageFileQuery,
  type FileRelationItem,
  type FileRelationQuery
} from '@/api/storage'

const activeTab = ref<'physical' | 'relations'>('physical')

// Tab 1: Physical Files
const fileLoading = ref<boolean>(false)
const fileList = ref<StorageFileItem[]>([])
const fileTotal = ref<number>(0)
const fileQuery = reactive<StorageFileQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: ''
})

// Tab 2: Relations
const relationLoading = ref<boolean>(false)
const relationList = ref<FileRelationItem[]>([])
const relationTotal = ref<number>(0)
const relationQuery = reactive<FileRelationQuery>({
  pageIndex: 1,
  pageSize: 20,
  businessType: undefined
})

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
}

async function loadFiles() {
  fileLoading.value = true
  try {
    const res = await getStorageFilesApi(fileQuery)
    fileList.value = res.items
    fileTotal.value = res.totalCount
  } finally {
    fileLoading.value = false
  }
}

function resetFileQuery() {
  fileQuery.keyword = ''
  fileQuery.pageIndex = 1
  loadFiles()
}

function handleDeleteFile(row: StorageFileItem) {
  ElMessageBox.confirm(`确定要彻底删除物理存储记录 "${row.fileName}" 吗？此操作不可撤销。`, '物理清理确认', {
    confirmButtonText: '确定物理删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    try {
      await deleteStorageFileApi(row.id)
      ElMessage.success('物理文件记录已清理')
      await loadFiles()
    } catch (err: unknown) {
      ElMessage.error(err instanceof Error ? err.message : '删除失败')
    }
  })
}

async function loadRelations() {
  relationLoading.value = true
  try {
    const res = await getFileRelationsApi(relationQuery)
    relationList.value = res.items
    relationTotal.value = res.totalCount
  } finally {
    relationLoading.value = false
  }
}

function resetRelationQuery() {
  relationQuery.businessType = undefined
  relationQuery.pageIndex = 1
  loadRelations()
}

function handleDeleteRelation(row: FileRelationItem) {
  ElMessageBox.confirm(`确定要解除该业务引用关联吗？`, '解除确认', {
    confirmButtonText: '确定解除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteFileRelationApi(row.id)
    ElMessage.success('业务引用已解除')
    await loadRelations()
  })
}

function handleTabChange(tabName: string | number) {
  if (tabName === 'physical') {
    loadFiles()
  } else {
    loadRelations()
  }
}

function handleRefreshCurrent() {
  if (activeTab.value === 'physical') {
    loadFiles()
  } else {
    loadRelations()
  }
}

onMounted(() => {
  loadFiles()
})
</script>

<style scoped lang="scss">
.storage-container {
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

  .storage-tabs {
    margin-top: 8px;
  }

  .filter-section {
    margin-bottom: 16px;
    background-color: #f9fafb;
    padding: 12px 16px 0;
    border-radius: 4px;

    .filter-form {
      .el-form-item {
        margin-bottom: 12px;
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
}
</style>
