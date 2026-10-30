<template>
  <div class="literature-manage">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">小说治理</h2>
        <p class="page-desc">下架或恢复已发布作品和章节。本页只看目录和状态，不展示正文。下架和恢复单独授权；没有该动作时，按钮不出现。</p>
      </div>
      <div class="header-actions">
        <GridColumnSetting grid-key="content-literature" :columns="columns" @change="columns = $event" />
        <el-button :icon="Refresh" circle @click="loadData" />
      </div>
    </div>

    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="query">
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable placeholder="全部" style="width: 140px" @change="search">
            <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" clearable placeholder="标题或简介" style="width: 200px" @keyup.enter="search" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="search">查询</el-button>
          <el-button :icon="Refresh" @click="resetQuery">重置</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <el-card shadow="never" class="table-card">
      <el-table v-loading="loading" :data="items" border>
        <el-table-column v-if="isColVisible('title')" label="作品" min-width="220">
          <template #default="{ row }">
            <LongTextTooltip :text="row.title" />
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('authorName')" label="作者" width="140" show-overflow-tooltip>
          <template #default="{ row }">{{ personName(row.authorName, row.authorAccount) }}</template>
        </el-table-column>
        <el-table-column v-if="isColVisible('categoryName')" prop="categoryName" label="分类" width="120" show-overflow-tooltip />
        <el-table-column v-if="isColVisible('chapterCount')" prop="chapterCount" label="已发布章节" width="110" align="center" />
        <el-table-column v-if="isColVisible('status')" label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="statusTag(row.status)">{{ literatureStatusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openChapters(row as LiteratureWork)">章节</el-button>
            <el-button link type="primary" size="small" @click="openComments(row as LiteratureWork)">书评</el-button>
            <el-button
              v-if="literatureGovernanceAction(row.status)"
              v-permission="'literature.audit'"
              link
              type="primary"
              size="small"
              @click="openStatus('work', row as LiteratureWork)"
            >
              {{ literatureGovernanceAction(row.status)?.label }}
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无小说作品" />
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

    <el-drawer v-model="chapterVisible" :title="selectedWork ? `${selectedWork.title} 的章节` : '章节'" size="720px">
      <el-table v-loading="chapterLoading" :data="chapters" border>
        <el-table-column prop="volumeTitle" label="分卷" width="140" show-overflow-tooltip />
        <el-table-column label="章节" min-width="200">
          <template #default="{ row }">
            <LongTextTooltip :text="row.title" />
          </template>
        </el-table-column>
        <el-table-column prop="wordCount" label="字数" width="90" align="right" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="statusTag(row.status)">{{ literatureStatusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="110" align="center">
          <template #default="{ row }">
            <el-button
              v-if="literatureGovernanceAction(row.status)"
              v-permission="'literature.audit'"
              link
              type="primary"
              size="small"
              @click="openStatus('chapter', row as LiteratureChapter)"
            >
              {{ literatureGovernanceAction(row.status)?.label }}
            </el-button>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="chapterError" @retry="loadChapters" />
          <EmptyState v-else description="这部作品还没有章节" />
        </template>
      </el-table>
    </el-drawer>

    <!-- 书评治理抽屉 -->
    <LiteratureCommentDrawer
      v-model="commentVisible"
      :work="selectedCommentWork"
    />

    <el-dialog v-model="statusVisible" :title="pending?.label || '调整状态'" width="480px">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="72px">
        <el-form-item label="对象">
          <span>{{ pending?.name }}</span>
        </el-form-item>
        <el-form-item label="原因" prop="reason">
          <el-input v-model="form.reason" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="至少 2 个字，写入治理记录" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="statusVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="submitStatus">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import {
  changeLiteratureChapterStatusApi,
  changeLiteratureWorkStatusApi,
  getLiteratureChaptersApi,
  getLiteratureWorksApi,
  type LiteratureChapter,
  type LiteratureWork,
  type LiteratureWorkQuery
} from '@/api/literature'
import { literatureGovernanceAction, literatureStatusLabel } from './governance'
import LiteratureCommentDrawer from './components/LiteratureCommentDrawer.vue'

const statusOptions = [
  { value: 0, label: '草稿' },
  { value: 1, label: '已发布' },
  { value: 2, label: '已下架' }
]

const query = reactive<LiteratureWorkQuery>({ pageIndex: 1, pageSize: 20 })
const items = ref<LiteratureWork[]>([])
const total = ref(0)
const loading = ref(false)
const loadError = ref(false)
const columns = ref<GridColumnItem[]>([
  { prop: 'title', label: '作品', visible: true },
  { prop: 'authorName', label: '作者', visible: true },
  { prop: 'categoryName', label: '分类', visible: true },
  { prop: 'chapterCount', label: '已发布章节', visible: true },
  { prop: 'status', label: '状态', visible: true }
])

const chapterVisible = ref(false)
const chapterLoading = ref(false)
const chapterError = ref(false)
const chapters = ref<LiteratureChapter[]>([])
const selectedWork = ref<LiteratureWork | null>(null)

// 书评抽屉
const commentVisible = ref(false)
const selectedCommentWork = ref<LiteratureWork | null>(null)

const statusVisible = ref(false)
const submitting = ref(false)
const formRef = ref<FormInstance>()
const form = reactive({ reason: '' })
const pending = ref<{ kind: 'work' | 'chapter'; id: string; name: string; toStatus: number; label: string } | null>(null)
const rules: FormRules = {
  reason: [
    { required: true, message: '请填写原因', trigger: 'blur' },
    { min: 2, message: '原因至少 2 个字', trigger: 'blur' }
  ]
}

function isColVisible(prop: string) {
  return columns.value.find(item => item.prop === prop)?.visible !== false
}

function personName(name?: string | null, account?: string | null) {
  return name?.trim() || account?.trim() || '—'
}

function statusTag(status: number): 'primary' | 'success' | 'warning' | 'info' {
  if (status === 1) return 'success'
  if (status === 2) return 'info'
  return 'warning'
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  query.pageIndex = page.pageIndex
  query.pageSize = page.pageSize
  loadData()
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const result = await getLiteratureWorksApi({
      ...query,
      keyword: query.keyword?.trim() || undefined,
      status: query.status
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

function search() {
  query.pageIndex = 1
  loadData()
}

function resetQuery() {
  query.keyword = undefined
  query.status = undefined
  search()
}

async function loadChapters() {
  if (!selectedWork.value) return
  chapterLoading.value = true
  chapterError.value = false
  try {
    chapters.value = await getLiteratureChaptersApi(selectedWork.value.id)
  } catch {
    chapterError.value = true
    chapters.value = []
  } finally {
    chapterLoading.value = false
  }
}

function openChapters(work: LiteratureWork) {
  selectedWork.value = work
  chapterVisible.value = true
  loadChapters()
}

function openComments(work: LiteratureWork) {
  selectedCommentWork.value = work
  commentVisible.value = true
}

function openStatus(kind: 'work' | 'chapter', row: LiteratureWork | LiteratureChapter) {
  const action = literatureGovernanceAction(row.status)
  if (!action) return
  pending.value = {
    kind,
    id: row.id,
    name: row.title,
    toStatus: action.toStatus,
    label: action.label
  }
  form.reason = ''
  statusVisible.value = true
}

async function submitStatus() {
  if (!pending.value) return
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  submitting.value = true
  try {
    const payload = { status: pending.value.toStatus, reason: form.reason.trim() }
    if (pending.value.kind === 'work') await changeLiteratureWorkStatusApi(pending.value.id, payload)
    else await changeLiteratureChapterStatusApi(pending.value.id, payload)
    ElMessage.success('已更新')
    statusVisible.value = false
    await loadData()
    if (selectedWork.value) {
      selectedWork.value = items.value.find(item => item.id === selectedWork.value?.id) || selectedWork.value
      if (chapterVisible.value) await loadChapters()
    }
  } finally {
    submitting.value = false
  }
}

loadData()
</script>

<style scoped>
.pagination-wrapper {
  margin-top: 16px;
}
</style>
