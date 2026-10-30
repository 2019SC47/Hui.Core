<template>
  <el-drawer
    v-model="visible"
    :title="work ? `《${work.title}》的书评治理` : '小说书评治理'"
    size="840px"
    @open="handleOpen"
  >
    <div class="comment-drawer-content">
      <el-card shadow="never" class="search-card">
        <el-form :inline="true" :model="query">
          <el-form-item label="状态">
            <el-select v-model="query.status" clearable placeholder="全部" style="width: 130px" @change="search">
              <el-option :value="1" label="正常" />
              <el-option :value="2" label="已隐藏" />
            </el-select>
          </el-form-item>
          <el-form-item label="关键词">
            <el-input v-model="query.keyword" clearable placeholder="评论内容" style="width: 180px" @keyup.enter="search" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :icon="Search" @click="search">查询</el-button>
            <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <el-card shadow="never" class="table-card">
        <el-table v-loading="loading" :data="comments" border>
          <el-table-column label="章节" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">
              <span v-if="row.chapterTitle">《{{ row.chapterTitle }}》</span>
              <span v-else class="text-secondary">作品级</span>
            </template>
          </el-table-column>
          <el-table-column label="评论人" width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ personName(row.userName, row.userAccount) }}</template>
          </el-table-column>
          <el-table-column label="评论内容" min-width="220">
            <template #default="{ row }">
              <LongTextTooltip :text="row.content" />
            </template>
          </el-table-column>
          <el-table-column prop="likeCount" label="获赞" width="70" align="center" />
          <el-table-column label="状态" width="90" align="center">
            <template #default="{ row }">
              <el-tag size="small" :type="row.status === 1 ? 'success' : 'info'">
                {{ literatureCommentStatusLabel(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="createdAt" label="时间" width="150" align="center">
            <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
          </el-table-column>
          <el-table-column label="操作" width="120" fixed="right" align="center">
            <template #default="{ row }">
              <el-button
                v-if="literatureCommentGovernanceAction(row.status)"
                v-permission="'literature.audit'"
                link
                :type="row.status === 1 ? 'danger' : 'primary'"
                size="small"
                :loading="row._updating"
                @click="handleToggleStatus(row as CommentRow)"
              >
                {{ literatureCommentGovernanceAction(row.status)?.label }}
              </el-button>
              <span v-else>—</span>
            </template>
          </el-table-column>
          <template #empty>
            <ErrorState v-if="loadError" @retry="loadData" />
            <EmptyState v-else description="暂无书评记录" />
          </template>
        </el-table>
        <div class="pagination-wrapper">
          <PaginationBar
            :page-index="query.pageIndex ?? 1"
            :page-size="query.pageSize ?? 20"
            :total="total"
            @change="handlePageChange"
            @refresh="loadData"
          />
        </div>
      </el-card>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import {
  changeLiteratureCommentStatusApi,
  getLiteratureCommentsApi,
  type LiteratureAdminComment,
  type LiteratureAdminCommentQuery,
  type LiteratureWork
} from '@/api/literature'
import { literatureCommentGovernanceAction, literatureCommentStatusLabel } from '../governance'

const props = defineProps<{
  modelValue: boolean
  work: LiteratureWork | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: val => emit('update:modelValue', val)
})

interface CommentRow extends LiteratureAdminComment {
  _updating?: boolean
}

const comments = ref<CommentRow[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const query = reactive<LiteratureAdminCommentQuery>({
  pageIndex: 1,
  pageSize: 20
})

function personName(name?: string | null, account?: string | null) {
  return name?.trim() || account?.trim() || '—'
}

function formatDateTime(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function handleOpen() {
  query.workId = props.work?.id
  query.pageIndex = 1
  query.keyword = undefined
  query.status = undefined
  loadData()
}

async function loadData() {
  if (!props.work?.id) return
  loading.value = true
  loadError.value = false
  try {
    const result = await getLiteratureCommentsApi({
      ...query,
      workId: props.work.id,
      keyword: query.keyword?.trim() || undefined
    })
    comments.value = result.items || []
    total.value = result.totalCount || 0
  } catch {
    loadError.value = true
    comments.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function search() {
  query.pageIndex = 1
  loadData()
}

function resetQuery() {
  query.status = undefined
  query.keyword = undefined
  search()
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function handleToggleStatus(row: CommentRow) {
  const action = literatureCommentGovernanceAction(row.status)
  if (!action) return
  try {
    await ElMessageBox.confirm(`确定要执行「${action.label}」吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
    row._updating = true
    await changeLiteratureCommentStatusApi(row.id, { status: action.toStatus })
    row.status = action.toStatus
    ElMessage.success('评论状态已更新')
  } catch {
    // 取消或失败
  } finally {
    row._updating = false
  }
}
</script>

<style scoped>
.comment-drawer-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.text-secondary {
  color: var(--text-secondary);
}
.pagination-wrapper {
  margin-top: 16px;
}
</style>
