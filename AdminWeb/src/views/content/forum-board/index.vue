<template>
  <div class="forum-board-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">论坛版块架构与版主治理</h2>
        <p class="page-desc">社区分区、版主授权与准入策略</p>
      </div>
      <div class="header-actions">
        <el-button :icon="Download" :disabled="!boardList.length" @click="handleExport">
          导出版块
        </el-button>
        <GridColumnSetting
          grid-key="forum-board"
          :columns="columns"
          @change="columns = $event"
        />
        <el-button type="primary" :icon="Plus" @click="handleCreate">
          新建版块
        </el-button>
        <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      </div>
    </div>

    <el-card shadow="never" class="table-card">

      <el-table
        v-loading="loading"
        :data="boardList"
        row-key="id"
        border
        stripe
        style="width: 100%;"
      >
        <el-table-column
          v-if="isColVisible('code')"
          prop="code"
          label="版块编码"
          width="130"
          align="center"
        >
          <template #default="{ row }">
            <code class="font-mono">{{ (row as any).code }}</code>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('name')"
          prop="name"
          label="版块名称"
          min-width="180"
        >
          <template #default="{ row }">
            <div class="board-name-cell">
              <el-icon v-if="(row as any).icon" class="board-icon"><component :is="(row as any).icon" /></el-icon>
              <span class="name-text">{{ (row as any).name }}</span>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('description')"
          prop="description"
          label="版块简介与导向"
          min-width="240"
         
       >
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).description" />
        </template>
      </el-table-column>

        <el-table-column
          v-if="isColVisible('managers')"
          label="特约版主团队"
          min-width="190"
        >
          <template #default="{ row }">
            <div class="managers-wrap">
              <el-tag
                v-for="mgr in getManagersForBoard((row as any).id)"
                :key="mgr.userId"
                size="small"
                closable
                type="warning"
                effect="plain"
                class="manager-tag"
                @close="handleRemoveManager(row as any, mgr)"
              >
                ★ {{ mgr.nickname || mgr.account }}
              </el-tag>
              <span v-if="!getManagersForBoard((row as any).id).length" class="empty-tip">
                暂无版主
              </span>
            </div>
          </template>
        </el-table-column>

        <el-table-column
          v-if="isColVisible('sort')"
          prop="sort"
          label="排序"
          width="80"
          align="center"
        />

        <el-table-column
          v-if="isColVisible('enabled')"
          prop="enabled"
          label="状态"
          width="90"
          align="center"
        >
          <template #default="{ row }">
            <el-tag size="small" :type="(row as any).enabled ? 'success' : 'danger'" effect="plain">
              {{ (row as any).enabled ? '已启用' : '已禁用' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="180" align="center" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleEdit(row as any)">
              编辑
            </el-button>
            <el-button link type="warning" size="small" @click="handleOpenAssignManager(row as any)">
              指派版主
            </el-button>
            <el-button link type="danger" size="small" :loading="deletingId === row.id" @click="handleDelete(row as any)">
              删除
            </el-button>
          </template>
        </el-table-column>
        <template #empty>
          <ErrorState v-if="loadError" @retry="loadData" />
          <EmptyState v-else description="暂无论坛版块数据" />
        </template>
      </el-table>
    </el-card>

    <!-- 版块编辑/新建弹窗 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="500px"
      append-to-body
      destroy-on-close
    >
      <el-form
        ref="formRef"
        :model="formData"
        :rules="formRules"
        label-width="90px"
        label-position="right"
      >
        <el-form-item label="版块编码" prop="code">
          <el-input v-model="formData.code" placeholder="大写英文字符，如: TECH" />
        </el-form-item>
        <el-form-item label="版块名称" prop="name">
          <el-input v-model="formData.name" placeholder="如: 技术研讨工坊" />
        </el-form-item>
        <el-form-item label="标识图标" prop="icon">
          <el-input v-model="formData.icon" placeholder="Element图标名称，如: Monitor, CoffeeCup" />
        </el-form-item>
        <el-form-item label="排序权重" prop="sort">
          <el-input-number v-model="formData.sort" :min="0" :max="999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="启用状态" prop="enabled">
          <el-switch v-model="formData.enabled" active-text="启用" inactive-text="禁用" />
        </el-form-item>
        <el-form-item label="版块简介" prop="description">
          <el-input v-model="formData.description" type="textarea" :rows="3" placeholder="引导发帖范围与讨论规则说明" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="handleSubmit">保存版块</el-button>
      </template>
    </el-dialog>

    <!-- 版主指派弹窗 -->
    <el-dialog
      v-model="assignVisible"
      :title="`指派版主 - 【${currentBoard?.name}】`"
      width="460px"
      append-to-body
    >
      <el-form label-position="top" @submit.prevent>
        <el-form-item label="版主" required>
          <el-select
            v-model="assignUserId"
            filterable
            remote
            reserve-keyword
            clearable
            :remote-method="searchUsers"
            :loading="userSearching"
            placeholder="输入账号或姓名搜索"
            no-data-text="没有匹配的启用用户"
            style="width: 100%"
          >
            <el-option
              v-for="item in userOptions"
              :key="item.id"
              :label="userOptionLabel(item)"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="assignVisible = false">取消</el-button>
        <el-button type="primary" :loading="assigning" @click="submitAssignManager">确认委派</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh, Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import {
  getForumBoardsApi,
  saveForumBoardApi,
  deleteForumBoardApi,
  getForumBoardManagersApi,
  saveForumBoardManagerApi,
  deleteForumBoardManagerApi,
  type ForumBoardItem,
  type ForumBoardManagerItem,
  type SaveForumBoardInput
} from '@/api/forum'
import { getUsersApi, type UserListItem } from '@/api/system'
import type { GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import { exportToCsv } from '@/utils/export'

const loading = ref(false)
const loadError = ref(false)
const submitting = ref(false)
const deletingId = ref<string | null>(null)
const boardList = ref<ForumBoardItem[]>([])
const allManagers = ref<ForumBoardManagerItem[]>([])

const columns = ref<GridColumnItem[]>([
  { prop: 'code', label: '版块编码', visible: true },
  { prop: 'name', label: '版块名称', visible: true },
  { prop: 'description', label: '版块简介', visible: true },
  { prop: 'managers', label: '特约版主', visible: true },
  { prop: 'sort', label: '排序', visible: true },
  { prop: 'enabled', label: '状态', visible: true }
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

function getManagersForBoard(boardId: string): ForumBoardManagerItem[] {
  return allManagers.value.filter(m => m.boardId === boardId)
}

function handleExport() {
  exportToCsv(boardList.value, [
    { label: '版块编码', prop: 'code' },
    { label: '版块名称', prop: 'name' },
    { label: '版块简介', prop: 'description' },
    { label: '排序权重', prop: 'sort' },
    { label: '状态', prop: 'enabled', formatter: row => row.enabled ? '已启用' : '已停用' }
  ], '论坛版块架构清单')
  ElMessage.success('版块数据已成功导出！')
}

// 弹窗表单
const dialogVisible = ref(false)
const dialogTitle = ref('新建版块')
const formRef = ref<FormInstance>()
const formData = reactive<SaveForumBoardInput>({
  id: null,
  code: '',
  name: '',
  description: '',
  icon: 'ChatDotRound',
  sort: 1,
  enabled: true
})

const formRules: FormRules = {
  code: [{ required: true, message: '请输入版块编码', trigger: 'blur' }],
  name: [{ required: true, message: '请输入版块名称', trigger: 'blur' }]
}

// 版主指派
const assignVisible = ref(false)
const assigning = ref(false)
const currentBoard = ref<ForumBoardItem | null>(null)
const assignUserId = ref('')
const userOptions = ref<UserListItem[]>([])
const userSearching = ref(false)
let userSearchSeq = 0

function userOptionLabel(user: UserListItem): string {
  const name = user.name?.trim() || user.nickname?.trim() || user.loginName || user.account
  const account = user.loginName?.trim() || user.account
  return account && account !== name ? `${name}（${account}）` : name
}

async function searchUsers(keyword: string) {
  const seq = ++userSearchSeq
  userSearching.value = true
  try {
    const result = await getUsersApi({
      pageIndex: 1,
      pageSize: 20,
      keyword: keyword.trim() || undefined
    })
    if (seq !== userSearchSeq) return
    // 停用账号不能新任版主。已停用的现任版主仍留在列表标签上，撤销不经过这个下拉。
    userOptions.value = result.items.filter(item => item.state === 1)
  } catch {
    if (seq !== userSearchSeq) return
    userOptions.value = []
  } finally {
    if (seq === userSearchSeq) userSearching.value = false
  }
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    const [boards, managers] = await Promise.all([
      getForumBoardsApi(),
      getForumBoardManagersApi()
    ])
    boardList.value = boards
    allManagers.value = managers
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleCreate() {
  formData.id = null
  formData.code = ''
  formData.name = ''
  formData.description = ''
  formData.icon = 'ChatDotRound'
  formData.sort = boardList.value.length + 1
  formData.enabled = true
  dialogTitle.value = '新建论坛版块'
  dialogVisible.value = true
}

function handleEdit(row: ForumBoardItem) {
  formData.id = row.id
  formData.code = row.code
  formData.name = row.name
  formData.description = row.description || ''
  formData.icon = row.icon || 'ChatDotRound'
  formData.sort = row.sort
  formData.enabled = row.enabled
  dialogTitle.value = '编辑论坛版块'
  dialogVisible.value = true
}

async function handleDelete(row: ForumBoardItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确认删除版块「${row.name}」(${row.code}) 吗？删除后属于该版块的主题将失去分类！`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    deletingId.value = row.id
    await deleteForumBoardApi(row.id)
    ElMessage.success('版块已成功删除')
    loadData()
  } catch (err) {
    if (err !== 'cancel') {
      console.error(err)
    }
  } finally {
    deletingId.value = null
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate()
  submitting.value = true
  try {
    await saveForumBoardApi(formData)
    ElMessage.success('版块保存成功')
    dialogVisible.value = false
    loadData()
  } finally {
    submitting.value = false
  }
}

function handleOpenAssignManager(row: ForumBoardItem) {
  currentBoard.value = row
  assignUserId.value = ''
  userOptions.value = []
  assignVisible.value = true
  void searchUsers('')
}

async function submitAssignManager() {
  if (!currentBoard.value || !assignUserId.value) {
    ElMessage.warning('请选择版主')
    return
  }
  assigning.value = true
  try {
    await saveForumBoardManagerApi({
      boardId: currentBoard.value.id,
      userId: assignUserId.value
    })
    ElMessage.success('版主委派成功')
    assignVisible.value = false
    loadData()
  } finally {
    assigning.value = false
  }
}

async function handleRemoveManager(board: ForumBoardItem, manager: ForumBoardManagerItem) {
  try {
    await ElMessageBox.confirm(
      `确定撤销用户【${manager.nickname || manager.account}】在版块【${board.name}】的版主职务吗？`,
      '撤销确认',
      { type: 'warning' }
    )
    await deleteForumBoardManagerApi(board.id, manager.userId)
    ElMessage.success('已撤销版主权限')
    loadData()
  } catch {
    // cancel
  }
}

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.forum-board-container {
  display: flex;
  flex-direction: column;
  gap: 14px;

  .table-card {
    .board-name-cell {
      display: flex;
      align-items: center;
      gap: 6px;

      .board-icon {
        font-size: 16px;
        color: var(--el-color-primary);
      }

      .name-text {
        font-weight: 500;
      }
    }

    .managers-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;

      .manager-tag {
        font-size: 12px;
      }

      .empty-tip {
        font-size: 12px;
        color: var(--el-text-color-placeholder);
      }
    }
  }

  .tip-text {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-top: 4px;
    line-height: 1.4;
  }
}
</style>
