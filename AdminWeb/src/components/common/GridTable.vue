<template>
  <el-table v-loading="loading" :data="data" v-bind="$attrs">
    <el-table-column
      v-for="column in displayColumns"
      :key="column.prop"
      :prop="column.prop"
      :label="column.label"
      :width="column.width"
      :min-width="column.minWidth"
      :align="column.align"
      :fixed="column.fixed"
      :sortable="column.sortable"
      :show-overflow-tooltip="column.showOverflowTooltip"
    >
      <template #default="scope">
        <slot :name="column.prop" :row="scope.row" :index="scope.$index" :column="scope.column">
          {{ formatCell(scope.row, column) }}
        </slot>
      </template>
    </el-table-column>

    <slot name="append" />

    <template v-if="$slots.empty" #empty>
      <slot name="empty" />
    </template>
  </el-table>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { GridColumnItem } from './GridColumnSetting.vue'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    columns: GridColumnItem[]
    data?: any[]
    loading?: boolean
  }>(),
  {
    data: () => [],
    loading: false
  }
)

const displayColumns = computed(() => props.columns.filter(column => column.visible !== false))

function formatCell(row: any, column: GridColumnItem): unknown {
  return row?.[column.prop] ?? ''
}
</script>