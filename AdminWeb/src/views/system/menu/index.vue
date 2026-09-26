<template>
  <div class="menu-container">
    <!-- 头部信息 -->
    <div class="page-header">
      <div class="header-info">
        <h2 class="page-title">菜单与资源权限</h2>
        <p class="page-desc">左侧导航树架构，右侧一站式维护菜单路由属性、页面内按钮与功能动作权限</p>
      </div>
      <div class="header-actions">
        <el-select
          v-model="selectedSystem"
          placeholder="切换所属前端系统"
          style="width: 240px; margin-right: 12px"
          @change="handleSystemChange"
        >
          <el-option
            v-for="s in systemList"
            :key="s.code"
            :label="s.name"
            :value="s.code"
          />
        </el-select>
        <el-button
          v-permission="'system.menu.save'"
          type="primary"
          :icon="Plus"
          @click="handleCreateTopMenu"
        >
          新增主菜单
        </el-button>
        <el-button :icon="Refresh" @click="loadMenus">刷新</el-button>
      </div>
    </div>

    <!-- 左右分栏工作区 -->
    <div class="split-layout">
      <!-- 左栏：菜单树 -->
      <div class="left-pane">
        <div class="pane-header">
          <span class="pane-title">系统导航树</span>
          <span class="text-xs text-gray-500">点击节点在右侧编辑</span>
        </div>
        <div v-loading="menusLoading" class="tree-scroll">
          <el-tree
            ref="treeRef"
            :data="menuTree"
            node-key="id"
            default-expand-all
            highlight-current
            :props="{ label: 'name', children: 'children' }"
            @node-click="handleSelectMenu"
          >
            <template #default="{ node, data }">
              <div class="tree-node-content">
                <span class="node-label">
                  <el-icon v-if="data.icon" class="mr-1"><component :is="data.icon" /></el-icon>
                  {{ node.label }}
                </span>
                <span class="node-code">{{ data.code }}</span>
              </div>
            </template>
          </el-tree>
        </div>
      </div>

      <!-- 右栏：选中的菜单详情 + 按钮列表 + 功能动作 -->
      <div class="right-pane">
        <template v-if="selectedMenu">
          <div class="pane-header flex-between">
            <div>
              <span class="pane-title">菜单属性：{{ selectedMenu.name }}</span>
              <span class="text-xs text-gray-500 ml-2">[{{ selectedMenu.code }}]</span>
            </div>
            <div>
              <el-button
                v-permission="'system.menu.save'"
                type="primary"
                size="small"
                :loading="menuSaving"
                @click="saveMenuProperties"
              >
                保存菜单属性
              </el-button>
              <el-button
                v-permission="'system.menu.save'"
                type="success"
                size="small"
                @click="handleAddSubMenu(selectedMenu)"
              >
                添加子菜单
              </el-button>
              <el-button
                v-permission="'system.menu.delete'"
                type="danger"
                size="small"
                @click="handleDeleteMenu(selectedMenu)"
              >
                删除菜单
              </el-button>
            </div>
          </div>

          <!-- 菜单基础表单 -->
          <div class="menu-form-box">
            <el-form :model="menuForm" label-width="85px" class="compact-form">
              <el-row :gutter="16">
                <el-col :span="12">
                  <el-form-item label="菜单名称">
                    <el-input v-model="menuForm.name" />
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="权限编码">
                    <el-input v-model="menuForm.code" placeholder="如: system:user" />
                  </el-form-item>
                </el-col>
              </el-row>
              <el-row :gutter="16">
                <el-col :span="12">
                  <el-form-item label="路由地址">
                    <el-input v-model="menuForm.route" placeholder="如: /system/user" />
                  </el-form-item>
                </el-col>
                <el-col :span="12">
                  <el-form-item label="组件路径">
                    <el-input v-model="menuForm.component" placeholder="如: system/user/index" />
                  </el-form-item>
                </el-col>
              </el-row>
              <el-row :gutter="16">
                <el-col :span="8">
                  <el-form-item label="图标名称">
                    <el-input v-model="menuForm.icon" placeholder="Element 图标名" />
                  </el-form-item>
                </el-col>
                <el-col :span="8">
                  <el-form-item label="显示排序">
                    <el-input-number v-model="menuForm.sort" :min="1" :max="999" />
                  </el-form-item>
                </el-col>
                <el-col :span="8">
                  <el-form-item label="导航可见">
                    <el-switch v-model="menuForm.visible" />
                  </el-form-item>
                </el-col>
              </el-row>
            </el-form>
          </div>

          <!-- 下方：页面内按钮 与 功能动作 双列表 -->
          <div class="action-section-grid">
            <!-- 1. 页面按钮 -->
            <div class="action-card">
              <div class="action-card-header">
                <span class="title">页面按钮 (Buttons)</span>
                <el-button
                  v-permission="'system.menu.save'"
                  type="primary"
                  link
                  size="small"
                  :icon="Plus"
                  @click="openAddButtonDialog"
                >
                  新增按钮
                </el-button>
              </div>
              <el-table
                v-loading="buttonsLoading"
                :data="buttonsList"
                border
                size="small"
                class="sub-table"
              >
                <el-table-column prop="name" label="按钮名称" width="120" />
                <el-table-column prop="code" label="权限编码 (code)" min-width="150">
                  <template #default="{ row }">
                    <span class="font-mono text-xs">{{ row.code }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="80" align="center">
                  <template #default="{ row }">
                    <el-button
                      v-permission="'system.menu.delete'"
                      type="danger"
                      link
                      size="small"
                      @click="handleDeleteButton(row as any)"
                    >
                      删除
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>

            <!-- 2. 功能动作 -->
            <div class="action-card">
              <div class="action-card-header">
                <span class="title">功能动作 (Actions / 特殊能力)</span>
                <el-button
                  v-permission="'system.menu.save'"
                  type="primary"
                  link
                  size="small"
                  :icon="Plus"
                  @click="openAddActionDialog"
                >
                  新增功能动作
                </el-button>
              </div>
              <el-table
                v-loading="actionsLoading"
                :data="actionsList"
                border
                size="small"
                class="sub-table"
              >
                <el-table-column prop="name" label="动作名称" width="130" />
                <el-table-column prop="code" label="权限编码 (code)" min-width="160">
                  <template #default="{ row }">
                    <span class="font-mono text-xs">{{ row.code }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="80" align="center">
                  <template #default="{ row }">
                    <el-button
                      v-permission="'system.menu.delete'"
                      type="danger"
                      link
                      size="small"
                      @click="handleDeleteAction(row as any)"
                    >
                      删除
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>
        </template>

        <div v-else class="empty-holder">
          <EmptyState description="请在左侧点击选择要配置的菜单节点" />
        </div>
      </div>
    </div>

    <!-- 弹窗：添加按钮 -->
    <el-dialog v-model="btnDialogVisible" title="新增菜单按钮" width="420px" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="按钮名称">
          <el-input v-model="newBtn.name" placeholder="如: 新增用户 / 导出" />
        </el-form-item>
        <el-form-item label="权限编码">
          <el-input v-model="newBtn.code" placeholder="如: system.user.save" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="btnDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAddButton">确定添加</el-button>
      </template>
    </el-dialog>

    <!-- 弹窗：添加功能动作 -->
    <el-dialog v-model="actDialogVisible" title="新增功能动作" width="420px" destroy-on-close>
      <el-form label-width="90px">
        <el-form-item label="动作名称">
          <el-input v-model="newAct.name" placeholder="如: 重置密码 / 批量审批" />
        </el-form-item>
        <el-form-item label="权限编码">
          <el-input v-model="newAct.code" placeholder="如: system.user.resetPassword" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="actDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitAddAction">确定添加</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getMenuSystemsApi,
  getSystemMenusApi,
  saveSystemMenuApi,
  deleteSystemMenuApi,
  getMenuButtonsApi,
  saveMenuButtonApi,
  deleteMenuButtonApi,
  getMenuActionsApi,
  saveMenuActionApi,
  deleteMenuActionApi,
  type MenuItem,
  type MenuSystemItem,
  type MenuButtonItem,
  type MenuActionItem
} from '@/api/system'

const systemList = ref<MenuSystemItem[]>([])
const selectedSystem = ref<string>('Admin')

const menusLoading = ref<boolean>(false)
const menuTree = ref<MenuItem[]>([])
const selectedMenu = ref<MenuItem | null>(null)
const menuSaving = ref<boolean>(false)

const menuForm = reactive<Partial<MenuItem>>({
  systemCode: 'Admin',
  name: '',
  code: '',
  route: '',
  component: '',
  icon: '',
  sort: 10,
  visible: true,
  enabled: true
})

// 按钮与动作
const buttonsLoading = ref<boolean>(false)
const buttonsList = ref<MenuButtonItem[]>([])
const btnDialogVisible = ref<boolean>(false)
const newBtn = reactive({ name: '', code: '' })

const actionsLoading = ref<boolean>(false)
const actionsList = ref<MenuActionItem[]>([])
const actDialogVisible = ref<boolean>(false)
const newAct = reactive({ name: '', code: '' })

async function loadSystems() {
  try {
    systemList.value = await getMenuSystemsApi()
  } catch (err) {
    // 忽略预加载错误
  }
}

async function loadMenus() {
  menusLoading.value = true
  try {
    const list = await getSystemMenusApi(selectedSystem.value)
    menuTree.value = list
    if (list.length > 0) {
      handleSelectMenu(list[0])
    } else {
      selectedMenu.value = null
    }
  } finally {
    menusLoading.value = false
  }
}

function handleSystemChange() {
  selectedMenu.value = null
  loadMenus()
}

async function handleSelectMenu(data: MenuItem) {
  selectedMenu.value = data
  menuForm.id = data.id
  menuForm.parentId = data.parentId
  menuForm.name = data.name
  menuForm.code = data.code
  menuForm.route = data.route
  menuForm.component = data.component || ''
  menuForm.icon = data.icon || ''
  menuForm.sort = data.sort
  menuForm.visible = data.visible
  menuForm.enabled = data.enabled

  // 加载页面内的按钮和功能动作
  buttonsLoading.value = true
  actionsLoading.value = true
  try {
    const [btns, acts] = await Promise.all([
      getMenuButtonsApi(data.id),
      getMenuActionsApi(data.id)
    ])
    buttonsList.value = btns
    actionsList.value = acts
  } finally {
    buttonsLoading.value = false
    actionsLoading.value = false
  }
}

async function saveMenuProperties() {
  if (!selectedMenu.value) return
  menuSaving.value = true
  try {
    await saveSystemMenuApi({ ...selectedMenu.value, ...menuForm })
    ElMessage.success('菜单属性保存成功')
    selectedMenu.value.name = menuForm.name!
    selectedMenu.value.code = menuForm.code!
  } finally {
    menuSaving.value = false
  }
}

function handleCreateTopMenu() {
  const newMenu: MenuItem = {
    id: `m-${Date.now()}`,
    parentId: null,
    systemCode: selectedSystem.value,
    name: '新建导航菜单',
    code: 'custom:menu',
    route: '/custom',
    sort: 10,
    visible: true,
    enabled: true
  }
  menuTree.value.push(newMenu)
  handleSelectMenu(newMenu)
  ElMessage.info('已新增主菜单项，请在右侧完善属性后保存')
}

function handleAddSubMenu(parent: MenuItem) {
  const subMenu: MenuItem = {
    id: `m-${Date.now()}`,
    parentId: parent.id,
    systemCode: selectedSystem.value,
    name: '新建子菜单',
    code: `${parent.code}:sub`,
    route: `${parent.route}/sub`,
    sort: 10,
    visible: true,
    enabled: true
  }
  if (!parent.children) parent.children = []
  parent.children.push(subMenu)
  handleSelectMenu(subMenu)
  ElMessage.info('已添加子菜单项，请在右侧完善属性')
}

function handleDeleteMenu(menu: MenuItem) {
  ElMessageBox.confirm(`确定删除菜单 "${menu.name}" 吗？`, '删除警告', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await deleteSystemMenuApi(menu.id)
    ElMessage.success('菜单已删除')
    selectedMenu.value = null
    await loadMenus()
  })
}

// 按钮处理
function openAddButtonDialog() {
  newBtn.name = ''
  newBtn.code = `${selectedMenu.value?.code?.replace(':', '.') || 'action'}.`
  btnDialogVisible.value = true
}

async function submitAddButton() {
  if (!selectedMenu.value || !newBtn.name || !newBtn.code) return
  await saveMenuButtonApi({
    menuId: selectedMenu.value.id,
    name: newBtn.name,
    code: newBtn.code,
    sort: 10,
    enabled: true
  })
  ElMessage.success('按钮添加成功')
  btnDialogVisible.value = false
  buttonsList.value = await getMenuButtonsApi(selectedMenu.value.id)
}

function handleDeleteButton(row: MenuButtonItem) {
  ElMessageBox.confirm(`确定删除按钮 "${row.name}" 吗？`, '提示', {
    type: 'warning'
  }).then(async () => {
    await deleteMenuButtonApi(row.id)
    ElMessage.success('删除成功')
    if (selectedMenu.value) {
      buttonsList.value = await getMenuButtonsApi(selectedMenu.value.id)
    }
  })
}

// 动作处理
function openAddActionDialog() {
  newAct.name = ''
  newAct.code = `${selectedMenu.value?.code?.replace(':', '.') || 'action'}.`
  actDialogVisible.value = true
}

async function submitAddAction() {
  if (!selectedMenu.value || !newAct.name || !newAct.code) return
  await saveMenuActionApi({
    menuId: selectedMenu.value.id,
    name: newAct.name,
    code: newAct.code,
    sort: 10,
    enabled: true
  })
  ElMessage.success('功能动作添加成功')
  actDialogVisible.value = false
  actionsList.value = await getMenuActionsApi(selectedMenu.value.id)
}

function handleDeleteAction(row: MenuActionItem) {
  ElMessageBox.confirm(`确定删除功能动作 "${row.name}" 吗？`, '提示', {
    type: 'warning'
  }).then(async () => {
    await deleteMenuActionApi(row.id)
    ElMessage.success('删除成功')
    if (selectedMenu.value) {
      actionsList.value = await getMenuActionsApi(selectedMenu.value.id)
    }
  })
}

onMounted(async () => {
  await loadSystems()
  await loadMenus()
})
</script>

<style scoped lang="scss">
.menu-container {
  padding: 20px;
  background-color: #ffffff;
  border-radius: 6px;
  border: 1px solid #e5e7eb;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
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

  .split-layout {
    display: flex;
    gap: 16px;
    min-height: 560px;

    .left-pane {
      width: 320px;
      flex-shrink: 0;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      overflow: hidden;

      .pane-header {
        padding: 12px 14px;
        background-color: #f9fafb;
        border-bottom: 1px solid #e5e7eb;
        display: flex;
        justify-content: space-between;
        align-items: center;

        .pane-title {
          font-size: 14px;
          font-weight: 600;
          color: #374151;
        }
      }

      .tree-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 10px;

        .tree-node-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          padding-right: 8px;

          .node-label {
            font-size: 13px;
            display: flex;
            align-items: center;
          }

          .node-code {
            font-size: 11px;
            color: #9ca3af;
            font-family: monospace;
          }
        }
      }
    }

    .right-pane {
      flex: 1;
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      overflow: hidden;

      .pane-header {
        padding: 12px 16px;
        background-color: #f9fafb;
        border-bottom: 1px solid #e5e7eb;
        display: flex;
        align-items: center;

        &.flex-between {
          justify-content: space-between;
        }

        .pane-title {
          font-size: 15px;
          font-weight: 600;
          color: #1f2937;
        }
      }

      .menu-form-box {
        padding: 16px 20px 8px;
        background-color: #ffffff;
        border-bottom: 1px solid #f3f4f6;

        .compact-form {
          :deep(.el-form-item) {
            margin-bottom: 12px;
          }
        }
      }

      .action-section-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        padding: 16px;
        flex: 1;
        background-color: #fafbfc;

        .action-card {
          background-color: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 6px;
          display: flex;
          flex-direction: column;
          overflow: hidden;

          .action-card-header {
            padding: 10px 14px;
            background-color: #f9fafb;
            border-bottom: 1px solid #e5e7eb;
            display: flex;
            justify-content: space-between;
            align-items: center;

            .title {
              font-size: 13px;
              font-weight: 600;
              color: #374151;
            }
          }

          .sub-table {
            flex: 1;
          }
        }
      }

      .empty-holder {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 100%;
      }
    }
  }

  .mr-1 {
    margin-right: 4px;
  }
  .ml-2 {
    margin-left: 8px;
  }
}
</style>
