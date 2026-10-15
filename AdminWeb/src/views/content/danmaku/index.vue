<template>
  <div class="danmaku-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">弹幕管理</h2>
        <p class="page-desc">审核、启用或禁用视频弹幕，单条弹幕可定位到视频播放时间点</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 顶部过滤栏 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键词">
          <el-input
            v-model="queryParam.keyword"
            placeholder="弹幕内容 / 发送者"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="视频 ID">
          <el-input v-model="queryParam.videoId" placeholder="按视频筛选" clearable style="width: 160px" @keyup.enter="handleSearch" />
        </el-form-item>
        <el-form-item label="弹幕模式">
          <el-select v-model="queryParam.mode" placeholder="全部模式" clearable style="width: 140px" @change="handleSearch">
            <el-option label="滚动" value="scroll" />
            <el-option label="顶部固定" value="top" />
            <el-option label="底部固定" value="bottom" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用状态">
          <el-select v-model="queryParam.enabled" placeholder="全部状态" clearable style="width: 140px" @change="handleSearch">
            <el-option label="已启用" :value="true" />
            <el-option label="已禁用" :value="false" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 表格区 -->
    <el-card shadow="never" class="table-card">

      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="content-danmaku-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="tableData" border style="width: 100%">
        <el-table-column v-if="isColVisible('弹幕内容')" label="弹幕内容" min-width="260">
          <template #default="{ row }">
            <div class="danmaku-cell">
              <span class="danmaku-color" :style="{ background: row.color || '#e6e8eb' }" />
              <LongTextTooltip :text="row.content" />
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('videoTitle')" prop="videoTitle" label="所属视频" min-width="200" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('authorName')" prop="authorName" label="发送者" width="140" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('时间点')" label="时间点" width="100" align="center">
          <template #default="{ row }">
            <span class="font-mono">{{ formatTime(row.time) }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('mode')" prop="mode" label="模式" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="getModeTag(row.mode)">{{ getModeLabel(row.mode) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('enabled')" prop="enabled" label="启用状态" width="110" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.enabled ? 'success' : 'info'">
              {{ row.enabled ? '已启用' : '已禁用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('createdAt')" prop="createdAt" label="发送时间" width="170" align="center" />
        <el-table-column label="操作" width="170" fixed="right" align="center">
          <template #default="{ row }">
            <el-button
              v-permission="'content.video.danmaku.audit'"
              :type="row.enabled ? 'warning' : 'success'"
              link
              size="small"
              @click="handleToggle(row as any)"
            >
              {{ row.enabled ? '禁用' : '启用' }}
            </el-button>
            <el-button
              v-permission="'content.video.danmaku.delete'"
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
          <EmptyState v-else description="暂无弹幕数据" />
        </template>
      </el-table>

      <PaginationBar
        :page-index="queryParam.pageIndex ?? 1"
        :page-size="queryParam.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getDanmakuApi,
  toggleDanmakuEnabledApi,
  deleteDanmakuApi,
  type DanmakuItem,
  type DanmakuQueryRequest,
  type DanmakuMode
} from '@/api/video'

const loading = ref(false)
const loadError = ref(false)
const tableData = ref<DanmakuItem[]>([])
const total = ref(0)

const queryParam = reactive<DanmakuQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  videoId: '',
  mode: undefined,
  enabled: undefined
})

function getModeTag(mode: DanmakuMode): 'primary' | 'success' | 'warning' {
  switch (mode) {
    case 'top':
      return 'warning'
    case 'bottom':
      return 'success'
    default:
      return 'primary'
  }
}

function getModeLabel(mode: DanmakuMode): string {
  switch (mode) {
    case 'top':
      return '顶部固定'
    case 'bottom':
      return '底部固定'
    default:
      return '滚动'
  }
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getDanmakuApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.keyword = ''
  queryParam.videoId = ''
  queryParam.mode = undefined
  queryParam.enabled = undefined
  queryParam.pageIndex = 1
  loadData()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

async function handleToggle(row: DanmakuItem) {
  await toggleDanmakuEnabledApi(row.id, !row.enabled)
  ElMessage.success(row.enabled ? '弹幕已禁用' : '弹幕已启用')
  loadData()
}

async function handleDelete(row: DanmakuItem) {
  try {
    await ElMessageBox.confirm(`确认删除该弹幕「${row.content}」吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
    await deleteDanmakuApi(row.id)
    ElMessage.success('弹幕已删除')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '弹幕内容', label: '弹幕内容', visible: true },
  { prop: 'videoTitle', label: '所属视频', visible: true },
  { prop: 'authorName', label: '发送者', visible: true },
  { prop: '时间点', label: '时间点', visible: true },
  { prop: 'mode', label: '模式', visible: true },
  { prop: 'enabled', label: '启用状态', visible: true },
  { prop: 'createdAt', label: '发送时间', visible: true },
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
.danmaku-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.danmaku-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.danmaku-color {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  border: 1px solid var(--el-border-color);
  flex-shrink: 0;
}

.danmaku-text {
  color: var(--el-text-color-primary);
}

.pagination-wrapper {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}
</style>
