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
                <el-form-item label="节点名称"><el-input v-model="nodeName" @change="applyNodeConfig" /></el-form-item>
                <el-form-item label="节点类型"><el-input :model-value="selectedNodeKind" disabled /></el-form-item>

                <template v-if="selectedNodeKind === 'approval'">
                  <el-form-item label="审批人类型">
                    <el-select v-model="approvalConfig.assigneeType" @change="applyNodeConfig">
                      <el-option label="按角色" value="role" />
                      <el-option label="指定成员" value="users" />
                    </el-select>
                  </el-form-item>
                  <el-form-item v-if="approvalConfig.assigneeType === 'role'" label="审批角色">
                    <el-select v-model="approvalConfig.roleId" clearable filterable placeholder="选择角色" @change="applyNodeConfig">
                      <el-option v-for="role in roles" :key="role.id" :label="role.name" :value="role.id" />
                    </el-select>
                  </el-form-item>
                  <el-form-item v-if="approvalConfig.assigneeType === 'users'" label="指定成员">
                    <el-select v-model="approvalConfig.userIds" multiple filterable remote
                      :remote-method="searchAssigneeUsers" :loading="assigneeSearching"
                      placeholder="输入账号或姓名搜索" @change="applyNodeConfig">
                      <el-option v-for="user in assigneeCandidates" :key="user.id" :label="assigneeLabel(user)" :value="user.id" />
                    </el-select>
                  </el-form-item>
                  <el-form-item label="多人审批方式">
                    <el-radio-group v-model="approvalConfig.approvalMode" @change="applyNodeConfig">
                      <el-radio-button value="any">或签</el-radio-button>
                      <el-radio-button value="all">会签</el-radio-button>
                    </el-radio-group>
                  </el-form-item>
                  <p class="inspector-hint">一期运行时支持按角色/指定成员，以及或签/会签。主管、表单联系人、依次审批、为空策略和超时处理在运行时接入后再开放。</p>
                </template>

                <template v-if="selectedNodeKind === 'cc'">
                  <el-alert title="抄送节点运行时尚未开放，新流程暂不提供新增入口。已有草稿节点会继续保留，不会在保存时丢失。" type="warning" :closable="false" show-icon />
                </template>

                <p class="inspector-hint">当前只开放与 Core 运行时一致的配置项。</p>
              </el-form>
            </template>

            <template v-else-if="selectedEdgeId">
              <h3>连线属性</h3>
              <el-form label-position="top" size="small">
                <template v-if="selectedEdgeFromGateway">
                  <el-alert v-if="!edgeRuleEditable" title="当前连线使用了高级规则表达式，本面板只读保留；一期简单模式仅编辑 AND 条件组。" type="warning" :closable="false" show-icon />
                  <div class="condition-list">
                    <div v-for="(rule, index) in edgeConditions" :key="index" class="condition-row">
                      <el-select v-model="rule.fieldKey" :disabled="edgeIsDefault || !edgeRuleEditable" placeholder="表单字段" filterable @change="normalizeConditionOperator(rule); applyEdgeConfig()">
                        <el-option v-for="field in conditionFields" :key="field.key" :label="`${field.label}（${field.key}）`" :value="field.key" />
                      </el-select>
                      <el-select v-model="rule.op" :disabled="edgeIsDefault || !edgeRuleEditable" style="width: 100px" @change="applyEdgeConfig">
                        <el-option v-for="op in operatorsFor(rule.fieldKey)" :key="op.value" :label="op.label" :value="op.value" />
                      </el-select>
                      <el-select v-if="optionsFor(rule.fieldKey).length" v-model="rule.value" :disabled="edgeIsDefault || !edgeRuleEditable" placeholder="值" filterable allow-create @change="applyEdgeConfig">
                        <el-option v-for="opt in optionsFor(rule.fieldKey)" :key="opt" :label="opt" :value="opt" />
                      </el-select>
                      <el-input-number v-else-if="isNumericField(rule.fieldKey)" :disabled="edgeIsDefault || !edgeRuleEditable" :model-value="typeof rule.value === 'number' ? rule.value : undefined" controls-position="right" style="width: 100%" @update:model-value="rule.value = $event ?? ''" @change="applyEdgeConfig" />
                      <el-date-picker v-else-if="isDateField(rule.fieldKey)" v-model="rule.value" :disabled="edgeIsDefault || !edgeRuleEditable" type="datetime" value-format="YYYY-MM-DDTHH:mm:ssZ" placeholder="选择日期时间" style="width: 100%" @change="applyEdgeConfig" />
                      <el-input v-else v-model="rule.value" :disabled="edgeIsDefault || !edgeRuleEditable" placeholder="值" @change="applyEdgeConfig" />
                      <el-button type="danger" link :disabled="edgeIsDefault || !edgeRuleEditable" @click="removeCondition(index)">删除</el-button>
                    </div>
                  </div>
                  <div class="condition-actions">
                    <span>多个条件按 AND 同时满足</span>
                    <el-button size="small" :disabled="edgeIsDefault || !edgeRuleEditable || !conditionFields.length" @click="addCondition">添加条件</el-button>
                  </div>
                  <el-form-item label="优先级（数字越小越先匹配）" style="margin-top: 12px">
                    <el-input-number v-model="edgePriority" :disabled="edgeIsDefault" :min="1" :max="99" controls-position="right" @change="applyEdgeConfig" />
                  </el-form-item>
                  <el-form-item label="兜底分支（其余情况走此线）">
                    <el-switch v-model="edgeIsDefault" @change="toggleEdgeDefault" />
                  </el-form-item>
                </template>
                <p v-else class="inspector-hint">仅条件网关的出线支持条件规则。</p>
                <el-button size="small" type="primary" plain @click="insertApprovalOnEdge">在此连线插入审批节点</el-button>
              </el-form>
            </template>

            <div v-else class="inspector-empty">点击流程节点或连线查看属性</div>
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
import { getRolesApi, getUsersApi, type RoleItem } from '@/api/system'
import { useWorkspaceStore } from '@/stores/workspace'
import FormDesigner, { type DesignerField } from './FormDesigner.vue'
import {
  createWorkflowApplicationApi, getWorkflowApplicationsApi, getWorkflowDesignerMetadataApi, lookupWorkflowUsersApi,
  getWorkflowDraftApi, saveWorkflowDraftApi, validateWorkflowDraftApi, previewWorkflowDraftApi,
  type WorkflowApplication, type WorkflowDraft, type WorkflowValidationResult, type WorkflowPreviewResult
} from '@/api/workflowDesigner'

type NodeKind = 'start' | 'approval' | 'exclusiveGateway' | 'parallelGateway' | 'cc' | 'serviceTask' | 'timer' | 'end'
type GraphNode = { id: string; type: string; x: number; y: number; text?: string | { value: string; x: number; y: number }; properties?: Record<string, any> }
type GraphEdge = { id: string; type: string; sourceNodeId: string; targetNodeId: string; properties?: Record<string, any> }
type GraphData = { nodes: GraphNode[]; edges: GraphEdge[] }
type SchemaNode = { key: string; type: NodeKind; name?: string; properties?: Record<string, any> }
type SchemaEdge = { key: string; source: string; target: string; rule?: Record<string, any>; isDefault?: boolean; priority?: number }
type AssigneeCandidate = { id: string; account: string; name: string; state: number | null }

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
const selectedEdgeId = ref('')
const selectedEdgeFromGateway = ref(false)
const edgeConditions = ref<Array<{ fieldKey: string; op: string; value: string | number }>>([])
const edgeIsDefault = ref(false)
const edgePriority = ref(1)
const assigneeCandidates = ref<AssigneeCandidate[]>([])
const assigneeSearching = ref(false)
const approvalConfig = reactive({ assigneeType: 'role', roleId: '', userIds: [] as string[], approvalMode: 'any' })
const newApplication = reactive({ applicationName: '', applicationCode: '', category: '' })
const currentApplication = computed(() => applications.value.find(item => item.id === applicationId.value))

const nodePalette: Array<{ kind: NodeKind; type: string; label: string }> = [
  { kind: 'start', type: 'circle', label: '开始' },
  { kind: 'approval', type: 'rect', label: '人工审批' },
  { kind: 'exclusiveGateway', type: 'diamond', label: '条件网关' },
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
    selectedEdgeId.value = ''
    selectedNodeId.value = data.id
    selectedNodeKind.value = data.properties?.kind || ''
    nodeName.value = typeof data.text === 'object' ? data.text?.value || '' : data.text || ''
    loadNodeConfig(data.properties || {})
  })
  logicFlow.on('edge:click', ({ data }: { data: any }) => {
    selectedNodeId.value = ''
    selectedEdgeId.value = data.id
    loadEdgeConfig(data)
  })
  logicFlow.on('blank:click', () => {
    selectedNodeId.value = ''
    selectedEdgeId.value = ''
    assigneeLookupToken++
  })
  for (const event of ['node:add', 'node:delete', 'node:drop', 'edge:add', 'edge:delete']) {
    logicFlow.on(event, () => { if (!loading.value) dirty.value = true })
  }
  logicFlow.render(emptyGraph())
  dirty.value = false
}

function startNodeDrag(item: { kind: NodeKind; type: string; label: string }) {
  logicFlow?.dnd.startDrag({ type: item.type, text: item.label, properties: { kind: item.kind } })
}

// —— 节点属性：审批人 / 抄送配置（写入 node.properties，随草稿进入 flowSchema） ——
function loadNodeConfig(properties: Record<string, any>) {
  const lookupToken = ++assigneeLookupToken
  approvalConfig.assigneeType = properties.assigneeType === 'users' ? 'users' : 'role'
  approvalConfig.roleId = properties.roleId || ''
  approvalConfig.userIds = Array.isArray(properties.userIds) ? properties.userIds : []
  approvalConfig.approvalMode = properties.approvalMode === 'all' || properties.multiInstance === 'all' ? 'all' : 'any'
  assigneeCandidates.value = []
  if (approvalConfig.userIds.length) void hydrateAssigneeUsers(approvalConfig.userIds, lookupToken)
}

function applyNodeConfig() {
  if (!logicFlow || !selectedNodeId.value) return
  const nodeKind = selectedNodeKind.value
  if (nodeName.value.trim()) logicFlow.updateText(selectedNodeId.value, nodeName.value.trim())
  if (nodeKind === 'approval') {
    logicFlow.setProperties(selectedNodeId.value, {
      roleId: approvalConfig.assigneeType === 'role' ? approvalConfig.roleId || null : null,
      assigneeType: approvalConfig.assigneeType,
      userIds: approvalConfig.assigneeType === 'users' ? approvalConfig.userIds : [],
      approvalMode: approvalConfig.approvalMode
    })
  }
  dirty.value = true
}

let assigneeSearchToken = 0
let assigneeLookupToken = 0
async function searchAssigneeUsers(keyword?: string) {
  const tokenValue = ++assigneeSearchToken
  assigneeSearching.value = true
  try {
    const result = await getUsersApi({ pageIndex: 1, pageSize: 20, keyword: keyword?.trim() || undefined })
    if (tokenValue === assigneeSearchToken) {
      mergeAssigneeCandidates(result.items.map(user => ({
        id: user.id,
        account: user.account,
        name: user.name,
        state: user.state
      })))
    }
  } catch {
    // 搜索失败保留已有候选
  } finally {
    if (tokenValue === assigneeSearchToken) assigneeSearching.value = false
  }
}

/** 远程搜索与批量回显共享候选，切换搜索词后仍保留已选成员。 */
function mergeAssigneeCandidates(items: AssigneeCandidate[]) {
  const known = new Set(assigneeCandidates.value.map(user => user.id))
  assigneeCandidates.value = [...assigneeCandidates.value, ...items.filter(user => !known.has(user.id))]
}

async function hydrateAssigneeUsers(userIds: string[], lookupToken: number) {
  try {
    const users = await lookupWorkflowUsersApi(userIds)
    if (lookupToken !== assigneeLookupToken) return
    mergeAssigneeCandidates(users.map(user => ({
      id: user.id,
      account: '',
      name: user.name ?? '用户已删除或不存在',
      state: user.state ?? null
    })))
  } catch {
    // 批量回显失败不清空草稿中的 userIds，仍可继续编辑。
  }
}

function assigneeLabel(user: AssigneeCandidate) {
  if (user.state === null) return user.name
  const stateText = user.state === 0 ? '（已停用）' : ''
  return user.account ? `${user.name}（${user.account}）${stateText}` : `${user.name}${stateText}`
}
const NUMERIC_FIELDS = new Set(['number', 'currency'])
const DATE_FIELDS = new Set(['date', 'datetime'])
// —— 连线属性：条件规则 / 优先级 / 兜底 + 插入节点 ——
const CONDITION_OPS: Array<{ value: string; label: string; ordered?: boolean; text?: boolean }> = [
  { value: 'eq', label: '等于' },
  { value: 'ne', label: '不等于' },
  { value: 'gt', label: '大于', ordered: true },
  { value: 'gte', label: '大于等于', ordered: true },
  { value: 'lt', label: '小于', ordered: true },
  { value: 'lte', label: '小于等于', ordered: true },
  { value: 'contains', label: '包含', text: true }
]

const conditionFields = computed(() => formFields.value.filter(field => field.key))
const selectedEdgeModel = ref<any>(null)
const edgeRuleEditable = ref(true)

function fieldByKey(fieldKey: string) {
  return formFields.value.find(field => field.key === fieldKey)
}

function operatorsFor(fieldKey: string) {
  const field = fieldByKey(fieldKey)
  const numeric = !!field && NUMERIC_FIELDS.has(field.dataType)
  const ordered = numeric || !!field && DATE_FIELDS.has(field.dataType)
  const text = !!field && !numeric && !DATE_FIELDS.has(field.dataType) && field.dataType !== 'boolean'
  return CONDITION_OPS.filter(op => (!op.ordered || ordered) && (!op.text || text))
}

function isNumericField(fieldKey: string) {
  const field = fieldByKey(fieldKey)
  return !!field && NUMERIC_FIELDS.has(field.dataType)
}

function isDateField(fieldKey: string) {
  const field = fieldByKey(fieldKey)
  return !!field && DATE_FIELDS.has(field.dataType)
}

function optionsFor(fieldKey: string): string[] {
  const field = fieldByKey(fieldKey)
  return field && field.controlType === 'select' && Array.isArray(field.options) ? field.options.map(String) : []
}

function normalizeConditionOperator(condition: { fieldKey: string; op: string; value: string | number }) {
  const operators = operatorsFor(condition.fieldKey)
  if (!operators.some(item => item.value === condition.op)) condition.op = operators[0]?.value || 'eq'
}

function loadEdgeConfig(data: any) {
  selectedEdgeModel.value = data
  const sourceKind = logicFlow?.getNodeModelById(data.sourceNodeId)?.properties?.kind
  selectedEdgeFromGateway.value = sourceKind === 'exclusiveGateway'
  const rule = data.properties?.rule || {}
  const parsed = parseSimpleRule(rule)
  edgeRuleEditable.value = parsed !== null
  edgeConditions.value = parsed || []
  edgeIsDefault.value = !!data.properties?.isDefault
  edgePriority.value = Number(data.properties?.priority) || 1
}

function applyEdgeConfig() {
  if (!logicFlow || !selectedEdgeId.value) return
  const rule = edgeIsDefault.value
    ? {}
    : edgeRuleEditable.value ? buildSimpleRule(edgeConditions.value) : selectedEdgeModel.value?.properties?.rule || {}
  logicFlow.setProperties(selectedEdgeId.value, { rule, isDefault: edgeIsDefault.value, priority: edgePriority.value })
  if (selectedEdgeModel.value) {
    selectedEdgeModel.value.properties = { ...(selectedEdgeModel.value.properties || {}), rule, isDefault: edgeIsDefault.value, priority: edgePriority.value }
  }
  dirty.value = true
}

function buildSimpleRule(conditions: Array<{ fieldKey: string; op: string; value: string | number }>) {
  const children = conditions.filter(item => item.fieldKey).map(item => ({
    type: 'condition', left: `form.${item.fieldKey}`, operator: item.op,
    right: { type: 'literal', value: item.value }
  }))
  if (children.length === 0) return {}
  if (children.length === 1) return children[0]
  return { type: 'group', logic: 'and', children }
}

function parseSimpleRule(rule: any): Array<{ fieldKey: string; op: string; value: string | number }> | null {
  if (!rule || Object.keys(rule).length === 0) return []
  if (Array.isArray(rule.conditions)) {
    return rule.conditions.map((item: any) => ({
      fieldKey: String(item.fieldKey || ''), op: normalizeRuleOperator(String(item.op || 'eq')), value: item.value ?? ''
    }))
  }
  const nodes = rule.type === 'group' && rule.logic === 'and' && Array.isArray(rule.children)
    ? rule.children
    : rule.type === 'condition' ? [rule] : null
  if (!nodes || nodes.some((item: any) => item?.type !== 'condition' || typeof item.left !== 'string' || !item.left.startsWith('form.') || item.right?.type !== 'literal')) return null
  return nodes.map((item: any) => ({
    fieldKey: item.left.slice(5), op: normalizeRuleOperator(String(item.operator || 'eq')), value: item.right?.value ?? ''
  }))
}

function normalizeRuleOperator(op: string) {
  if (op === 'ge') return 'gte'
  if (op === 'le') return 'lte'
  return op
}

function normalizeRuleForDraft(rule: any) {
  const parsed = parseSimpleRule(rule)
  return parsed === null ? rule || {} : buildSimpleRule(parsed)
}

function toggleEdgeDefault() {
  if (edgeIsDefault.value) {
    edgeConditions.value = []
    edgeRuleEditable.value = true
  }
  applyEdgeConfig()
}

function addCondition() {
  edgeConditions.value.push({ fieldKey: conditionFields.value[0]?.key || '', op: 'eq', value: '' })
  applyEdgeConfig()
}

function removeCondition(index: number) {
  edgeConditions.value.splice(index, 1)
  applyEdgeConfig()
}

/** 在选中连线中点插入审批节点并重连两端（钉钉风格的"+"插入） */
function insertApprovalOnEdge() {
  if (!logicFlow || !selectedEdgeModel.value) return
  const currentModel = logicFlow.getEdgeModelById(selectedEdgeId.value)
  const edge = currentModel?.getData?.() || selectedEdgeModel.value
  const points = Array.isArray(edge.pointsList) && edge.pointsList.length
    ? edge.pointsList
    : [{ x: edge.startPoint?.x ?? 0, y: edge.startPoint?.y ?? 0 }, { x: edge.endPoint?.x ?? 0, y: edge.endPoint?.y ?? 0 }]
  const mid = points[Math.floor((points.length - 1) / 2)]
  const next = points[Math.ceil((points.length - 1) / 2)] || mid
  const newNodeId = `approval_${crypto.randomUUID().slice(0, 8)}`
  logicFlow.addNode({ id: newNodeId, type: 'rect', x: (mid.x + next.x) / 2, y: (mid.y + next.y) / 2,
    text: '人工审批', properties: { kind: 'approval', assigneeType: 'role', approvalMode: 'any' } })
  logicFlow.deleteEdge(edge.id)
  logicFlow.addEdge({
    id: `edge_${crypto.randomUUID().slice(0, 8)}`, type: 'polyline',
    sourceNodeId: edge.sourceNodeId, targetNodeId: newNodeId,
    properties: { rule: edge.properties?.rule || {}, isDefault: edge.properties?.isDefault, priority: edge.properties?.priority }
  })
  logicFlow.addEdge({ id: `edge_${crypto.randomUUID().slice(0, 8)}`, type: 'polyline', sourceNodeId: newNodeId, targetNodeId: edge.targetNodeId })
  selectedNodeId.value = newNodeId
  selectedNodeKind.value = 'approval'
  selectedEdgeId.value = ''
  selectedEdgeModel.value = null
  nodeName.value = '人工审批'

  loadNodeConfig({})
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
    rule: normalizeRuleForDraft(edge.properties?.rule), isDefault: !!edge.properties?.isDefault,
    priority: edge.properties?.priority ?? 1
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
  if (!validateRuntimeReadyGraph()) return
  validating.value = true
  try {
    if (dirty.value && !(await saveDraft())) return
    validation.value = await validateWorkflowDraftApi(applicationId.value, revision.value)
    validationVisible.value = true
  } finally { validating.value = false }
}

function validateRuntimeReadyGraph() {
  const graph = logicFlow?.getGraphData() as GraphData | undefined
  if (!graph) return false

  const unsupported = graph.nodes.filter(node => ['parallelGateway', 'cc', 'serviceTask', 'timer'].includes(String(node.properties?.kind || '')))
  if (unsupported.length) {
    ElMessage.warning('当前草稿包含一期运行时尚未开放的节点，请先移除并行、抄送、服务任务或定时器节点')
    activeTab.value = 'flow'
    return false
  }

  for (const node of graph.nodes.filter(item => item.properties?.kind === 'approval')) {
    const properties = node.properties || {}
    if (properties.assigneeType === 'users' && (!Array.isArray(properties.userIds) || properties.userIds.length === 0)) {
      ElMessage.warning('人工审批节点必须至少选择一名审批人')
      activeTab.value = 'flow'
      return false
    }
    if (properties.assigneeType !== 'users' && !properties.roleId) {
      ElMessage.warning('人工审批节点必须选择审批角色')
      activeTab.value = 'flow'
      return false
    }
  }

  for (const gateway of graph.nodes.filter(item => item.properties?.kind === 'exclusiveGateway')) {
    const outgoing = graph.edges.filter(edge => edge.sourceNodeId === gateway.id)
    const defaults = outgoing.filter(edge => !!edge.properties?.isDefault)
    if (defaults.length !== 1) {
      ElMessage.warning('每个条件网关必须且只能配置一条兜底分支')
      activeTab.value = 'flow'
      return false
    }
    const priorities = outgoing.filter(edge => !edge.properties?.isDefault).map(edge => Number(edge.properties?.priority) || 1)
    if (new Set(priorities).size !== priorities.length) {
      ElMessage.warning('同一条件网关的普通分支优先级不能重复')
      activeTab.value = 'flow'
      return false
    }
    if (outgoing.some(edge => !edge.properties?.isDefault && Object.keys(edge.properties?.rule || {}).length === 0)) {
      ElMessage.warning('条件网关的普通分支必须配置至少一个条件')
      activeTab.value = 'flow'
      return false
    }
  }
  return true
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
  assigneeLookupToken++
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
.flow-workspace { display: grid; grid-template-columns: 190px minmax(300px, 1fr) 280px; min-height: 560px; border-top: 1px solid var(--el-border-color-light); }
.condition-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 8px; }
.condition-row { display: flex; flex-direction: column; gap: 4px; padding: 8px; border: 1px solid var(--el-border-color-lighter); border-radius: var(--pems-radius-sm, 4px); }
.condition-row .el-button { align-self: flex-end; }
.condition-actions { display: flex; align-items: center; justify-content: space-between; gap: 8px; color: var(--el-text-color-secondary); font-size: 12px; }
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
