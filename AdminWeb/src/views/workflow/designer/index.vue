<template>
  <div class="designer-page">
    <header class="page-header">
      <div>
        <h2>工作流建模</h2>
        <p>设计流程节点与动态表单，保存草稿后由 Core 校验</p>
      </div>
      <div class="header-actions">
        <el-select :model-value="applicationId" placeholder="选择应用" filterable style="width: 240px" @change="switchApplication">
          <el-option v-for="item in applications" :key="item.id" :label="item.applicationName" :value="item.id" />
        </el-select>
        <el-button @click="createVisible = true">新建应用</el-button>
        <el-button :disabled="!applicationId || !dirty" :loading="saving" @click="saveDraft">保存草稿</el-button>
        <el-button type="primary" :disabled="!applicationId" :loading="validating" @click="validateDraft">校验设计</el-button>
        <el-button :disabled="!applicationId" :loading="previewing" @click="previewDraft">Core 预览</el-button>
      </div>
    </header>

    <ErrorState v-if="loadError" description="工作流设计数据加载失败" @retry="reload" />
    <div v-else v-loading="loading" class="workspace">
      <div v-if="currentApplication" class="application-line">
        <strong>{{ currentApplication.applicationName }}</strong>
        <code>{{ currentApplication.applicationCode }}</code>
        <el-tag size="small" effect="plain">{{ currentApplication.applicationType === 'dynamic' ? '动态表单' : '业务接入' }}</el-tag>
        <span>草稿修订 {{ revision }}</span>
        <el-tag v-if="dirty" size="small" type="warning" effect="plain">未保存</el-tag>
      </div>
      <el-empty v-if="!applicationId && !loading" description="选择或新建工作流应用，开始建模" />
      <div v-show="applicationId || loading">
        <el-tabs v-model="activeTab" class="designer-tabs" @tab-change="handleTabChange">
          <el-tab-pane label="流程模型" name="flow" />
          <el-tab-pane label="拖拽表单" name="form" :disabled="currentApplication?.applicationType !== 'dynamic'" />
        </el-tabs>

        <div v-show="activeTab === 'flow'" class="flow-workspace">
          <aside class="node-palette">
            <h3>流程节点</h3>
            <p>按住节点拖至画布</p>
            <button v-for="item in nodePalette" :key="item.kind" type="button" class="node-item" @mousedown="startNodeDrag(item)">
              <span class="node-shape" :class="item.kind" />
              <span>{{ item.label }}</span>
            </button>
            <div class="palette-note">拖动节点锚点连线；选中节点后在右侧配置。</div>
          </aside>
          <div class="flow-stage">
            <div class="canvas-toolbar">
              <span>流程画布</span>
              <div>
                <el-button size="small" @click="logicFlow?.zoom(true)">放大</el-button>
                <el-button size="small" @click="logicFlow?.zoom(false)">缩小</el-button>
                <el-button size="small" @click="logicFlow?.fitView()">适应画布</el-button>
                <el-button size="small" :disabled="!selectedNodeId" @click="removeSelectedNode">删除节点</el-button>
              </div>
            </div>
            <div ref="flowContainer" class="flow-canvas" />
          </div>
          <aside class="node-inspector">
            <template v-if="selectedNodeId">
              <h3>节点属性</h3>
              <el-form label-position="top" size="small">
                <el-form-item label="节点名称"><el-input v-model="nodeName" @change="updateNode" /></el-form-item>
                <el-form-item label="节点类型"><el-input :model-value="selectedNodeKind" disabled /></el-form-item>
                <template v-if="selectedNodeKind === 'approval'">
                  <el-form-item label="审批角色">
                    <el-select v-model="approvalRoleId" clearable placeholder="选择角色" @change="updateNode">
                      <el-option v-for="role in roles" :key="role.id" :label="role.name" :value="role.id" />
                    </el-select>
                  </el-form-item>
                  <p class="inspector-hint">审批人的执行语义以 Core 发布校验为准。</p>
                </template>
              </el-form>
            </template>
            <div v-else class="inspector-empty">点击流程节点查看属性</div>
          </aside>
        </div>

        <div v-if="activeTab === 'form'" class="form-workspace">
          <el-alert
            v-if="!formEditable"
            title="当前草稿含复杂布局或暂未支持的控件。可以编辑流程，表单结构将原样保存。"
            type="warning" :closable="false" show-icon
          />
          <FormDesigner v-else v-model="formFields" :published="!!currentApplication?.currentVersionNo" />
        </div>
      </div>
    </div>

    <el-dialog v-model="createVisible" title="新建动态工作流应用" width="520px" destroy-on-close>
      <el-form label-position="top">
        <el-form-item label="应用名称" required><el-input v-model="newApplication.applicationName" placeholder="如：请购审批" /></el-form-item>
        <el-form-item label="应用编码" required><el-input v-model="newApplication.applicationCode" placeholder="如：purchase.request" /></el-form-item>
        <el-form-item label="分类" required><el-input v-model="newApplication.category" placeholder="如：采购" /></el-form-item>
        <el-form-item label="业务系统"><el-input :model-value="workspaceStore.currentCode" disabled /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="creating" @click="createApplication">创建并设计</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="validationVisible" title="Core 设计校验" width="680px">
      <el-result v-if="validation" icon="success" title="设计校验通过" :sub-title="`修订 ${validation.revision} · ${validation.checksum}`" />
      <el-alert v-if="validation?.compatibility.hasBreakingChanges" title="包含与已发布版本不兼容的变更" type="warning" :closable="false" />
      <div v-for="change in validation?.compatibility.changes || []" :key="`${change.code}:${change.subject}`" class="validation-change">
        <el-tag size="small" :type="change.severity === 'breaking' ? 'danger' : 'info'">{{ change.severity }}</el-tag>
        <span>{{ change.message }}</span>
      </div>
    </el-dialog>

    <el-dialog v-model="previewVisible" title="Core 表单预览" width="680px">
      <p class="preview-note">当前使用空白样例数据，展示服务端计算的字段状态。</p>
      <el-table :data="preview?.fieldStates || []" empty-text="当前没有动态字段" size="small">
        <el-table-column prop="fieldKey" label="字段 key" min-width="180" />
        <el-table-column label="显示" width="90"><template #default="{ row }">{{ row.visible ? '是' : '否' }}</template></el-table-column>
        <el-table-column label="必填" width="90"><template #default="{ row }">{{ row.required ? '是' : '否' }}</template></el-table-column>
        <el-table-column label="禁用" width="90"><template #default="{ row }">{{ row.disabled ? '是' : '否' }}</template></el-table-column>
      </el-table>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import LogicFlow from '@logicflow/core'
import '@logicflow/core/dist/index.css'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getRolesApi, type RoleItem } from '@/api/system'
import { useWorkspaceStore } from '@/stores/workspace'
import FormDesigner, { type DesignerField } from './FormDesigner.vue'
import {
  createWorkflowApplicationApi, getWorkflowApplicationsApi, getWorkflowDesignerMetadataApi,
  getWorkflowDraftApi, saveWorkflowDraftApi, validateWorkflowDraftApi, previewWorkflowDraftApi,
  type WorkflowApplication, type WorkflowDraft, type WorkflowValidationResult, type WorkflowPreviewResult
} from '@/api/workflowDesigner'

type NodeKind = 'start' | 'approval' | 'exclusiveGateway' | 'parallelGateway' | 'cc' | 'serviceTask' | 'timer' | 'end'
type GraphNode = { id: string; type: string; x: number; y: number; text?: string | { value: string; x: number; y: number }; properties?: Record<string, any> }
type GraphEdge = { id: string; type: string; sourceNodeId: string; targetNodeId: string; properties?: Record<string, any> }
type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] }
type SchemaNode = { key: string; type: NodeKind; name?: string; properties?: Record<string, any> }
type SchemaEdge = { key: string; source: string; target: string; rule?: Record<string, any>; isDefault?: boolean; priority?: number }

const route = useRoute()
const workspaceStore = useWorkspaceStore()
const flowContainer = ref<HTMLElement>()
let logicFlow: LogicFlow | null = null
const applications = ref<WorkflowApplication[]>([])
const applicationId = ref('')
const revision = ref(0)
const activeTab = ref('flow')
const loading = ref(false)
const loadError = ref(false)
const saving = ref(false)
const validating = ref(false)
const previewing = ref(false)
const creating = ref(false)
const createVisible = ref(false)
const validationVisible = ref(false)
const validation = ref<WorkflowValidationResult | null>(null)
const previewVisible = ref(false)
const preview = ref<WorkflowPreviewResult | null>(null)
const dirty = ref(false)
const roles = ref<RoleItem[]>([])
const formFields = ref<DesignerField[]>([])
const formEditable = ref(true)
const rawDraft = ref<WorkflowDraft | null>(null)
const selectedNodeId = ref('')
const selectedNodeKind = ref<NodeKind | ''>('')
const nodeName = ref('')
const approvalRoleId = ref('')
const newApplication = reactive({ applicationName: '', applicationCode: '', category: '' })
const currentApplication = computed(() => applications.value.find(item => item.id === applicationId.value))

const nodePalette: Array<{ kind: NodeKind; type: string; label: string }> = [
  { kind: 'start', type: 'circle', label: '开始' },
  { kind: 'approval', type: 'rect', label: '人工审批' },
  { kind: 'exclusiveGateway', type: 'diamond', label: '条件网关' },
  { kind: 'parallelGateway', type: 'diamond', label: '并行网关' },
  { kind: 'cc', type: 'rect', label: '抄送' },
  { kind: 'serviceTask', type: 'rect', label: '服务任务' },
  { kind: 'timer', type: 'circle', label: '定时器' },
  { kind: 'end', type: 'circle', label: '结束' }
]

const emptyGraph = () => ({
  nodes: [
    { id: 'start', type: 'circle', x: 180, y: 230, text: '开始', properties: { kind: 'start' } },
    { id: 'end', type: 'circle', x: 500, y: 230, text: '结束', properties: { kind: 'end' } }
  ],
  edges: [{ id: 'start-end', type: 'polyline', sourceNodeId: 'start', targetNodeId: 'end' }]
})

function initFlow() {
  if (!flowContainer.value) return
  logicFlow = new LogicFlow({ container: flowContainer.value, grid: { size: 16, visible: true }, keyboard: { enabled: true } })
  logicFlow.setTheme({
    rect: { rx: 6, ry: 6, stroke: '#4f6eb1', fill: '#fff' },
    circle: { stroke: '#359777', fill: '#fff' },
    diamond: { stroke: '#bd8848', fill: '#fff' },
    polyline: { stroke: '#8795aa', strokeWidth: 2 }
  })
  logicFlow.on('node:click', ({ data }: { data: any }) => {
    selectedNodeId.value = data.id
    selectedNodeKind.value = data.properties?.kind || ''
    nodeName.value = typeof data.text === 'object' ? data.text?.value || '' : data.text || ''
    approvalRoleId.value = data.properties?.roleId || ''
  })
  logicFlow.on('blank:click', () => { selectedNodeId.value = '' })
  for (const event of ['node:add', 'node:delete', 'node:drop', 'edge:add', 'edge:delete', 'node:mousemove']) {
    logicFlow.on(event, () => { if (!loading.value) dirty.value = true })
  }
  logicFlow.render(emptyGraph())
  dirty.value = false
}

function startNodeDrag(item: { kind: NodeKind; type: string; label: string }) {
  logicFlow?.dnd.startDrag({ type: item.type, text: item.label, properties: { kind: item.kind } })
}

function updateNode() {
  if (!logicFlow || !selectedNodeId.value) return
  logicFlow.updateText(selectedNodeId.value, nodeName.value.trim() || selectedNodeKind.value)
  logicFlow.setProperties(selectedNodeId.value, { roleId: approvalRoleId.value || null })
  dirty.value = true
}

function removeSelectedNode() {
  if (!logicFlow || !selectedNodeId.value) return
  logicFlow.deleteNode(selectedNodeId.value)
  selectedNodeId.value = ''
  dirty.value = true
}

function handleTabChange() {
  if (activeTab.value === 'flow') nextTick(() => logicFlow?.fitView())
}

function readForm(draft: WorkflowDraft) {
  const dataFields = Array.isArray(draft.dataSchema.fields) ? draft.dataSchema.fields as any[] : []
  const components = Array.isArray(draft.formSchema.components) ? draft.formSchema.components as any[] : []
  const layout = Array.isArray(draft.uiSchema.layout) ? draft.uiSchema.layout as any[] : []
  const supported = ['text', 'textarea', 'number', 'currency', 'date', 'datetime', 'select', 'switch']
  formEditable.value = dataFields.length === components.length && components.length === layout.length &&
    layout.every(item => item.type === 'field' && components.some(component => component.id === item.componentId)) &&
    components.every(item => supported.includes(item.type) && dataFields.some(field => field.key === item.fieldKey))
  if (!formEditable.value) {
    formFields.value = []
    return
  }
  formFields.value = layout.map(item => {
    const component = components.find(candidate => candidate.id === item.componentId)
    const field = dataFields.find(candidate => candidate.key === component?.fieldKey)
    return {
      id: field?.id || crypto.randomUUID(), componentId: component?.id || crypto.randomUUID(),
      layoutId: item.id, key: field?.key || '', label: component?.label || '',
      dataType: field?.type || 'string', controlType: component?.type || 'text',
      placeholder: component?.placeholder || '', required: !!field?.required,
      span: item.span === 12 ? 12 : 24, options: Array.isArray(component?.options) ? component.options : []
    } satisfies DesignerField
  })
}

async function loadApplications(preferredId = '') {
  const result = await getWorkflowApplicationsApi(workspaceStore.currentCode)
  applications.value = result.items
  const requested = String(route.query.applicationId || '')
  const nextId = [preferredId, requested, applicationId.value, applications.value[0]?.id || '']
    .find(id => applications.value.some(item => item.id === id)) || ''
  if (nextId) await loadDraft(nextId)
  else applicationId.value = ''
}

async function switchApplication(nextId: string) {
  if (nextId !== applicationId.value) await loadDraft(nextId)
}

function graphFromSchema(draft: WorkflowDraft): GraphData {
  const nodes = Array.isArray(draft.flowSchema.nodes) ? draft.flowSchema.nodes as SchemaNode[] : []
  const edges = Array.isArray(draft.flowSchema.edges) ? draft.flowSchema.edges as SchemaEdge[] : []
  if (!nodes.length) return emptyGraph()
  return {
    nodes: nodes.map((node, index) => {
      const kind = node.type
      const type = nodePalette.find(item => item.kind === kind)?.type || 'rect'
      return { id: node.key, type, x: 180 + index * 180, y: 230, text: node.name || node.key,
        properties: { ...(node.properties || {}), kind } }
    }),
    edges: edges.map(edge => ({ id: edge.key, type: 'polyline', sourceNodeId: edge.source,
      targetNodeId: edge.target, properties: { rule: edge.rule || {}, isDefault: edge.isDefault, priority: edge.priority } }))
  }
}

async function loadDraft(nextId: string) {
  if (!nextId || !logicFlow) return
  if (dirty.value) {
    try {
      await ElMessageBox.confirm('当前设计尚未保存，切换应用会丢失本次修改。', '切换应用', { type: 'warning' })
    } catch { return }
  }
  loading.value = true
  loadError.value = false
  try {
    const draft = await getWorkflowDraftApi(nextId)
    applicationId.value = nextId
    rawDraft.value = draft
    revision.value = draft.revision
    readForm(draft)
    const graph = draft.designerData.graphData as GraphData | undefined
    const schemaNodes = Array.isArray(draft.flowSchema.nodes) ? draft.flowSchema.nodes as SchemaNode[] : []
    const matchesSchema = graph?.nodes?.length === schemaNodes.length &&
      graph?.nodes?.every(node => schemaNodes.some(schemaNode => schemaNode.key === node.id))
    logicFlow.render(matchesSchema && graph ? graph : graphFromSchema(draft))
    selectedNodeId.value = ''
    dirty.value = schemaNodes.length === 0
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

function buildDraft() {
  const graph = logicFlow?.getGraphData() as GraphData | undefined
  if (!graph) throw new Error('流程画布尚未就绪')
  const nodes = (graph.nodes || []).map(node => ({
    key: node.id, type: (node.properties?.kind as string) || node.type,
    name: typeof node.text === 'object' ? node.text?.value || node.id : node.text || node.id,
    properties: node.properties || {}
  }))
  const edges = (graph.edges || []).map(edge => ({
    key: edge.id, source: edge.sourceNodeId, target: edge.targetNodeId,
    rule: edge.properties?.rule || {}, isDefault: !!edge.properties?.isDefault,
    priority: edge.properties?.priority || 0
  }))
  const fields = formFields.value
  const originalFields = Array.isArray(rawDraft.value?.dataSchema.fields) ? rawDraft.value.dataSchema.fields as Record<string, any>[] : []
  const originalComponents = Array.isArray(rawDraft.value?.formSchema.components) ? rawDraft.value.formSchema.components as Record<string, any>[] : []
  const originalLayout = Array.isArray(rawDraft.value?.uiSchema.layout) ? rawDraft.value.uiSchema.layout as Record<string, any>[] : []
  const dataSchema = formEditable.value && currentApplication.value?.applicationType === 'dynamic'
    ? { ...(rawDraft.value?.dataSchema || {}), fields: fields.map(field => ({
        ...originalFields.find(item => item.id === field.id),
        id: field.id, key: field.key.trim(), type: field.dataType, required: field.required
      })) }
    : rawDraft.value?.dataSchema || {}
  const formSchema = formEditable.value && currentApplication.value?.applicationType === 'dynamic'
    ? { ...(rawDraft.value?.formSchema || {}), components: fields.map(field => ({
        ...originalComponents.find(item => item.id === field.componentId),
        id: field.componentId, fieldKey: field.key.trim(), type: field.controlType,
        label: field.label.trim(), placeholder: field.placeholder,
        ...(field.controlType === 'select' ? { dataSource: 'static', options: field.options } : {})
      })) }
    : rawDraft.value?.formSchema || {}
  const uiSchema = formEditable.value && currentApplication.value?.applicationType === 'dynamic'
    ? { ...(rawDraft.value?.uiSchema || {}), layout: fields.map(field => ({
        ...originalLayout.find(item => item.id === field.layoutId),
        id: field.layoutId, type: 'field', componentId: field.componentId, span: field.span
      })) }
    : rawDraft.value?.uiSchema || {}
  return {
    expectedRevision: revision.value,
    designerData: { ...(rawDraft.value?.designerData || {}), graphData: graph },
    dataSchema, formSchema, uiSchema,
    ruleSchema: rawDraft.value?.ruleSchema || { rules: [] },
    flowSchema: { nodes, edges },
    settings: rawDraft.value?.settings || {}
  }
}

async function saveDraft(): Promise<boolean> {
  if (!applicationId.value || saving.value) return false
  if (formEditable.value && currentApplication.value?.applicationType === 'dynamic') {
    const keys = formFields.value.map(field => field.key.trim())
    if (keys.some(key => !/^[A-Za-z][A-Za-z0-9_]*$/.test(key)) || new Set(keys).size !== keys.length) {
      ElMessage.warning('字段 key 必须以字母开头、只含字母数字下划线且不能重复')
      activeTab.value = 'form'
      return false
    }
  }
  saving.value = true
  try {
    revision.value = await saveWorkflowDraftApi(applicationId.value, buildDraft())
    dirty.value = false
    ElMessage.success('草稿已保存')
    return true
  } catch { return false }
  finally { saving.value = false }
}

async function validateDraft() {
  if (!applicationId.value) return
  validating.value = true
  try {
    if (dirty.value && !(await saveDraft())) return
    validation.value = await validateWorkflowDraftApi(applicationId.value, revision.value)
    validationVisible.value = true
  } finally { validating.value = false }
}

async function previewDraft() {
  if (!applicationId.value) return
  previewing.value = true
  try {
    if (dirty.value && !(await saveDraft())) return
    preview.value = await previewWorkflowDraftApi(applicationId.value, revision.value)
    previewVisible.value = true
  } finally { previewing.value = false }
}

async function createApplication() {
  if (creating.value) return
  if (!workspaceStore.currentCode || !newApplication.applicationName.trim() ||
      !newApplication.applicationCode.trim() || !newApplication.category.trim()) {
    ElMessage.warning('请填写应用名称、编码和分类')
    return
  }
  if (dirty.value) {
    try {
      await ElMessageBox.confirm('当前设计尚未保存，创建并打开新应用会丢失本次修改。', '创建工作流应用', {
        type: 'warning', confirmButtonText: '继续创建', cancelButtonText: '返回保存'
      })
    } catch { return }
  }
  creating.value = true
  try {
    const id = await createWorkflowApplicationApi({
      ...newApplication, businessSystemCode: workspaceStore.currentCode,
      applicationType: 'dynamic', enabled: true
    })
    createVisible.value = false
    dirty.value = false
    await loadApplications(id)
    ElMessage.success('应用已创建')
  } finally { creating.value = false }
}

async function reload() {
  loadError.value = false
  await loadApplications()
}

watch(formFields, () => { if (!loading.value) dirty.value = true }, { deep: true })

onBeforeRouteLeave(async () => {
  if (!dirty.value && !saving.value) return true
  try {
    await ElMessageBox.confirm('当前工作流设计尚未保存，离开页面会丢失本次修改。', '离开工作流建模', {
      type: 'warning', confirmButtonText: '离开页面', cancelButtonText: '继续编辑'
    })
    return true
  } catch {
    return false
  }
})

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value && !saving.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(async () => {
  window.addEventListener('beforeunload', warnBeforeUnload)
  loading.value = true
  await nextTick()
  initFlow()
  try {
    await Promise.all([getWorkflowDesignerMetadataApi(), getRolesApi().then(items => { roles.value = items })])
    if (workspaceStore.currentCode) await loadApplications()
  } catch { loadError.value = true }
  finally { loading.value = false }
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload)
  logicFlow?.destroy()
  logicFlow = null
})
</script>

<style scoped lang="scss">
.designer-page { min-width: 0; }
.header-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.header-actions :deep(.el-button + .el-button) { margin-left: 0; }
.workspace { background: var(--el-bg-color); border: 1px solid var(--el-border-color-light); border-radius: var(--pems-radius); }
.application-line { display: flex; align-items: center; gap: 12px; padding: 14px 18px 0; font-size: 13px; }
.application-line code { color: var(--el-text-color-secondary); }
.application-line span { margin-left: auto; color: var(--el-text-color-secondary); }
.designer-tabs { padding: 0 18px; }
.flow-workspace { display: grid; grid-template-columns: 190px minmax(300px, 1fr) 240px; min-height: 560px; border-top: 1px solid var(--el-border-color-light); }
.node-palette, .node-inspector { padding: 16px; }
.node-palette { border-right: 1px solid var(--el-border-color-light); }
.node-inspector { border-left: 1px solid var(--el-border-color-light); }
h3 { margin: 0 0 6px; font-size: 15px; }
.node-palette p, .inspector-hint, .palette-note { color: var(--el-text-color-secondary); font-size: 12px; }
.node-item { display: flex; align-items: center; gap: 10px; width: 100%; margin: 8px 0; padding: 10px; border: 1px solid var(--el-border-color); border-radius: var(--pems-radius); background: var(--el-bg-color); color: var(--el-text-color-primary); cursor: grab; }
.node-item:hover { border-color: var(--el-color-primary); }
.node-shape { display: block; width: 20px; height: 20px; border: 2px solid var(--el-color-primary); border-radius: 3px; }
.node-shape.start, .node-shape.end { border-radius: 50%; }
.node-shape.exclusiveGateway { transform: rotate(45deg) scale(.75); }
.palette-note { margin-top: 20px; line-height: 1.5; }
.flow-stage { min-width: 0; background: var(--el-fill-color-lighter); }
.canvas-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--el-border-color-light); background: var(--el-bg-color); font-size: 13px; font-weight: 600; }
.canvas-toolbar :deep(.el-button + .el-button) { margin-left: 4px; }
.flow-canvas { height: 510px; }
.inspector-empty { padding: 96px 8px; text-align: center; color: var(--el-text-color-secondary); font-size: 13px; }
.form-workspace { padding: 0 18px 18px; }
.form-workspace :deep(.el-alert) { margin-bottom: 12px; }
.validation-change { display: flex; gap: 12px; padding: 8px 0; font-size: 13px; border-top: 1px solid var(--el-border-color-light); }
.preview-note { color: var(--el-text-color-secondary); font-size: 12px; }
@media (max-width: 1080px) { .flow-workspace { grid-template-columns: 155px minmax(300px, 1fr); } .node-inspector { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--el-border-color-light); } }
</style>
