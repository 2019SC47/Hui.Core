<template>
  <div class="mall-category-container">
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">商品类目与 IP 专区</h2>
        <p class="page-desc">多层级类目与前台导航映射，以及官方 IP 专区企划维护</p>
      </div>
    </div>

    <el-tabs v-model="activeTab" class="category-tabs" type="border-card">
      <!-- Tab 1: 商品分类管理 -->
      <el-tab-pane label="商品分类管理" name="category">
        <div class="tab-pane-content">
          <div class="table-header">
            <div class="left-actions">
              <span class="table-title">商城类目列表</span>
              <el-tag size="small" type="primary" effect="plain">多层级类目与前台导航映射</el-tag>
            </div>
            <div class="right-actions">
              <el-button type="primary" :icon="Plus" @click="handleOpenCategoryEdit()">新增类目</el-button>
              <el-button :icon="Refresh" @click="fetchCategories">刷新</el-button>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;margin-bottom:8px">
        <GridColumnSetting grid-key="mall-category-index" :columns="columns" @change="columns = $event" />
      </div>
      <el-table v-loading="categoryLoading" :data="categoryList" border stripe row-key="id" style="width: 100%;">
            <el-table-column v-if="isColVisible('name')" prop="name" label="类目名称" min-width="180">
              <template #default="{ row }">
                <div class="category-name-cell">
                  <el-icon v-if="row.icon" class="category-icon"><component :is="row.icon" /></el-icon>
                  <span class="name-text">{{ row.name }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('icon')" prop="icon" label="图标标识" width="130" align="center">
              <template #default="{ row }">
                <el-tag v-if="row.icon" size="small" effect="plain">{{ row.icon }}</el-tag>
                <span v-else class="text-muted">-</span>
              </template>
            </el-table-column>
            <el-table-column v-if="isColVisible('sort')" prop="sort" label="排序权重" width="110" align="center" sortable />
            <el-table-column v-if="isColVisible('启用状态')" label="启用状态" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.enabled !== false ? 'success' : 'danger'">
                  {{ row.enabled !== false ? '已启用' : '已停用' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="handleOpenCategoryEdit(row as any)">编辑</el-button>
                <el-button
                  link
                  type="danger"
                  size="small"
                  :loading="deletingId === row.id"
                  :disabled="!!deletingId"
                  @click="handleDeleteCategory(row as any)"
                >
                  删除
                </el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="categoryError" @retry="fetchCategories" />
              <EmptyState v-else description="暂无商品分类数据" />
            </template>
          </el-table>
        </div>
      </el-tab-pane>

      <!-- Tab 2: IP 专区企划 -->
      <el-tab-pane label="IP 专区企划" name="ip">
        <div class="tab-pane-content">
          <div class="table-header">
            <div class="left-actions">
              <span class="table-title">IP 专区企划列表</span>
              <el-tag size="small" type="success" effect="plain">官方企划、世界观衍生与特展品牌</el-tag>
            </div>
            <div class="right-actions">
              <el-button type="primary" :icon="Plus" @click="handleOpenIpEdit()">新增 IP 企划</el-button>
              <el-button :icon="Refresh" @click="fetchIps">刷新</el-button>
            </div>
          </div>

          <el-table v-loading="ipLoading" :data="ipList" border stripe row-key="id" style="width: 100%;">
            <el-table-column label="封面" width="110" align="center">
              <template #default="{ row }">
                <el-image
                  v-if="(row as any).cover"
                  :src="(row as any).cover"
                  fit="cover"
                  style="width: 72px; height: 42px; border-radius: var(--pems-radius-sm);"
                />
                <span v-else class="text-muted">无封面</span>
              </template>
            </el-table-column>
            <el-table-column prop="name" label="IP 专区名称" min-width="160" />
            <el-table-column prop="description" label="企划描述" min-width="260">
        <template #default="{ row }">
          <LongTextTooltip :text="(row as any).description" />
        </template>
      </el-table-column>
            <el-table-column prop="sort" label="排序权重" width="110" align="center" sortable />
            <el-table-column label="启用状态" width="110" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="(row as any).enabled !== false ? 'success' : 'danger'">
                  {{ (row as any).enabled !== false ? '已上线' : '已下线' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="160" align="center" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="handleOpenIpEdit(row as any)">编辑</el-button>
                <el-button
                  link
                  type="danger"
                  size="small"
                  :loading="deletingId === row.id"
                  :disabled="!!deletingId"
                  @click="handleDeleteIp(row as any)"
                >
                  删除
                </el-button>
              </template>
            </el-table-column>
            <template #empty>
              <ErrorState v-if="ipError" @retry="fetchIps" />
              <EmptyState v-else description="暂无 IP 企划专区数据" />
            </template>
          </el-table>
        </div>
      </el-tab-pane>
    </el-tabs>

    <!-- 类目编辑弹窗 -->
    <el-dialog v-model="categoryDialogVisible" :title="categoryForm.id ? '编辑商品分类' : '新增商品分类'" width="460px">
      <el-form label-width="90px">
        <el-form-item label="分类名称" required>
          <el-input v-model="categoryForm.name" placeholder="如：手办模型 / 潮流服饰" />
        </el-form-item>
        <el-form-item label="图标标识">
          <el-input v-model="categoryForm.icon" placeholder="如：ele-Goods / ele-Shop" />
        </el-form-item>
        <el-form-item label="排序权重">
          <el-input-number v-model="categoryForm.sort" :min="0" :max="9999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="categoryForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="categoryDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="categorySubmitting" @click="submitCategory">保存</el-button>
      </template>
    </el-dialog>

    <!-- IP 专区编辑弹窗 -->
    <el-dialog v-model="ipDialogVisible" :title="ipForm.id ? '编辑 IP 专区' : '新增 IP 专区'" width="480px">
      <el-form label-width="90px">
        <el-form-item label="专区名称" required>
          <el-input v-model="ipForm.name" placeholder="如：Aster 幻境纪元" />
        </el-form-item>
        <el-form-item label="封面大图">
          <el-input v-model="ipForm.cover" placeholder="图片 URL 地址" />
        </el-form-item>
        <el-form-item label="专区简介">
          <el-input v-model="ipForm.description" type="textarea" :rows="3" placeholder="简要描述企划背景" />
        </el-form-item>
        <el-form-item label="排序权重">
          <el-input-number v-model="ipForm.sort" :min="0" :max="9999" style="width: 100%;" />
        </el-form-item>
        <el-form-item label="是否启用">
          <el-switch v-model="ipForm.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="ipDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="ipSubmitting" @click="submitIp">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import GridColumnSetting, { type GridColumnItem } from '@/components/common/GridColumnSetting.vue'
import LongTextTooltip from '@/components/common/LongTextTooltip.vue'
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getMallCategoriesApi,
  saveMallCategoryApi,
  deleteMallCategoryApi,
  getMallIpsApi,
  saveMallIpApi,
  deleteMallIpApi,
  type MallCategoryItem,
  type MallIpItem
} from '@/api/mall'

const activeTab = ref('category')

// 分类管理状态
const categoryLoading = ref(false)
const categoryError = ref(false)
const categorySubmitting = ref(false)
const deletingId = ref<string | null>(null)
const categoryList = ref<MallCategoryItem[]>([])
const categoryDialogVisible = ref(false)
const categoryForm = reactive({
  id: undefined as string | undefined,
  parentId: null as string | null,
  name: '',
  icon: '',
  sort: 1,
  enabled: true
})

// IP 专区状态
const ipLoading = ref(false)
const ipError = ref(false)
const ipSubmitting = ref(false)
const ipList = ref<MallIpItem[]>([])
const ipDialogVisible = ref(false)
const ipForm = reactive({
  id: undefined as string | undefined,
  name: '',
  cover: '',
  description: '',
  sort: 1,
  enabled: true
})

/** 连续刷新时，先发出的响应可能后到，用票号丢弃旧结果 */
let categoryLoadTicket = 0
let ipLoadTicket = 0

async function fetchCategories() {
  const ticket = ++categoryLoadTicket
  categoryLoading.value = true
  categoryError.value = false
  try {
    const result = await getMallCategoriesApi()
    if (ticket !== categoryLoadTicket) return
    categoryList.value = result
  } catch {
    if (ticket === categoryLoadTicket) categoryError.value = true
  } finally {
    if (ticket === categoryLoadTicket) categoryLoading.value = false
  }
}

async function fetchIps() {
  const ticket = ++ipLoadTicket
  ipLoading.value = true
  ipError.value = false
  try {
    const result = await getMallIpsApi()
    if (ticket !== ipLoadTicket) return
    ipList.value = result
  } catch {
    if (ticket === ipLoadTicket) ipError.value = true
  } finally {
    if (ticket === ipLoadTicket) ipLoading.value = false
  }
}

// 分类编辑
function handleOpenCategoryEdit(row?: MallCategoryItem) {
  if (row) {
    categoryForm.id = row.id
    categoryForm.parentId = row.parentId || null
    categoryForm.name = row.name
    categoryForm.icon = row.icon || ''
    categoryForm.sort = row.sort
    categoryForm.enabled = row.enabled !== false
  } else {
    categoryForm.id = undefined
    categoryForm.parentId = null
    categoryForm.name = ''
    categoryForm.icon = ''
    categoryForm.sort = (categoryList.value.length + 1)
    categoryForm.enabled = true
  }
  categoryDialogVisible.value = true
}

async function submitCategory() {
  if (categorySubmitting.value) return
  if (!categoryForm.name.trim()) {
    ElMessage.warning('请输入分类名称')
    return
  }
  categorySubmitting.value = true
  try {
    await saveMallCategoryApi({
      id: categoryForm.id,
      parentId: categoryForm.parentId,
      name: categoryForm.name.trim(),
      icon: categoryForm.icon.trim() || null,
      sort: categoryForm.sort,
      enabled: categoryForm.enabled
    })
    ElMessage.success('商品分类保存成功！')
    categoryDialogVisible.value = false
    fetchCategories()
  } catch {
    // 失败保留弹窗内容，提示由请求层统一处理
  } finally {
    categorySubmitting.value = false
  }
}

async function handleDeleteCategory(row: MallCategoryItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确定删除分类【${row.name}】吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  deletingId.value = row.id
  try {
    await deleteMallCategoryApi(row.id)
    ElMessage.success('分类已删除')
    fetchCategories()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    deletingId.value = null
  }
}

// IP 专区编辑
function handleOpenIpEdit(row?: MallIpItem) {
  if (row) {
    ipForm.id = row.id
    ipForm.name = row.name
    ipForm.cover = row.cover || ''
    ipForm.description = row.description || ''
    ipForm.sort = row.sort || 1
    ipForm.enabled = row.enabled !== false
  } else {
    ipForm.id = undefined
    ipForm.name = ''
    ipForm.cover = ''
    ipForm.description = ''
    ipForm.sort = (ipList.value.length + 1)
    ipForm.enabled = true
  }
  ipDialogVisible.value = true
}

async function submitIp() {
  if (ipSubmitting.value) return
  if (!ipForm.name.trim()) {
    ElMessage.warning('请输入专区名称')
    return
  }
  ipSubmitting.value = true
  try {
    await saveMallIpApi({
      id: ipForm.id,
      name: ipForm.name.trim(),
      cover: ipForm.cover.trim() || null,
      description: ipForm.description.trim() || null,
      sort: ipForm.sort,
      enabled: ipForm.enabled
    })
    ElMessage.success('IP 专区保存成功！')
    ipDialogVisible.value = false
    fetchIps()
  } catch {
    // 失败保留弹窗内容，提示由请求层统一处理
  } finally {
    ipSubmitting.value = false
  }
}

async function handleDeleteIp(row: MallIpItem) {
  if (deletingId.value) return
  try {
    await ElMessageBox.confirm(`确定删除 IP 企划【${row.name}】吗？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  deletingId.value = row.id
  try {
    await deleteMallIpApi(row.id)
    ElMessage.success('IP 企划已删除')
    fetchIps()
  } catch {
    // 错误提示由请求层统一处理
  } finally {
    deletingId.value = null
  }
}

const columns = ref<GridColumnItem[]>([
  { prop: 'name', label: '类目名称', visible: true },
  { prop: 'icon', label: '图标标识', visible: true },
  { prop: 'sort', label: '排序权重', visible: true },
  { prop: '启用状态', label: '启用状态', visible: true },
])

function isColVisible(prop: string): boolean {
  const item = columns.value.find((c: GridColumnItem) => c.prop === prop)
  return item ? item.visible : true
}

onMounted(() => {
  fetchCategories()
  fetchIps()
})
</script>

<style scoped lang="scss">
.mall-category-container {
  .category-tabs {
    background-color: var(--el-bg-color);
  }

  .tab-pane-content {
    padding: 8px 0;

    .category-name-cell {
      display: flex;
      align-items: center;
      gap: 8px;

      .category-icon {
        color: var(--el-color-primary);
        font-size: 16px;
      }

      .name-text {
        font-weight: 500;
      }
    }

    .text-muted {
      color: var(--el-text-color-placeholder);
      font-size: 12px;
    }
  }
}
</style>
