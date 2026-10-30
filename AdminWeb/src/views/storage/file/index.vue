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
        <el-card shadow="never" class="search-card">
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
        </el-card>

        <!-- 物理文件表格 -->
        <el-card shadow="never" class="table-card">
          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="storage-file-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
            v-loading="fileLoading"
            :data="fileList"
            border
            stripe
            class="compact-table"
          >
            <el-table-column v-if="isColVisible('fileName')" prop="fileName" label="原始文件名" min-width="180">
              <template #default="{ row }">
                <span class="font-medium text-gray-900">{{ row.fileName }}</span>
                <div class="text-xs text-gray-400 font-mono mt-0.5 truncate" :title="row.physicalName">
                  物理名: {{ row.physicalName }}
                </div>
              </template>
            </el-table-column>

            <el-table-column v-if="isColVisible('extension')" prop="extension" label="类型" width="80" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="info">{{ row.extension }}</el-tag>
              </template>
            </el-table-column>

            <el-table-column v-if="isColVisible('sizeBytes')" prop="sizeBytes" label="大小" width="100" align="right">
              <template #default="{ row }">
                <span class="font-mono">{{ formatBytes(row.sizeBytes) }}</span>
              </template>
            </el-table-column>

            <el-table-column v-if="isColVisible('ftpServerCode')" prop="ftpServerCode" label="存储节点" width="120" align="center">
              <template #default="{ row }">
                <el-tag size="small" type="primary">{{ row.ftpServerCode }}</el-tag>
              </template>
            </el-table-column>

            <el-table-column v-if="isColVisible('ftpPath')" prop="ftpPath" label="存储路径" min-width="160" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="font-mono text-xs text-gray-500">{{ row.ftpPath }}</span>
              </template>
            </el-table-column>

            <el-table-column v-if="isColVisible('relationCount')" prop="relationCount" label="业务引用" width="95" align="center">
              <template #default="{ row }">
                <el-tag :type="row.relationCount ? 'success' : 'warning'" size="small">
                  {{ row.relationCount ? `${row.relationCount} 处引用` : '孤儿文件' }}
                </el-tag>
              </template>
            </el-table-column>

            <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="入库时间" width="155" />

            <el-table-column label="操作" width="100" fixed="right" align="center">
              <template #default="{ row }">
                <el-button
                  type="danger"
                  link
                  size="small"
                  :disabled="!!row.relationCount || actingId === row.id"
                  :loading="actingId === row.id"
                  @click="handleDeleteFile(row as any)"
                >
                  物理删除
                </el-button>
              </template>
            </el-table-column>

            <template #empty>
              <ErrorState v-if="fileError" @retry="loadFiles" />
              <EmptyState v-else description="存储池中暂无文件记录" />
            </template>
          </el-table>

          <!-- 分页 -->
          <div class="pagination-container">
            <PaginationBar
          :page-index="fileQuery.pageIndex ?? 1"
          :page-size="fileQuery.pageSize ?? 20"
          :total="fileTotal"
          @change="handlePageChange"
          @refresh="loadFiles"
        />
          </div>
        </el-card>
      </el-tab-pane>

      <!-- Tab 2: 业务关联记录 -->
      <el-tab-pane label="业务关联引用 (file_relation)" name="relations">
        <!-- 筛选区 -->
        <el-card shadow="never" class="search-card">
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
        </el-card>

        <!-- 关联表格 -->
        <el-card shadow="never" class="table-card">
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
                  :loading="actingId === row.id"
                  :disabled="!!actingId"
                  @click="handleDeleteRelation(row as any)"
                >
                  解除关联
                </el-button>
              </template>
            </el-table-column>

            <template #empty>
              <ErrorState v-if="relationError" @retry="loadRelations" />
              <EmptyState v-else description="暂无业务关联记录" />
            </template>
          </el-table>

          <!-- 分页 -->
          <div class="pagination-container">
            <PaginationBar
              :page-index="relationQuery.pageIndex ?? 1"
              :page-size="relationQuery.pageSize ?? 20"
              :total="relationTotal"
              @change="handleRelationPageChange"
              @refresh="loadRelations"
            />
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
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
const fileError = ref<boolean>(false)
const fileList = ref<StorageFileItem[]>([])
const fileTotal = ref<number>(0)
const fileQuery = reactive<StorageFileQuery>({
  pageIndex: 1,
  pageSize: 20,
  keyword: ''
})
const actingId = ref<string | null>(null)

// Tab 2: Relations
const relationLoading = ref<boolean>(false)
const relationError = ref<boolean>(false)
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

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  fileQuery.pageIndex = page.pageIndex
  fileQuery.pageSize = page.pageSize
  loadFiles()
}

function handleRelationPageChange(page: { pageIndex: number; pageSize: number }) {
  relationQuery.pageIndex = page.pageIndex
  relationQuery.pageSize = page.pageSize
  loadRelations()
}

/** 查询或翻页比请求快时，先发出的响应可能后到，用票号丢弃旧页 */
let fileLoadTicket = 0

async function loadFiles() {
  const ticket = ++fileLoadTicket
  fileLoading.value = true
  fileError.value = false
  try {
    const res = await getStorageFilesApi(fileQuery)
    if (ticket !== fileLoadTicket) return
    fileList.value = res.items
    fileTotal.value = res.totalCount
  } catch {
    if (ticket === fileLoadTicket) {
      fileError.value = true
      fileList.value = []
      fileTotal.value = 0
    }
  } finally {
    if (ticket === fileLoadTicket) fileLoading.value = false
  }
}

function resetFileQuery() {
  fileQuery.keyword = ''
  fileQuery.pageIndex = 1
  loadFiles()
}

async function handleDeleteFile(row: StorageFileItem) {
  if (actingId.value) return
  try {
    await ElMessageBox.confirm(`确定要彻底删除物理存储记录 "${row.fileName}" 吗？此操作不可撤销。`, '物理清理确认', {
      confirmButtonText: '确定物理删除',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  actingId.value = row.id
  try {
    await deleteStorageFileApi(row.id)
    ElMessage.success('物理文件记录已清理')
    await loadFiles()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    actingId.value = null
  }
}

let relationLoadTicket = 0

async function loadRelations() {
  const ticket = ++relationLoadTicket
  relationLoading.value = true
  relationError.value = false
  try {
    const res = await getFileRelationsApi(relationQuery)
    if (ticket !== relationLoadTicket) return
    relationList.value = res.items
    relationTotal.value = res.totalCount
  } catch {
    if (ticket === relationLoadTicket) {
      relationError.value = true
      relationList.value = []
      relationTotal.value = 0
    }
  } finally {
    if (ticket === relationLoadTicket) relationLoading.value = false
  }
}

function resetRelationQuery() {
  relationQuery.businessType = undefined
  relationQuery.pageIndex = 1
  loadRelations()
}

async function handleDeleteRelation(row: FileRelationItem) {
  if (actingId.value) return
  try {
    await ElMessageBox.confirm(`确定要解除该业务引用关联吗？`, '解除确认', {
      confirmButtonText: '确定解除',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  actingId.value = row.id
  try {
    await deleteFileRelationApi(row.id)
    ElMessage.success('业务引用已解除')
    await loadRelations()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    actingId.value = null
  }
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

const columns = ref<GridColumnItem[]>([
  { prop: 'fileName', label: '原始文件名', visible: true },
  { prop: 'extension', label: '类型', visible: true },
  { prop: 'sizeBytes', label: '大小', visible: true },
  { prop: 'ftpServerCode', label: '存储节点', visible: true },
  { prop: 'ftpPath', label: '存储路径', visible: true },
  { prop: 'relationCount', label: '业务引用', visible: true },
  { prop: 'createdAt', label: '入库时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadFiles()
})
</script>

<style scoped lang="scss">
.storage-container {
  .search-card {
    margin-bottom: 16px;

    .filter-form {
      :deep(.el-form-item) {
        margin-bottom: 0;
        margin-right: 16px;
      }
    }
  }

  .table-card {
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
