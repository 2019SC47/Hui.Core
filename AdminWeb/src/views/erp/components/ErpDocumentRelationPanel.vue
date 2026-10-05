<template>
  <div class="relation-panel" v-loading="loading">
    <el-alert v-if="graph?.truncated" type="warning" :closable="false" show-icon
      title="关系节点超过上限，已截断展示" class="panel-alert" />

    <template v-if="graph">
      <div class="relation-columns">
        <div class="relation-column">
          <div class="column-title">上游来源</div>
          <template v-if="upstreamNodes.length">
            <div v-for="node in upstreamNodes" :key="node.type + node.id" class="node-item">
              <span class="node-type">{{ typeText(node.type) }}</span>
              <el-link v-if="targetRoute(node)" type="primary" @click="goNode(node)">{{ node.documentNo }}</el-link>
              <span v-else class="node-no">{{ node.documentNo }}</span>
              <el-tag :type="statusTag(node.status)" size="small">{{ statusText(node.status) }}</el-tag>
            </div>
          </template>
          <EmptyState v-else description="无上游来源" />
        </div>

        <div class="relation-column">
          <div class="column-title">下游去向</div>
          <template v-if="downstreamNodes.length">
            <div v-for="node in downstreamNodes" :key="node.type + node.id" class="node-item">
              <span class="node-type">{{ typeText(node.type) }}</span>
              <el-link v-if="targetRoute(node)" type="primary" @click="goNode(node)">{{ node.documentNo }}</el-link>
              <span v-else class="node-no">{{ node.documentNo }}</span>
              <el-tag :type="statusTag(node.status)" size="small">{{ statusText(node.status) }}</el-tag>
            </div>
          </template>
          <EmptyState v-else description="无下游单据" />
        </div>
      </div>
    </template>

    <ErrorState v-else-if="loadError" @retry="loadRelations" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  getDocumentRelationsApi, ERP_DOCUMENT_DETAIL_ROUTE, ERP_DOCUMENT_TYPE_TEXT,
  type ErpDocumentRelationGraph, type ErpDocumentRelationNode, type ErpDocumentType, type ErpDocumentRelationQuery
} from '@/api/erp-relations'
import { statusText, statusTag } from '@/views/erp/purchase/shared'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const props = withDefaults(defineProps<{
  type: ErpDocumentType
  documentId: string
  direction?: ErpDocumentRelationQuery['direction']
  depth?: number
}>(), {
  direction: 'both',
  depth: 3
})

const router = useRouter()
const graph = ref<ErpDocumentRelationGraph | null>(null)
const loading = ref(false)
const loadError = ref(false)

const upstreamNodes = computed(() => filterByDirection('upstream'))
const downstreamNodes = computed(() => filterByDirection('downstream'))

function filterByDirection(direction: 'upstream' | 'downstream'): ErpDocumentRelationNode[] {
  if (!graph.value) return []
  return graph.value.nodes.filter(node =>
    node.directions.includes(direction) &&
    !(node.type === graph.value!.root.type && node.id === graph.value!.root.id)
  )
}

function typeText(type: string): string {
  return ERP_DOCUMENT_TYPE_TEXT[type] || type
}

function targetRoute(node: ErpDocumentRelationNode): string | null {
  const prefix = ERP_DOCUMENT_DETAIL_ROUTE[node.type as ErpDocumentType]
  return prefix ? `/${prefix}/${node.id}` : null
}

function goNode(node: ErpDocumentRelationNode) {
  const route = targetRoute(node)
  if (route) router.push(route)
}

async function loadRelations() {
  if (!props.documentId) return
  loading.value = true
  loadError.value = false
  try {
    graph.value = await getDocumentRelationsApi(props.type, props.documentId, {
      direction: props.direction,
      depth: props.depth,
      includePlanned: true
    })
  } catch {
    loadError.value = true
    graph.value = null
  } finally {
    loading.value = false
  }
}

watch(() => [props.type, props.documentId], loadRelations)

onMounted(loadRelations)
</script>

<style scoped lang="scss">
.relation-panel { min-height: 60px; }
.panel-alert { margin-bottom: 12px; }
.relation-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.relation-column { min-width: 0; }
.column-title { font-size: 13px; font-weight: 600; margin-bottom: 8px; color: var(--el-text-color-regular); }
.node-item { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px dashed var(--el-border-color-lighter); }
.node-type { flex: none; width: 84px; font-size: 12px; color: var(--el-text-color-secondary); }
.node-no { font-family: var(--el-font-family-mono, monospace); }
</style>