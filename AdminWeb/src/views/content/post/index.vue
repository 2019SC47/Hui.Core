<template>
  <div class="post-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">文章与帖子管理</h2>
        <p class="page-desc">维护全平台博客专栏文章及社区论坛帖子的发布、编辑与展示状态</p>
      </div>
      <div class="header-actions">
        <el-button
          v-permission="'content.post.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreate"
        >
          发布新内容
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <!-- 筛选区 -->
    <el-card shadow="never" class="search-card">
      <el-form :inline="true" :model="queryParam" class="filter-form">
        <el-form-item label="关键字">
          <el-input
            v-model="queryParam.keyword"
            placeholder="搜索文章标题 / 摘要"
            clearable
            style="width: 220px"
            @keyup.enter="handleSearch"
          />
        </el-form-item>
        <el-form-item label="分类类型">
          <el-select v-model="queryParam.type" placeholder="全部类型" clearable style="width: 130px">
            <el-option label="博客专栏" value="blog" />
            <el-option label="论坛帖子" value="forum" />
          </el-select>
        </el-form-item>
        <el-form-item label="发布状态">
          <el-select v-model="queryParam.status" placeholder="全部状态" clearable style="width: 130px">
            <el-option label="已发布" value="published" />
            <el-option label="草稿箱" value="draft" />
            <el-option label="已归档关闭" value="closed" />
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
        <GridColumnSetting grid-key="content-post-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table
        v-loading="loading"
        :data="tableData"
        border
        stripe
        class="compact-table"
      >
        <el-table-column v-if="isColVisible('封面')" label="封面" width="80" align="center">
          <template #default="{ row }">
            <el-image
              v-if="row.cover"
              :src="row.cover"
              :preview-src-list="[row.cover]"
              preview-teleported
              fit="cover"
              class="post-cover-thumb"
            />
            <span v-else class="text-xs text-gray-400">无封面</span>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('title')" prop="title" label="标题与摘要" min-width="260">
          <template #default="{ row }">
            <div class="post-title-box">
              <span class="font-medium text-gray-900 title-text">{{ row.title }}</span>
              <LongTextTooltip v-if="row.summary" class="post-summary-text" :text="row.summary" />
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('type')" prop="type" label="类型" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.type === 'blog' ? 'primary' : 'warning'" size="small">
              {{ row.type === 'blog' ? '博客文章' : '论坛帖子' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('标签')" label="标签" min-width="160">
          <template #default="{ row }">
            <el-tag
              v-for="t in row.tags"
              :key="t"
              size="small"
              type="info"
              class="mr-1"
            >
              {{ t }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('authorName')" prop="authorName" label="作者" width="120" />
        <el-table-column v-if="isColVisible('交互数据')" label="交互数据" width="160">
          <template #default="{ row }">
            <div class="stats-text text-xs text-gray-500 font-mono">
              <span>阅读: {{ row.viewCount }}</span> ·
              <span>评论: {{ row.commentCount }}</span> ·
              <span>点赞: {{ row.likeCount }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('status')" prop="status" label="状态" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="getStatusTag(row.status)" size="small">
              {{ formatStatus(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isColVisible('publishedAt')" prop="publishedAt" label="发布时间" width="160" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button
              v-permission="'content.post.save'"
              type="primary"
              link
              size="small"
              @click="handleEdit(row as any)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'content.post.delete'"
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
          <EmptyState v-else description="暂无符合条件的内容数据" />
        </template>
      </el-table>

      <!-- 分页栏 -->
      <PaginationBar
        :page-index="queryParam.pageIndex ?? 1"
        :page-size="queryParam.pageSize ?? 20"
        :total="total"
        @change="handlePageChange"
        @refresh="loadData"
      />
    </el-card>

    <!-- 内容编辑抽屉 -->
    <el-drawer
      v-model="drawerVisible"
      :title="editingId ? '编辑内容主体' : '撰写并发布新内容'"
      size="640px"
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="85px"
        class="post-form"
      >
        <el-form-item label="内容类型" prop="type">
          <el-radio-group v-model="formData.type">
            <el-radio value="blog">博客文章</el-radio>
            <el-radio value="forum">论坛帖子</el-radio>
          </el-radio-group>
        </el-form-item>

        <el-form-item label="文章标题" prop="title">
          <el-input v-model="formData.title" placeholder="请输入标题" clearable />
        </el-form-item>

        <el-form-item label="封面图片" prop="cover">
          <el-input v-model="formData.cover" placeholder="图片 URL 地址" clearable />
        </el-form-item>

        <el-form-item label="标签分类" prop="tags">
          <el-select
            v-model="formData.tags"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="请选择或输入自定义标签"
            style="width: 100%"
          >
            <el-option
              v-for="t in tagOptions"
              :key="t.id"
              :label="t.name"
              :value="t.name"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="内容摘要" prop="summary">
          <el-input
            v-model="formData.summary"
            type="textarea"
            :rows="2"
            placeholder="简要概括内容核心点"
          />
        </el-form-item>

        <el-form-item label="正文内容" prop="content">
          <el-input
            v-model="formData.content"
            type="textarea"
            :rows="10"
            placeholder="支持 Markdown 或文本内容"
          />
        </el-form-item>

        <el-form-item label="发布状态" prop="status">
          <el-radio-group v-model="formData.status">
            <el-radio value="published">正式发布</el-radio>
            <el-radio value="draft">存为草稿</el-radio>
            <el-radio value="closed">归档关闭</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="drawer-footer">
          <el-button @click="drawerVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmit">
            保存提交
          </el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Search, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getPostsApi,
  savePostApi,
  deletePostApi,
  getTagsApi,
  type PostItem,
  type PostQueryRequest,
  type PostSaveInput,
  type TagItem
} from '@/api/content'

const loading = ref<boolean>(false)
const loadError = ref<boolean>(false)
const tableData = ref<PostItem[]>([])
const total = ref<number>(0)
const tagOptions = ref<TagItem[]>([])

const queryParam = reactive<PostQueryRequest>({
  pageIndex: 1,
  pageSize: 20,
  keyword: '',
  type: '',
  status: ''
})

const drawerVisible = ref<boolean>(false)
const submitting = ref<boolean>(false)
const formRef = ref<FormInstance>()
const editingId = ref<string | null>(null)

const formData = reactive<PostSaveInput>({
  id: null,
  title: '',
  summary: '',
  content: '',
  cover: '',
  type: 'blog',
  status: 'published',
  tags: []
})

const formRules: FormRules = {
  title: [{ required: true, message: '请输入标题', trigger: 'blur' }],
  content: [{ required: true, message: '请输入正文内容', trigger: 'blur' }]
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const res = await getPostsApi(queryParam)
    tableData.value = res.items
    total.value = res.totalCount
  } catch {
    loadError.value = true
    tableData.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handlePageChange(page: { pageIndex: number; pageSize: number }) {
  queryParam.pageIndex = page.pageIndex
  queryParam.pageSize = page.pageSize
  loadData()
}

async function loadTags() {
  try {
    tagOptions.value = await getTagsApi()
  } catch {
    // 忽略预加载错误
  }
}

function handleSearch() {
  queryParam.pageIndex = 1
  loadData()
}

function handleReset() {
  queryParam.keyword = ''
  queryParam.type = ''
  queryParam.status = ''
  handleSearch()
}

function handleCreate() {
  editingId.value = null
  formData.id = null
  formData.title = ''
  formData.summary = ''
  formData.content = ''
  formData.cover = ''
  formData.type = 'blog'
  formData.status = 'published'
  formData.tags = []
  drawerVisible.value = true
}

function handleEdit(row: PostItem) {
  editingId.value = row.id
  formData.id = row.id
  formData.title = row.title
  formData.summary = row.summary || ''
  formData.content = row.content || ''
  formData.cover = row.cover || ''
  formData.type = row.type
  formData.status = row.status
  formData.tags = [...row.tags]
  drawerVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async valid => {
    if (!valid) return
    submitting.value = true
    try {
      await savePostApi(formData)
      ElMessage.success('内容保存成功')
      drawerVisible.value = false
      await loadData()
    } finally {
      submitting.value = false
    }
  })
}

function handleDelete(row: PostItem) {
  ElMessageBox.confirm(`确定要删除内容 "${row.title}" 吗？`, '删除警告', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deletePostApi(row.id)
    ElMessage.success(`文章 "${row.title}" 已删除`)
    await loadData()
  })
}

function getStatusTag(status: string): 'success' | 'info' | 'danger' {
  switch (status) {
    case 'published':
      return 'success'
    case 'draft':
      return 'info'
    case 'closed':
      return 'danger'
    default:
      return 'info'
  }
}

function formatStatus(status: string): string {
  switch (status) {
    case 'published':
      return '已发布'
    case 'draft':
      return '草稿'
    case 'closed':
      return '已关闭'
    default:
      return status
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: '封面', label: '封面', visible: true },
  { prop: 'title', label: '标题与摘要', visible: true },
  { prop: 'type', label: '类型', visible: true },
  { prop: '标签', label: '标签', visible: true },
  { prop: 'authorName', label: '作者', visible: true },
  { prop: '交互数据', label: '交互数据', visible: true },
  { prop: 'status', label: '状态', visible: true },
  { prop: 'publishedAt', label: '发布时间', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  loadData()
  loadTags()
})
</script>

<style scoped lang="scss">
.post-container {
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
    .post-cover-thumb {
      width: 48px;
      height: 36px;
      border-radius: var(--pems-radius-sm);
      display: block;
      margin: 0 auto;
    }
    .post-title-box {
      .title-text {
        font-size: 14px;
        line-height: 1.4;
      }
      .post-summary-text {
        font-size: 12px;
        color: var(--el-text-color-secondary);
        margin: 2px 0 0;
        line-height: 1.3;
        display: -webkit-box;
        -webkit-line-clamp: 1;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }
    }
    .pagination-container {
      margin-top: 16px;
      display: flex;
      justify-content: flex-end;
    }
  }

  .mr-1 {
    margin-right: 4px;
  }
}
</style>
