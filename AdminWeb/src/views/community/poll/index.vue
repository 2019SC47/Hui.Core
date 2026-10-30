<template>
  <div class="poll-admin">
    <header class="page-header">
      <div>
        <h2>投票治理</h2>
        <p>查看全站投票、关闭进行中的投票、对计数漂移执行重新计数</p>
      </div>
    </header>

    <div class="toolbar">
      <el-select v-model="query.status" placeholder="全部状态" clearable style="width: 150px" @change="search">
        <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
      </el-select>
      <el-input
        v-model="query.keyword"
        placeholder="按标题搜索"
        clearable
        style="width: 280px"
        @keyup.enter="search"
        @clear="search"
      />
      <el-button @click="search">查询</el-button>
      <el-button @click="loadData">刷新</el-button>
    </div>

    <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
      <GridColumnSetting grid-key="community-poll-index" :columns="columns" @change="columns = $event" />
    </div>

    <el-table v-loading="loading" :data="items" border stripe class="compact-table">
      <el-table-column v-if="isColVisible('title')" prop="title" label="标题" min-width="220" show-overflow-tooltip />
      <el-table-column v-if="isColVisible('status')" label="状态" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="pollStatusTag(row.status)" size="small">{{ pollStatusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="isColVisible('choiceMode')" label="方式" width="90" align="center">
        <template #default="{ row }">{{ pollChoiceModeText(row.choiceMode) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('totalBallots')" label="投票数" width="100" align="right">
        <template #default="{ row }">{{ row.totalBallots }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('totalChoices')" label="选项票数" width="110" align="right">
        <template #default="{ row }">{{ row.totalChoices }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('revision')" label="版本" width="90" align="center">
        <template #default="{ row }">{{ row.revision }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('endsAt')" label="截止时间" width="170">
        <template #default="{ row }">{{ formatTime(row.endsAt) }}</template>
      </el-table-column>
      <el-table-column v-if="isColVisible('createdAt')" label="创建时间" width="170">
        <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="200" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDetail(row as PollAdminListItem)">详情</el-button>
          <el-button
            v-if="canClosePoll(row.status)"
            link
            type="warning"
            @click="openGovernance(row as PollAdminListItem, 'close')"
          >
            关闭
          </el-button>
          <el-button
            v-if="canRecountPoll(row.status)"
            link
            type="success"
            @click="openGovernance(row as PollAdminListItem, 'recount')"
          >
            重新计数
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <ErrorState v-if="loadError" @retry="loadData" />
        <EmptyState v-else description="暂无投票" />
      </template>
    </el-table>

    <PaginationBar
      :page-index="query.pageIndex"
      :page-size="query.pageSize"
      :total="total"
      @change="handlePageChange"
      @refresh="loadData"
    />

    <el-drawer v-model="detailVisible" title="投票详情" size="62%" destroy-on-close>
      <div v-loading="detailLoading" class="detail-body">
        <template v-if="detail">
          <el-descriptions :column="3" border size="small">
            <el-descriptions-item label="标题" :span="2">{{ detail.poll.title }}</el-descriptions-item>
            <el-descriptions-item label="状态">
              <el-tag :type="pollStatusTag(detail.poll.status)" size="small">
                {{ pollStatusText(detail.poll.status) }}
              </el-tag>
            </el-descriptions-item>
            <el-descriptions-item label="投票数">{{ detail.totalBallots }}</el-descriptions-item>
            <el-descriptions-item label="选项票数">{{ detail.totalChoices }}</el-descriptions-item>
            <el-descriptions-item label="版本">{{ detail.poll.revision }}</el-descriptions-item>
            <el-descriptions-item label="方式">{{ pollChoiceModeText(detail.poll.choiceMode) }}</el-descriptions-item>
            <el-descriptions-item label="可选数量">
              {{ detail.poll.minChoices }} - {{ detail.poll.maxChoices }}
            </el-descriptions-item>
            <el-descriptions-item label="结果策略">{{ pollResultPolicyText(detail.poll.resultPolicy) }}</el-descriptions-item>
            <el-descriptions-item label="开始时间">{{ formatTime(detail.poll.startsAt) }}</el-descriptions-item>
            <el-descriptions-item label="截止时间">{{ formatTime(detail.poll.endsAt) }}</el-descriptions-item>
            <el-descriptions-item label="关闭时间">{{ formatTime(detail.poll.closedAt) }}</el-descriptions-item>
            <el-descriptions-item label="创建人">{{ detail.poll.creatorUserId }}</el-descriptions-item>
            <el-descriptions-item label="说明" :span="3">{{ detail.poll.description || '—' }}</el-descriptions-item>
          </el-descriptions>

          <h4 class="detail-section">选项（{{ detail.poll.options.length }}）</h4>
          <el-table :data="detail.poll.options" border size="small">
            <el-table-column prop="optionNo" label="序号" width="80" align="center" />
            <el-table-column prop="text" label="文本" min-width="200" show-overflow-tooltip />
            <el-table-column label="启用" width="80" align="center">
              <template #default="{ row }">
                <el-tag :type="row.enabled ? 'success' : 'info'" size="small">{{ row.enabled ? '是' : '否' }}</el-tag>
              </template>
            </el-table-column>
            <template #empty><EmptyState description="没有选项" /></template>
          </el-table>

          <h4 class="detail-section">绑定位置（{{ detail.bindings.length }}）</h4>
          <el-table :data="detail.bindings" border size="small">
            <el-table-column label="类型" width="120">
              <template #default="{ row }">{{ pollBindingTargetText(row.targetType) }}</template>
            </el-table-column>
            <el-table-column prop="targetId" label="目标 ID" min-width="260" show-overflow-tooltip />
            <el-table-column prop="bindRole" label="角色" width="100" />
            <template #empty><EmptyState description="尚未绑定到任何内容" /></template>
          </el-table>

          <h4 class="detail-section">治理记录（{{ detail.recentAudits.length }}）</h4>
          <el-table :data="detail.recentAudits" border size="small">
            <el-table-column label="动作" width="130">
              <template #default="{ row }">{{ pollAuditActionText(row.action) }}</template>
            </el-table-column>
            <el-table-column prop="reason" label="原因" min-width="200" show-overflow-tooltip />
            <el-table-column label="状态变化" width="150">
              <template #default="{ row }">
                {{ row.beforeStatus || '—' }} → {{ row.afterStatus || '—' }}
              </template>
            </el-table-column>
            <el-table-column label="时间" width="170">
              <template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
            </el-table-column>
            <template #empty><EmptyState description="暂无治理记录" /></template>
          </el-table>
        </template>
      </div>
    </el-drawer>

    <el-dialog v-model="governanceVisible" :title="governanceTitle" width="520px" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="投票">{{ target?.title }}</el-form-item>
        <el-form-item v-if="governanceAction === 'close'" label="当前版本">
          {{ target?.revision }}
        </el-form-item>
        <el-form-item label="原因" required>
          <el-input
            v-model="governanceReason"
            type="textarea"
            :rows="3"
            maxlength="500"
            show-word-limit
            placeholder="填写处置依据，会写入治理审计"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="governanceVisible = false">取消</el-button>
        <el-button type="primary" :loading="governanceSaving" @click="submitGovernance">确认{{ governanceTitle }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  closePollAdminApi,
  getPollAdminDetailApi,
  getPollAdminPageApi,
  recountPollAdminApi,
  type PollAdminDetail,
  type PollAdminListItem
} from '@/api/poll-admin'
import {
  canClosePoll,
  canRecountPoll,
  isValidGovernanceReason,
  pollAuditActionText,
  pollBindingTargetText,
  pollChoiceModeText,
  pollResultPolicyText,
  pollStatusTag,
  pollStatusText
} from './governance'

const statusOptions = [
  { value: 'draft', label: '草稿' },
  { value: 'published', label: '进行中' },
  { value: 'closed', label: '已截止' },
  { value: 'cancelled', label: '已取消' }
]

const query = reactive<{ pageIndex: number; pageSize: number; status: string; keyword: string }>({
  pageIndex: 1,
  pageSize: 20,
  status: '',
  keyword: ''
})
const items = ref<PollAdminListItem[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)

const columns = ref<GridColumnItem[]>([
  { prop: 'title', label: '标题', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'choiceMode', label: '方式', visible: true },
  { prop: 'totalBallots', label: '投票数', visible: true },
  { prop: 'totalChoices', label: '选项票数', visible: true },
  { prop: 'revision', label: '版本', visible: false },
  { prop: 'endsAt', label: '截止时间', visible: true },
  { prop: 'createdAt', label: '创建时间', visible: true }
])

const detailVisible = ref(false)
const detailLoading = ref(false)
const detail = ref<PollAdminDetail | null>(null)

const governanceVisible = ref(false)
const governanceSaving = ref(false)
const governanceAction = ref<'close' | 'recount'>('close')
const governanceReason = ref('')
const target = ref<PollAdminListItem | null>(null)
const governanceTitle = computed(() => (governanceAction.value === 'close' ? '关闭投票' : '重新计数'))

function isColVisible(prop: string): boolean {
  const item = columns.value.find(column => column.prop === prop)
  return item ? item.visible : true
}

function formatTime(value?: string | null): string {
  return value ? value.replace('T', ' ').slice(0, 19) : '—'
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

function search() {
  query.pageIndex = 1
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getPollAdminPageApi({
      pageIndex: query.pageIndex,
      pageSize: query.pageSize,
      status: query.status || undefined,
      keyword: query.keyword
    })
    items.value = result.items
    total.value = result.totalCount
  } catch {
    loadError.value = true
    items.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

async function openDetail(row: PollAdminListItem) {
  detailVisible.value = true
  detailLoading.value = true
  detail.value = null
  try {
    detail.value = await getPollAdminDetailApi(row.id)
  } catch {
    ElMessage.error('加载投票详情失败')
  } finally {
    detailLoading.value = false
  }
}

function openGovernance(row: PollAdminListItem, action: 'close' | 'recount') {
  target.value = row
  governanceAction.value = action
  governanceReason.value = ''
  governanceVisible.value = true
}

async function submitGovernance() {
  if (!target.value) return
  if (!isValidGovernanceReason(governanceReason.value)) {
    ElMessage.warning('请填写处置原因（不超过 500 字）')
    return
  }
  governanceSaving.value = true
  try {
    if (governanceAction.value === 'close') {
      await closePollAdminApi(target.value.id, {
        expectedRevision: target.value.revision,
        reason: governanceReason.value.trim()
      })
      ElMessage.success('投票已关闭')
    } else {
      await recountPollAdminApi(target.value.id, { reason: governanceReason.value.trim() })
      ElMessage.success('已重新计数')
    }
    governanceVisible.value = false
    await loadData()
  } finally {
    governanceSaving.value = false
  }
}

onMounted(loadData)
</script>

<style scoped lang="scss">
.poll-admin { min-width: 0; }
.toolbar { display: flex; gap: 8px; margin: 4px 0 16px; }
.detail-body { min-height: 200px; }
.detail-section { margin: 24px 0 10px; font-size: 14px; font-weight: 600; }
</style>
