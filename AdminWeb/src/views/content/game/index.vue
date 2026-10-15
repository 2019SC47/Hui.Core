<template>
  <div class="game-management-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">平台游戏资料与发行渠道管理</h2>
        <p class="page-desc">维护游戏封面、开发商与多平台发行渠道，支持接入 Steam 官方目录增量同步</p>
      </div>
      <div class="header-actions">
        <el-button type="warning" plain :loading="syncing" @click="handleSyncSteam">
          <el-icon><RefreshRight /></el-icon>
          同步 Steam 目录
        </el-button>
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryForm" class="search-form">
        <el-form-item label="游戏名称">
          <el-input
            v-model="queryForm.keyword"
            placeholder="搜索游戏标题/开发商"
            clearable
            style="width: 220px;"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="发行平台">
          <el-select v-model="queryForm.platform" placeholder="全部平台" clearable style="width: 130px;">
            <el-option label="PC (Steam/Epic)" value="PC" />
            <el-option label="PlayStation 5" value="PS5" />
            <el-option label="Xbox Series" value="Xbox" />
            <el-option label="Nintendo Switch" value="Switch" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="queryForm.status" placeholder="全部" clearable style="width: 110px;">
            <el-option label="上架运营" value="online" />
            <el-option label="下架隐藏" value="offline" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch">查询</el-button>
          <el-button :icon="Refresh" @click="handleReset">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="content-game-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="loading" :data="gameList" border stripe style="width: 100%;">
        <el-table-column v-if="isColVisible('游戏封面与标题')" label="游戏封面与标题" min-width="260">
          <template #default="{ row }">
            <div class="game-title-cell">
              <el-image
                :src="(row as any).coverUrl"
                fit="cover"
                class="game-cover-img"
              >
                <template #error>
                  <div class="image-slot">🎮</div>
                </template>
              </el-image>
              <div class="game-info">
                <span class="game-name">{{ (row as any).title }}</span>
                <span class="game-dev">{{ (row as any).developer }} · {{ (row as any).publisher }}</span>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('steamAppId')" prop="steamAppId" label="Steam AppID" width="130" align="center">
          <template #default="{ row }">
            <el-tag v-if="(row as any).steamAppId" size="small" effect="plain" type="info">
              #{{ (row as any).steamAppId }}
            </el-tag>
            <span v-else class="text-placeholder">-</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('支持平台')" label="支持平台" width="160" align="center">
          <template #default="{ row }">
            <div class="platform-tags">
              <el-tag
                v-for="p in (row as any).platforms"
                :key="p"
                size="small"
                effect="light"
                class="platform-tag"
              >
                {{ p }}
              </el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('定价与折扣')" label="定价与折扣" width="140" align="center">
          <template #default="{ row }">
            <div class="price-cell">
              <span class="current-price">￥{{ (row as any).currentPrice }}</span>
              <span v-if="(row as any).discountRate > 0" class="discount-badge">-{{ (row as any).discountRate }}%</span>
              <span v-if="(row as any).discountRate > 0" class="original-price">￥{{ (row as any).originalPrice }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('followersCount')" prop="followersCount" label="关注热度" width="110" align="center">
          <template #default="{ row }">
            <span class="followers-count">🔥 {{ (row as any).followersCount }}</span>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('status')" prop="status" label="上架状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).status === 'online' ? 'success' : 'info'">
              {{ (row as any).status === 'online' ? '在线' : '已下架' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column v-if="isColVisible('lastSyncAt')" prop="lastSyncAt" label="最后同步时间" width="160" align="center" />

        <el-table-column label="操作" width="100" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleEdit(row as any)">
              编辑
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="fetchData" />
          <EmptyState v-else description="暂无游戏资产数据" />
        </template>
      </el-table>

      <PaginationBar
        :page-index="pagination.pageIndex ?? 1"
        :page-size="pagination.pageSize ?? 20"
        :total="totalCount"
        @change="handlePageChange"
        @refresh="fetchData"
      />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { ref, reactive, onMounted } from 'vue'
import { Search, Refresh, RefreshRight } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import {
  getGameListApi,
  syncSteamCatalogApi,
  type GameListItem,
  type GameQueryRequest
} from '@/api/game'

const loading = ref(false)
const loadError = ref(false)
const syncing = ref(false)
const gameList = ref<GameListItem[]>([])
const totalCount = ref(0)

const queryForm = reactive<GameQueryRequest>({
  keyword: '',
  platform: undefined,
  status: undefined
})

const pagination = reactive({
  pageIndex: 1,
  pageSize: 20
})

async function fetchData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getGameListApi({
      ...queryForm,
      pageIndex: pagination.pageIndex,
      pageSize: pagination.pageSize
    })
    gameList.value = res.items
    totalCount.value = res.totalCount
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  pagination.pageIndex = page.pageIndex
  pagination.pageSize = page.pageSize
  fetchData()
}

function handleSearch() {
  pagination.pageIndex = 1
  fetchData()
}

function handleReset() {
  queryForm.keyword = ''
  queryForm.platform = undefined
  queryForm.status = undefined
  pagination.pageIndex = 1
  fetchData()
}

async function handleSyncSteam() {
  syncing.value = true
  try {
    await syncSteamCatalogApi()
    ElMessage.success('已触发 Steam 目录增量同步 Job，后台执行中')
    fetchData()
  } finally {
    syncing.value = false
  }
}

function handleEdit(row: GameListItem) {
  ElMessage.info(`编辑游戏资料: ${row.title}`)
}

const columns = ref<GridColumnItem[]>([
  { prop: '游戏封面与标题', label: '游戏封面与标题', visible: true },
  { prop: 'steamAppId', label: 'Steam AppID', visible: true },
  { prop: '支持平台', label: '支持平台', visible: true },
  { prop: '定价与折扣', label: '定价与折扣', visible: true },
  { prop: 'followersCount', label: '关注热度', visible: true },
  { prop: 'status', label: '上架状态', visible: true },
  { prop: 'lastSyncAt', label: '最后同步时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped lang="scss">
.game-management-container {
  display: flex;
  flex-direction: column;
  gap: 16px;

  .search-card {
    :deep(.el-card__body) {
      padding-bottom: 2px;
    }
  }

  .table-card {
    .game-title-cell {
      display: flex;
      align-items: center;
      gap: 12px;

      .game-cover-img {
        width: 60px;
        height: 36px;
        border-radius: var(--pems-radius-sm);
        flex-shrink: 0;

        .image-slot {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          background-color: var(--el-fill-color-light);
        }
      }

      .game-info {
        display: flex;
        flex-direction: column;

        .game-name {
          font-weight: 600;
          font-size: 13px;
        }

        .game-dev {
          font-size: 11px;
          color: var(--el-text-color-secondary);
        }
      }
    }

    .platform-tags {
      display: flex;
      gap: 4px;
      justify-content: center;
      flex-wrap: wrap;
    }

    .price-cell {
      display: flex;
      flex-direction: column;
      align-items: center;

      .current-price {
        font-weight: 600;
        color: var(--el-color-danger);
      }

      .discount-badge {
        font-size: 10px;
        background-color: var(--el-color-danger-light-9);
        color: var(--el-color-danger);
        padding: 0 4px;
        border-radius: 3px;
      }

      .original-price {
        font-size: 11px;
        color: var(--el-text-color-placeholder);
        text-decoration: line-through;
      }
    }

    .followers-count {
      font-size: 12px;
      font-weight: 500;
    }

    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }
}
</style>
