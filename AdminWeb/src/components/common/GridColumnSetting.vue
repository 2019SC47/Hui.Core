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
          <el-button link type="primary" size="small" @click="handleReset">重置</el-button>
        </div>

        <el-divider style="margin: 8px 0;" />

        <div class="column-list">
          <el-checkbox
            v-for="col in columns"
            :key="col.prop"
            v-model="col.visible"
            :label="col.label"
            class="column-item"
            @change="handleColumnChange"
          />
        </div>

        <el-divider style="margin: 8px 0;" />

        <div class="popover-footer">
          <el-button size="small" style="width: 100%;" @click="handleSavePreference">
            保存为当前视图偏好
          </el-button>
        </div>
      </div>
    </el-popover>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { Operation } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'

export interface GridColumnItem {
  prop: string
  label: string
  visible: boolean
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

const storageKey = `pems_grid_pref_${props.gridKey}`

function handleColumnChange() {
  emit('update:columns', [...props.columns])
  emit('change', [...props.columns])
}

function handleSavePreference() {
  const pref = props.columns.map(c => ({ prop: c.prop, visible: c.visible }))
  localStorage.setItem(storageKey, JSON.stringify(pref))
  ElMessage.success('已保存列显示偏好到本地')
}

function handleReset() {
  props.columns.forEach(c => {
    c.visible = true
  })
  localStorage.removeItem(storageKey)
  emit('update:columns', [...props.columns])
  emit('change', [...props.columns])
  ElMessage.info('已恢复全部列默认显示')
}

onMounted(() => {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const prefList: Array<{ prop: string; visible: boolean }> = JSON.parse(saved)
      props.columns.forEach(c => {
        const found = prefList.find(p => p.prop === c.prop)
        if (found) {
          c.visible = found.visible
        }
      })
      emit('update:columns', [...props.columns])
      emit('change', [...props.columns])
    }
  } catch {
    // ignore
  }
})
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
