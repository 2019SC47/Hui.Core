<template>
  <div class="grid-column-setting">
    <el-popover
      placement="bottom-end"
      :width="220"
      trigger="click"
      popper-class="column-setting-popover"
    >
      <template #reference>
        <el-tooltip content="自定义列显示与偏好" placement="top">
          <el-button :icon="Operation" circle size="small" class="setting-btn" />
        </el-tooltip>
      </template>

      <div class="popover-content">
        <div class="popover-header">
          <span class="title">自定义列</span>
          <el-button link type="primary" size="small" :disabled="loading || saving" @click="handleReset">重置</el-button>
        </div>

        <el-divider style="margin: 8px 0;" />

        <el-alert v-if="loadError" title="列布局加载失败" type="error" :closable="false" show-icon />
        <div v-loading="loading" class="column-list">
          <el-checkbox
            v-for="col in columns"
            :key="col.prop"
            v-model="col.visible"
            :label="col.label"
            :disabled="deniedColumns.has(col.prop)"
            class="column-item"
            @change="handleColumnChange"
          />
        </div>

        <el-divider style="margin: 8px 0;" />

        <div class="popover-footer">
          <el-button size="small" style="width: 100%;" :loading="saving" :disabled="loading || loadError" @click="handleSavePreference">
            保存为当前视图偏好
          </el-button>
        </div>
      </div>
    </el-popover>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Operation } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { SYSTEM_CODE } from '@/api/auth'
import { useWorkspaceStore } from '@/stores/workspace'
import {
  getGridLayoutContextApi,
  createGridLayoutApi,
  updateGridLayoutApi,
  setPreferredGridLayoutApi,
  clearPreferredGridLayoutApi,
  type GridLayoutContextDto,
  type GridLayoutItemDto
} from '@/api/gridLayout'

export interface GridColumnItem {
  prop: string
  label: string
  visible: boolean
  width?: number | string
  minWidth?: number | string
  align?: 'left' | 'center' | 'right'
  fixed?: boolean | 'left' | 'right'
  locked?: boolean
  sortable?: boolean | 'custom'
  showOverflowTooltip?: boolean
}

const props = withDefaults(
  defineProps<{
    gridKey: string
    columns: GridColumnItem[]
  }>(),
  {
    gridKey: 'default-grid'
  }
)

const emit = defineEmits<{
  (e: 'update:columns', value: GridColumnItem[]): void
  (e: 'change', value: GridColumnItem[]): void
}>()

const route = useRoute()
const workspaceStore = useWorkspaceStore()
const sceneKey = 'DEFAULT'
const layoutName = '我的列设置'
const loading = ref(false)
const saving = ref(false)
const loadError = ref(false)
const deniedColumns = ref(new Set<string>())
const context = ref<GridLayoutContextDto | null>(null)
const initialColumns = props.columns.map(column => ({ ...column }))
const menuCode = () => String(route.meta.menuCode || '')

function currentLayout(): GridLayoutItemDto | undefined {
  const value = context.value
  if (!value) return undefined
  const inScope = (item: { gridKey: string; sceneKey: string }) =>
    item.gridKey === props.gridKey && item.sceneKey === sceneKey
  const pointer = value.preferreds.find(inScope) || value.publicDefaults.find(inScope)
  return value.layouts.find(item => inScope(item) && item.layoutCode === pointer?.layoutCode)
}

function applyLayout() {
  const layout = currentLayout()
  let saved: Array<{ id: string; hidden: boolean }> = []
  if (layout) {
    try {
      const parsed = JSON.parse(layout.layoutJson) as { columns?: Array<{ id: string; hidden: boolean }> }
      saved = parsed.columns || []
    } catch {
      ElMessage.error('列布局内容无效，请重置偏好')
    }
  }
  props.columns.forEach(column => {
    const original = initialColumns.find(item => item.prop === column.prop)
    const setting = saved.find(item => item.id === column.prop)
    column.visible = !deniedColumns.value.has(column.prop) &&
      (setting ? !setting.hidden : original?.visible !== false)
  })
  handleColumnChange()
}

async function loadContext() {
  if (!menuCode() || !workspaceStore.currentCode) {
    loadError.value = true
    return
  }
  loading.value = true
  loadError.value = false
  try {
    const result = await getGridLayoutContextApi(menuCode(), SYSTEM_CODE, workspaceStore.currentCode)
    context.value = result
    deniedColumns.value = new Set(result.columnPerms
      .filter(item => item.gridKey === props.gridKey && item.sceneKey === sceneKey && !item.canView)
      .map(item => item.columnId))
    applyLayout()
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function handleColumnChange() {
  deniedColumns.value.forEach(prop => {
    const column = props.columns.find(item => item.prop === prop)
    if (column) column.visible = false
  })
  emit('update:columns', [...props.columns])
  emit('change', [...props.columns])
}

async function handleSavePreference() {
  if (!menuCode() || !workspaceStore.currentCode || !context.value) return
  if (!props.columns.some(column => column.visible)) {
    ElMessage.warning('至少保留一个可见数据列')
    return
  }
  saving.value = true
  try {
    const layoutJson = JSON.stringify({
      schemaVersion: 1,
      columns: props.columns.map(column => ({ id: column.prop, hidden: !column.visible }))
    })
    const existing = context.value.layouts.find(item =>
      item.gridKey === props.gridKey && item.sceneKey === sceneKey && item.isOwner &&
      item.scopeType === 'U' && item.layoutName === layoutName)
    let layoutCode: string
    if (existing) {
      await updateGridLayoutApi(existing.layoutCode, { layoutJson })
      layoutCode = existing.layoutCode
    } else {
      layoutCode = await createGridLayoutApi({
        systemCode: SYSTEM_CODE,
        businessSystemCode: workspaceStore.currentCode,
        menuCode: menuCode(), gridKey: props.gridKey, sceneKey,
        layoutName, scopeType: 'U', layoutJson
      })
    }
    await setPreferredGridLayoutApi({
      systemCode: SYSTEM_CODE, businessSystemCode: workspaceStore.currentCode,
      menuCode: menuCode(), gridKey: props.gridKey, sceneKey, layoutCode
    })
    await loadContext()
    ElMessage.success('列偏好已保存')
  } finally {
    saving.value = false
  }
}

async function handleReset() {
  if (!menuCode() || !workspaceStore.currentCode) return
  saving.value = true
  try {
    await clearPreferredGridLayoutApi(menuCode(), props.gridKey, sceneKey, SYSTEM_CODE, workspaceStore.currentCode)
    await loadContext()
    ElMessage.success('已恢复默认列布局')
  } finally {
    saving.value = false
  }
}

watch(() => [route.meta.menuCode, workspaceStore.currentCode, props.gridKey], loadContext, { immediate: true })
</script>

<style scoped lang="scss">
.grid-column-setting {
  display: inline-flex;
  align-items: center;

  .setting-btn {
    border-color: var(--el-border-color);
  }
}

.popover-content {
  .popover-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    .title {
      font-size: 13px;
      font-weight: 600;
      color: var(--el-text-color-primary);
    }
  }

  .column-list {
    display: flex;
    flex-direction: column;
    max-height: 220px;
    overflow-y: auto;
    gap: 4px;
    padding-right: 4px;

    &::-webkit-scrollbar {
      width: 4px;
    }

    &::-webkit-scrollbar-thumb {
      background: var(--el-border-color);
      border-radius: 2px;
    }

    .column-item {
      margin-right: 0;
      font-size: 12px;
    }
  }

  .popover-footer {
    padding-top: 2px;
  }
}
</style>
