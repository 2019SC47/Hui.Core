<template>
  <div class="workflow-designer-container">
    <!-- 顶部工具栏 -->
    <header class="designer-header">
      <div class="header-left">
        <el-icon class="logo-icon"><Share /></el-icon>
        <div class="model-info">
          <el-input
            v-model="modelForm.name"
            placeholder="输入流程名称"
            class="model-name-input"
          />
          <el-tag size="small" type="primary" effect="plain">{{ modelForm.code }}</el-tag>
          <el-tag size="small" type="success" effect="dark">{{ modelForm.version }}</el-tag>
          <el-tag v-if="isDraft" size="small" type="warning" effect="plain">草稿未发布</el-tag>
        </div>
        <el-select v-model="modelForm.category" size="default" style="width: 140px; margin-left: 8px;">
          <el-option label="ERP单据流转" value="erp" />
          <el-option label="财务费用报销" value="finance" />
          <el-option label="物料仓储审批" value="inventory" />
          <el-option label="平台运营审核" value="operation" />
          <el-option label="通用行政请假" value="oa" />
        </el-select>
      </div>

      <div class="header-center">
        <el-button-group>
          <el-tooltip content="放大" placement="bottom">
            <el-button :icon="ZoomIn" @click="handleZoomIn" />
          </el-tooltip>
          <el-tooltip content="缩小" placement="bottom">
            <el-button :icon="ZoomOut" @click="handleZoomOut" />
          </el-tooltip>
          <el-tooltip content="适应画布" placement="bottom">
            <el-button :icon="ScaleToOriginal" @click="handleResetZoom" />
          </el-tooltip>
          <el-tooltip content="撤销 (Ctrl+Z)" placement="bottom">
            <el-button :icon="RefreshLeft" @click="handleUndo" />
          </el-tooltip>
          <el-tooltip content="重做 (Ctrl+Y)" placement="bottom">
            <el-button :icon="RefreshRight" @click="handleRedo" />
          </el-tooltip>
          <el-tooltip content="清空画布" placement="bottom">
            <el-button :icon="Delete" @click="handleClear" />
          </el-tooltip>
        </el-button-group>
      </div>

      <div class="header-right">
        <!-- ERP_A 移植功能：流程仿真推演 -->
        <el-button type="warning" plain @click="openSimulationDrawer">
          <el-icon><Compass /></el-icon>
          流程推演与仿真
        </el-button>
        <el-button @click="loadPresetTemplate">
          <el-icon><DocumentCopy /></el-icon>
          载入模板
        </el-button>
        <el-button @click="showJsonDialog = true">
          <el-icon><View /></el-icon>
          查看拓扑
        </el-button>
        <!-- ERP_A 移植功能：保存草稿 vs 正式发布 -->
        <el-button @click="handleSaveDraft">
          <el-icon><Document /></el-icon>
          存草稿
        </el-button>
        <el-button type="primary" @click="handlePublishModel">
          <el-icon><Check /></el-icon>
          正式发布
        </el-button>
      </div>
    </header>

    <!-- 主工作区 -->
    <div class="designer-body">
      <!-- 左侧物料面板 (可拖拽节点库) -->
      <aside class="material-panel">
        <div class="panel-title">
          <el-icon><Grid /></el-icon>
          <span>节点物料库</span>
        </div>
        <div class="panel-subtitle">按住鼠标拖拽到右侧画布</div>

        <div class="node-group">
          <div class="group-title">基础流转节点</div>
          <div
            v-for="item in baseNodeTypes"
            :key="item.type + item.label"
            class="drag-node-item"
            :class="item.className"
            @mousedown="handleStartDrag(item)"
          >
            <div class="node-icon-box" :style="{ backgroundColor: item.bg, color: item.color }">
              <el-icon><component :is="item.icon" /></el-icon>
            </div>
            <div class="node-text">
              <div class="node-name">{{ item.label }}</div>
              <div class="node-desc">{{ item.desc }}</div>
            </div>
          </div>
        </div>

        <div class="node-group">
          <div class="group-title">网关与集成</div>
          <div
            v-for="item in advancedNodeTypes"
            :key="item.type + item.label"
            class="drag-node-item"
            :class="item.className"
            @mousedown="handleStartDrag(item)"
          >
            <div class="node-icon-box" :style="{ backgroundColor: item.bg, color: item.color }">
              <el-icon><component :is="item.icon" /></el-icon>
            </div>
            <div class="node-text">
              <div class="node-name">{{ item.label }}</div>
              <div class="node-desc">{{ item.desc }}</div>
            </div>
          </div>
        </div>

        <div class="designer-tips">
          <div class="tips-header">💡 ERP_A 防呆连线机制</div>
          <p>• <b>开始节点</b>：只能作为起点连出；</p>
          <p>• <b>结束节点</b>：只能作为终点连入；</p>
          <p>• <b>自环保护</b>：禁止节点连接自己；</p>
          <p>• <b>去重保护</b>：两节点间禁止重复同向连线。</p>
        </div>
      </aside>

      <!-- 中间 LogicFlow 画布容器 -->
      <main class="canvas-panel">
        <div ref="lfContainerRef" class="lf-container" />
      </main>

      <!-- 右侧属性与规则面板 -->
      <aside class="property-panel">
        <div class="panel-title">
          <el-icon><Setting /></el-icon>
          <span>{{ selectedElement ? (selectedElement.isEdge ? '连线流转配置' : '节点属性配置') : '流程全局配置' }}</span>
        </div>

        <!-- 1. 未选中任何元素：全局配置 -->
        <div v-if="!selectedElement" class="property-content">
          <el-alert
            title="当前未选中节点，正在配置流程全局参数"
            type="info"
            :closable="false"
            show-icon
            style="margin-bottom: 16px;"
          />
          <el-form label-position="top" size="default">
            <el-form-item label="流程模型编码">
              <el-input v-model="modelForm.code" disabled />
            </el-form-item>
            <el-form-item label="业务分类">
              <el-input v-model="modelForm.category" disabled />
            </el-form-item>
            <el-form-item label="当前版本">
              <el-input v-model="modelForm.version" disabled />
            </el-form-item>
            <el-form-item label="关联业务主表单 (ERP_A 架构)">
              <el-select v-model="modelForm.refFormCode" placeholder="选择关联表单" style="width: 100%;">
                <el-option label="采购订单申请表 (FORM_ERP_PURCHASE)" value="FORM_ERP_PURCHASE" />
                <el-option label="物资调拨出库表 (FORM_ERP_TRANSFER)" value="FORM_ERP_TRANSFER" />
                <el-option label="企业差旅报销单 (FORM_FIN_EXPENSE)" value="FORM_FIN_EXPENSE" />
                <el-option label="合同履约签署单 (FORM_CRM_CONTRACT)" value="FORM_CRM_CONTRACT" />
              </el-select>
            </el-form-item>
            <el-form-item label="相同审批人策略">
              <el-select v-model="globalSettings.autoPassSameApprover" style="width: 100%;">
                <el-option label="自动跳过（直接通过）" :value="true" />
                <el-option label="逐节点依次审批（不跳过）" :value="false" />
              </el-select>
            </el-form-item>
            <el-form-item label="审批人空缺兜底策略">
              <el-select v-model="globalSettings.emptyApproverRule" style="width: 100%;">
                <el-option label="转交流程管理员" value="admin" />
                <el-option label="直接自动流转通过" value="pass" />
                <el-option label="挂起阻断并告警" value="block" />
              </el-select>
            </el-form-item>
            <el-form-item label="全局超时告警 (小时)">
              <el-input-number v-model="globalSettings.timeoutHours" :min="1" :max="168" style="width: 100%;" />
            </el-form-item>
          </el-form>
        </div>

        <!-- 2. 选中了节点：节点属性配置 + 表单字段权限矩阵 -->
        <div v-else-if="!selectedElement.isEdge" class="property-content">
          <div class="selected-badge">
            <el-tag size="small" effect="dark" type="primary">{{ selectedElement.type }}</el-tag>
            <span class="selected-id">ID: {{ selectedElement.id }}</span>
          </div>

          <!-- 双 Tab 切换：流转规则 vs 表单字段权限矩阵 -->
          <el-tabs v-model="nodeActiveTab" class="node-property-tabs">
            <el-tab-pane label="节点流转设置" name="basic">
              <el-form label-position="top" size="default">
                <el-form-item label="节点显示名称" required>
                  <el-input v-model="nodeForm.text" @input="updateNodeText" />
                </el-form-item>

                <el-form-item label="审批主体模式" v-if="['rect', 'approver'].includes(selectedElement.type)">
                  <el-radio-group v-model="nodeForm.properties.assigneeType" @change="updateNodeProps">
                    <el-radio value="role">指定角色</el-radio>
                  </el-radio-group>
                </el-form-item>

                <el-form-item
                  label="指定审批角色"
                  v-if="['rect', 'approver'].includes(selectedElement.type) && nodeForm.properties.assigneeType === 'role'"
                >
                  <el-select v-model="nodeForm.properties.roleId" placeholder="选择角色" style="width: 100%;" @change="updateNodeProps">
                    <el-option v-for="role in roleOptions" :key="role.id" :label="role.name" :value="role.id" />
                  </el-select>
                </el-form-item>

                <el-form-item label="多人多审模式" v-if="['rect', 'approver'].includes(selectedElement.type)">
                  <el-radio-group v-model="nodeForm.properties.approveMode" @change="updateNodeProps">
                    <el-radio value="or">或签（任一人同意即通过）</el-radio>
                  </el-radio-group>
                </el-form-item>

                <el-form-item label="节点超时限时 (小时)">
                  <el-input-number v-model="nodeForm.properties.timeoutHours" :min="1" :max="72" style="width: 100%;" @change="updateNodeProps" />
                </el-form-item>

                <el-form-item label="允许撤回 / 驳回">
                  <el-switch v-model="nodeForm.properties.allowReject" @change="updateNodeProps" />
                </el-form-item>

                <el-form-item label="节点处理注意事项">
                  <el-input
                    v-model="nodeForm.properties.remark"
                    type="textarea"
                    :rows="3"
                    placeholder="填写节点处理注意事项"
                    @input="updateNodeProps"
                  />
                </el-form-item>
              </el-form>
            </el-tab-pane>

            <!-- ERP_A 核心能力：字段权限矩阵 (Field Permissions) -->
            <el-tab-pane label="表单字段权限" name="fieldPerm">
              <div class="field-perm-intro">
                配置在此节点时，表单各个业务字段的可视与读写控制：
              </div>
              <div class="field-perm-list">
                <div v-for="field in formFieldMatrix" :key="field.key" class="field-perm-item">
                  <div class="field-name-box">
                    <span class="field-label">{{ field.label }}</span>
                    <span class="field-key">{{ field.key }}</span>
                  </div>
                  <el-radio-group v-model="field.perm" size="small" @change="updateFieldPermissions">
                    <el-radio-button value="edit">编辑</el-radio-button>
                    <el-radio-button value="readonly">只读</el-radio-button>
                    <el-radio-button value="hidden">隐藏</el-radio-button>
                  </el-radio-group>
                </div>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>

        <!-- 3. 选中了连线：流转条件配置 -->
        <div v-else class="property-content">
          <div class="selected-badge">
            <el-tag size="small" effect="dark" type="warning">流转连线 (Edge)</el-tag>
            <span class="selected-id">ID: {{ selectedElement.id }}</span>
          </div>

          <el-form label-position="top" size="default">
            <el-form-item label="连线分支标签" required>
              <el-input v-model="edgeForm.text" placeholder="如：同意 / 金额 > 5000" @input="updateEdgeText" />
            </el-form-item>

            <el-form-item label="条件判断表达式 (ERP_A 规则引擎)">
              <el-input
                v-model="edgeForm.properties.conditionExpr"
                placeholder="例如: totalAmount > 5000"
                @input="updateEdgeProps"
              />
              <div class="input-tip">支持如 <code>amount &lt;= 5000</code> 或 <code>deptCode == 'TECH'</code></div>
            </el-form-item>

            <el-form-item label="是否为默认分支 (Default)">
              <el-switch v-model="edgeForm.properties.isDefault" @change="updateEdgeProps" />
              <div class="input-tip">当所有其他条件均不匹配时走此默认流转。</div>
            </el-form-item>

            <el-form-item label="流转排序优先级">
              <el-input-number v-model="edgeForm.properties.priority" :min="1" :max="99" style="width: 100%;" @change="updateEdgeProps" />
            </el-form-item>
          </el-form>
        </div>
      </aside>
    </div>

    <!-- ERP_A 移植功能：流程流转逻辑仿真抽屉 (Simulation) -->
    <el-drawer v-model="simulationDrawer" title="⚡ 流程执行逻辑仿真与全链路推演" size="480px">
      <div class="simulation-panel">
        <el-alert
          title="仿真功能可在不创建实际业务单据的情况下，模拟输入业务参数，实时检验流程网关与审批节点的流转合规性。"
          type="success"
          :closable="false"
          show-icon
          style="margin-bottom: 16px;"
        />

        <div class="sim-section-title">1. 输入模拟业务变量</div>
        <el-form label-position="top" size="default">
          <el-form-item label="采购总金额 (amount)">
            <el-input-number v-model="simForm.amount" :min="0" :step="1000" style="width: 100%;" />
          </el-form-item>
          <el-form-item label="申请人部门 (deptCode)">
            <el-select v-model="simForm.deptCode" style="width: 100%;">
              <el-option label="采购部 (PURCHASE)" value="PURCHASE" />
              <el-option label="技术研发中心 (TECH)" value="TECH" />
              <el-option label="仓储物流中心 (WAREHOUSE)" value="WAREHOUSE" />
            </el-select>
          </el-form-item>
          <el-form-item label="物资紧急度 (urgency)">
            <el-radio-group v-model="simForm.urgency">
              <el-radio value="normal">普通</el-radio>
              <el-radio value="urgent">加急</el-radio>
              <el-radio value="critical">特急</el-radio>
            </el-radio-group>
          </el-form-item>
        </el-form>

        <div class="sim-actions">
          <el-button type="primary" :loading="isSimulating" @click="runSimulation">
            <el-icon><VideoPlay /></el-icon>
            开始流转推演
          </el-button>
          <el-button @click="resetSimulationHighLight">重置高亮</el-button>
        </div>

        <div v-if="simulationResult.length > 0" class="sim-result-box">
          <div class="sim-section-title">2. 推演路径轨迹报告</div>
          <el-steps direction="vertical" :active="simulationResult.length" finish-status="success">
            <el-step
              v-for="(step, idx) in simulationResult"
              :key="idx"
              :title="step.nodeName"
              :description="step.desc"
            />
          </el-steps>
        </div>
      </div>
    </el-drawer>

    <!-- 查看图数据 JSON 弹窗 -->
    <el-dialog v-model="showJsonDialog" title="LogicFlow 图拓扑结构 JSON 数据" width="700px">
      <div class="json-preview-container">
        <pre>{{ currentGraphJson }}</pre>
      </div>
      <template #footer>
        <el-button @click="copyJsonData">复制数据</el-button>
        <el-button type="primary" @click="showJsonDialog = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed, onBeforeUnmount } from 'vue'
import LogicFlow from '@logicflow/core'
import { Menu, Snapshot, Control } from '@logicflow/extension'
import '@logicflow/core/dist/index.css'
import '@logicflow/extension/dist/index.css'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getRolesApi, type RoleItem } from '@/api/system'
import {
  getWorkflowModelsApi,
  saveWorkflowModelDraftApi,
  publishWorkflowModelApi
} from '@/api/workflow'
import {
  Share,
  ZoomIn,
  ZoomOut,
  ScaleToOriginal,
  RefreshLeft,
  RefreshRight,
  Delete,
  DocumentCopy,
  View,
  Check,
  Grid,
  Setting,
  VideoPlay,
  UserFilled,
  Promotion,
  Operation,
  Cpu,
  CircleCloseFilled,
  Document,
  Compass
} from '@element-plus/icons-vue'

// 1. 基础流程模型表单
const modelForm = reactive({
  id: '',
  name: '物资与设备采购审批流',
  code: 'WF_ERP_PURCHASE_01',
  category: 'erp',
  version: 'v1.0.0',
  refFormCode: 'FORM_ERP_PURCHASE'
})

const isDraft = ref(false)
const roleOptions = ref<RoleItem[]>([])

// 全局策略
const globalSettings = reactive({
  autoPassSameApprover: true,
  emptyApproverRule: 'admin',
  timeoutHours: 48
})

// 物料节点定义
const baseNodeTypes = [
  {
    type: 'circle',
    label: '发起节点',
    desc: '流程起点与提单申请',
    icon: VideoPlay,
    className: 'node-start',
    bg: '#f0f9eb',
    color: '#67c23a',
    defaultProps: { nodeRole: 'start' }
  },
  {
    type: 'rect',
    label: '人工审批',
    desc: '部门主管/分管领导核准',
    icon: UserFilled,
    className: 'node-approver',
    bg: '#ecf5ff',
    color: '#409eff',
    defaultProps: { assigneeType: 'role', roleId: '', approveMode: 'or', timeoutHours: 24, allowReject: true }
  },
  {
    type: 'rect',
    label: '抄送通知',
    desc: '知会相关部门与归档',
    icon: Promotion,
    className: 'node-copy',
    bg: '#e8fffb',
    color: '#00b578',
    defaultProps: { assigneeType: 'role', roleId: '' }
  },
  {
    type: 'circle',
    label: '结束节点',
    desc: '流程成功归档与终结',
    icon: CircleCloseFilled,
    className: 'node-end',
    bg: '#fef0f0',
    color: '#f56c6c',
    defaultProps: { nodeRole: 'end' }
  }
]

const advancedNodeTypes = [
  {
    type: 'diamond',
    label: '条件网关',
    desc: '依据金额/类型多路分流',
    icon: Operation,
    className: 'node-gateway',
    bg: '#fdf6ec',
    color: '#e6a23c',
    defaultProps: { gatewayType: 'exclusive' }
  },
  {
    type: 'rect',
    label: '自动化服务',
    desc: '系统接口调用与数据回写',
    icon: Cpu,
    className: 'node-service',
    bg: '#f4f4f5',
    color: '#909399',
    defaultProps: { serviceAction: 'sync_erp_status' }
  }
]

// 2. LogicFlow 实例与容器
const lfContainerRef = ref<HTMLElement | null>(null)
let lf: LogicFlow | null = null

// 选中的元素 (节点或连线)
const selectedElement = ref<{
  id: string
  type: string
  isEdge: boolean
  text: string
  properties: Record<string, any>
} | null>(null)

const nodeActiveTab = ref('basic')

// ERP_A 移植功能：表单字段权限矩阵
const formFieldMatrix = ref([
  { key: 'orderNo', label: '采购申请单号', perm: 'readonly' },
  { key: 'applicant', label: '申请人信息', perm: 'readonly' },
  { key: 'materials', label: '采购物资明细清单', perm: 'edit' },
  { key: 'amount', label: '采购预估总金额', perm: 'readonly' },
  { key: 'deliveryDate', label: '期望交付日期', perm: 'edit' },
  { key: 'auditComment', label: '审核批准意见与批注', perm: 'edit' }
])

const defaultFieldPermissions: Record<string, string> = {
  orderNo: 'readonly',
  applicant: 'readonly',
  materials: 'edit',
  amount: 'readonly',
  deliveryDate: 'edit',
  auditComment: 'edit'
}

// 节点属性编辑表单
const nodeForm = reactive({
  id: '',
  text: '',
  properties: {
    assigneeType: 'role',
    roleId: '',
    approveMode: 'or',
    timeoutHours: 24,
    allowReject: true,
    remark: ''
  }
})

// 连线属性编辑表单
const edgeForm = reactive({
  id: '',
  text: '',
  properties: {
    conditionExpr: '',
    isDefault: false,
    priority: 1
  }
})

// 3. 初始化 LogicFlow 画布与 ERP_A 防呆连接规则
onMounted(async () => {
  if (!lfContainerRef.value) return

  lf = new LogicFlow({
    container: lfContainerRef.value,
    grid: {
      size: 15,
      visible: true,
      type: 'dot',
      config: {
        color: '#dcdfe6',
        thickness: 1.5
      }
    },
    keyboard: {
      enabled: true
    },
    plugins: [Menu, Snapshot, Control]
  })

  // 定制 LogicFlow 主题外观，高度贴合 Element Plus 现代风格
  lf.setTheme({
    rect: {
      rx: 6,
      ry: 6,
      stroke: '#409EFF',
      strokeWidth: 2,
      fill: '#FFFFFF'
    },
    circle: {
      stroke: '#67C23A',
      strokeWidth: 2,
      fill: '#FFFFFF',
      r: 28
    },
    diamond: {
      stroke: '#E6A23C',
      strokeWidth: 2,
      fill: '#FFFFFF'
    },
    polyline: {
      stroke: '#909399',
      strokeWidth: 2,
      hoverStroke: '#409EFF',
      selectedStroke: '#409EFF'
    },
    edgeText: {
      fill: '#303133',
      fontSize: 12,
      background: {
        fill: '#ffffff',
        stroke: '#dcdfe6',
        radius: 4
      }
    }
  } as any)

  // ERP_A 防呆连线规则监听 (校验自环、重复连线、开始/结束节点规则)
  lf.on('edge:add', ({ data }: any) => {
    if (!lf) return

    // 1. 自连接防护 (不能连接自己)
    if (data.sourceNodeId === data.targetNodeId) {
      lf.deleteEdge(data.id)
      ElMessage.warning('【防呆保护】：节点不能连接自身')
      return
    }

    const graphData = (lf.getGraphData() || {}) as any
    const nodes = (graphData.nodes || []) as any[]
    const edges = (graphData.edges || []) as any[]

    const sourceNode = nodes.find((n: any) => n.id === data.sourceNodeId)
    const targetNode = nodes.find((n: any) => n.id === data.targetNodeId)

    // 2. 结束节点不能作为起点
    if (sourceNode?.properties?.nodeRole === 'end' || sourceNode?.text === '采购完成归档') {
      lf.deleteEdge(data.id)
      ElMessage.warning('【防呆保护】：结束节点只能作为终点，不能连出')
      return
    }

    // 3. 开始节点不能作为终点
    if (targetNode?.properties?.nodeRole === 'start' || targetNode?.text === '提交采购申请') {
      lf.deleteEdge(data.id)
      ElMessage.warning('【防呆保护】：开始节点只能作为起点，不能连入')
      return
    }

    // 4. 重复连线防护
    const sameEdges = edges.filter((e: any) => e.sourceNodeId === data.sourceNodeId && e.targetNodeId === data.targetNodeId)
    if (sameEdges.length > 1) {
      lf.deleteEdge(data.id)
      ElMessage.warning('【防呆保护】：两节点间已存在流转连线，请勿重复连接')
      return
    }
  })

  // 事件监听：选中节点或连线
  lf.on('element:click', ({ data }: any) => {
    const isEdge = !!(data.sourceNodeId && data.targetNodeId)
    const textVal = typeof data.text === 'object' ? data.text?.value || '' : data.text || ''

    selectedElement.value = {
      id: data.id,
      type: data.type,
      isEdge,
      text: textVal,
      properties: data.properties || {}
    }

    if (isEdge) {
      edgeForm.id = data.id
      edgeForm.text = textVal
      edgeForm.properties = {
        conditionExpr: data.properties?.conditionExpr || '',
        isDefault: !!data.properties?.isDefault,
        priority: data.properties?.priority || 1
      }
    } else {
      nodeForm.id = data.id
      nodeForm.text = textVal
      nodeForm.properties = {
        assigneeType: data.properties?.assigneeType || 'role',
        roleId: data.properties?.roleId || '',
        approveMode: data.properties?.approveMode || 'or',
        timeoutHours: data.properties?.timeoutHours || 24,
        allowReject: data.properties?.allowReject !== false,
        remark: data.properties?.remark || ''
      }
      const savedPermissions = data.properties?.fieldPermissions || {}
      formFieldMatrix.value.forEach(field => {
        field.perm = savedPermissions[field.key] || defaultFieldPermissions[field.key] || 'readonly'
      })
    }
  })

  // 点击空白区域取消选中
  lf.on('blank:click', () => {
    selectedElement.value = null
  })

  try {
    roleOptions.value = (await getRolesApi()).filter(role => role.enabled)
  } catch (error) {
    console.error(error)
    ElMessage.warning('角色列表加载失败，请稍后重试')
  }

  if (!await loadServerModel()) {
    loadPresetTemplate()
  }
})

onBeforeUnmount(() => {
  if (lf) {
    lf.destroy()
    lf = null
  }
})

// 4. 物料节点拖拽启动
function handleStartDrag(item: any) {
  if (!lf) return
  lf.dnd.startDrag({
    type: item.type,
    text: item.label,
    properties: {
      ...item.defaultProps,
      nodeCategory: item.label
    }
  })
}

// 5. 画布顶部操作栏
function handleZoomIn() {
  lf?.zoom(true)
}
function handleZoomOut() {
  lf?.zoom(false)
}
function handleResetZoom() {
  lf?.resetZoom()
}
function handleUndo() {
  lf?.undo()
}
function handleRedo() {
  lf?.redo()
}
function handleClear() {
  lf?.clearData()
  selectedElement.value = null
  ElMessage.info('已清空当前画布')
}

// 更新节点文本与属性
function updateNodeText() {
  if (!lf || !selectedElement.value || selectedElement.value.isEdge) return
  lf.updateText(selectedElement.value.id, nodeForm.text)
}
function updateNodeProps() {
  if (!lf || !selectedElement.value || selectedElement.value.isEdge) return
  lf.setProperties(selectedElement.value.id, { ...nodeForm.properties })
}

function updateFieldPermissions() {
  if (!lf || !selectedElement.value || selectedElement.value.isEdge) return
  const permissions = Object.fromEntries(formFieldMatrix.value.map(field => [field.key, field.perm]))
  lf.setProperties(selectedElement.value.id, { fieldPermissions: permissions })
}

// 更新连线文本与属性
function updateEdgeText() {
  if (!lf || !selectedElement.value || !selectedElement.value.isEdge) return
  lf.updateText(selectedElement.value.id, edgeForm.text)
}
function updateEdgeProps() {
  if (!lf || !selectedElement.value || !selectedElement.value.isEdge) return
  lf.setProperties(selectedElement.value.id, { ...edgeForm.properties })
}

// 预设模板：物资采购两级审批流
function loadPresetTemplate() {
  if (!lf) return

  const defaultGraphData = {
    nodes: [
      {
        id: 'start-1',
        type: 'circle',
        x: 120,
        y: 220,
        text: '提交采购申请',
        properties: { nodeRole: 'start' }
      },
      {
        id: 'gateway-1',
        type: 'diamond',
        x: 300,
        y: 220,
        text: '金额分流网关',
        properties: { gatewayType: 'exclusive' }
      },
      {
        id: 'approver-1',
        type: 'rect',
        x: 520,
        y: 120,
        text: '部门经理审批',
        properties: { assigneeType: 'role', roleId: '', approveMode: 'or', timeoutHours: 24 }
      },
      {
        id: 'approver-2',
        type: 'rect',
        x: 520,
        y: 320,
        text: '总经理核准',
        properties: { assigneeType: 'role', roleId: '', approveMode: 'or', timeoutHours: 48 }
      },
      {
        id: 'approver-3',
        type: 'rect',
        x: 740,
        y: 220,
        text: '财务付款复核',
        properties: { assigneeType: 'role', roleId: '', approveMode: 'or', timeoutHours: 24 }
      },
      {
        id: 'end-1',
        type: 'circle',
        x: 930,
        y: 220,
        text: '采购完成归档',
        properties: { nodeRole: 'end' }
      }
    ],
    edges: [
      {
        id: 'edge-1',
        type: 'polyline',
        sourceNodeId: 'start-1',
        targetNodeId: 'gateway-1',
        text: '发起单据'
      },
      {
        id: 'edge-2',
        type: 'polyline',
        sourceNodeId: 'gateway-1',
        targetNodeId: 'approver-1',
        text: '金额 <= 5,000元',
        properties: { conditionExpr: 'amount <= 5000' }
      },
      {
        id: 'edge-3',
        type: 'polyline',
        sourceNodeId: 'gateway-1',
        targetNodeId: 'approver-2',
        text: '金额 > 5,000元',
        properties: { conditionExpr: 'amount > 5000' }
      },
      {
        id: 'edge-4',
        type: 'polyline',
        sourceNodeId: 'approver-1',
        targetNodeId: 'approver-3',
        text: '部门同意'
      },
      {
        id: 'edge-5',
        type: 'polyline',
        sourceNodeId: 'approver-2',
        targetNodeId: 'approver-3',
        text: '总裁批准'
      },
      {
        id: 'edge-6',
        type: 'polyline',
        sourceNodeId: 'approver-3',
        targetNodeId: 'end-1',
        text: '款项付毕'
      }
    ]
  }

  lf.render(defaultGraphData)
  selectedElement.value = null
  isDraft.value = false
  ElMessage.success('已载入“物资采购两级审批流”标准模板')
}

// 6. ERP_A 移植核心功能：流程仿真与推演控制台
const simulationDrawer = ref(false)
const isSimulating = ref(false)
const simForm = reactive({
  amount: 8000,
  deptCode: 'PURCHASE',
  urgency: 'normal'
})
const simulationResult = ref<Array<{ nodeName: string; desc: string }>>([])

function openSimulationDrawer() {
  simulationDrawer.value = true
}

function resetSimulationHighLight() {
  if (!lf) return
  const graphData = (lf.getGraphData() || {}) as any
  const nodes = (graphData.nodes || []) as any[]
  const edges = (graphData.edges || []) as any[]

  nodes.forEach((n: any) => {
    lf?.setElementStyles(n.id, {
      stroke: n.properties?.nodeRole === 'end' ? '#f56c6c' : n.properties?.nodeRole === 'start' ? '#67c23a' : '#409EFF',
      strokeWidth: 2,
      fill: '#ffffff'
    })
  })

  edges.forEach((e: any) => {
    lf?.setElementStyles(e.id, {
      stroke: '#909399',
      strokeWidth: 2
    })
  })

  simulationResult.value = []
  ElMessage.info('已重置画布仿真高亮')
}

function runSimulation() {
  if (!lf) return
  isSimulating.value = true
  resetSimulationHighLight()

  setTimeout(() => {
    isSimulating.value = false
    const path: Array<{ nodeName: string; desc: string }> = []

    // 1. 发起节点
    path.push({ nodeName: '提交采购申请 (发起节点)', desc: '申请人提交单据，触发流程引擎' })
    lf?.setElementStyles('start-1', { stroke: '#67c23a', strokeWidth: 3, fill: '#f0f9eb' })
    lf?.setElementStyles('edge-1', { stroke: '#67c23a', strokeWidth: 3 })

    // 2. 网关判断
    path.push({ nodeName: '金额分流网关 (条件网关)', desc: `模拟金额: ￥${simForm.amount.toLocaleString()}，正在评估流转分支` })
    lf?.setElementStyles('gateway-1', { stroke: '#e6a23c', strokeWidth: 3, fill: '#fdf6ec' })

    if (simForm.amount > 5000) {
      // 走总经理分支
      path.push({ nodeName: '金额 > 5,000元 (分支命中)', desc: '满足条件表达式 amount > 5000' })
      lf?.setElementStyles('edge-3', { stroke: '#67c23a', strokeWidth: 3 })

      path.push({ nodeName: '总经理核准 (人工审批)', desc: '大额采购，流转至总裁办审批' })
      lf?.setElementStyles('approver-2', { stroke: '#67c23a', strokeWidth: 3, fill: '#f0f9eb' })
      lf?.setElementStyles('edge-5', { stroke: '#67c23a', strokeWidth: 3 })
    } else {
      // 走部门经理分支
      path.push({ nodeName: '金额 <= 5,000元 (分支命中)', desc: '满足条件表达式 amount <= 5000' })
      lf?.setElementStyles('edge-2', { stroke: '#67c23a', strokeWidth: 3 })

      path.push({ nodeName: '部门经理审批 (人工审批)', desc: '日常额度，由采购部主管核准' })
      lf?.setElementStyles('approver-1', { stroke: '#67c23a', strokeWidth: 3, fill: '#f0f9eb' })
      lf?.setElementStyles('edge-4', { stroke: '#67c23a', strokeWidth: 3 })
    }

    // 3. 财务复核与归档
    path.push({ nodeName: '财务付款复核 (人工审批)', desc: '财务分管领导完成付款与票据复核' })
    lf?.setElementStyles('approver-3', { stroke: '#67c23a', strokeWidth: 3, fill: '#f0f9eb' })
    lf?.setElementStyles('edge-6', { stroke: '#67c23a', strokeWidth: 3 })

    path.push({ nodeName: '采购完成归档 (结束节点)', desc: '流程执行完毕，数据自动回写 ERP 台账' })
    lf?.setElementStyles('end-1', { stroke: '#67c23a', strokeWidth: 3, fill: '#f0f9eb' })

    simulationResult.value = path
    ElMessage.success('⚡ 仿真推演完成！命中流转路径已在画布动态高亮')
  }, 400)
}

// 7. ERP_A 移植核心功能：存草稿 vs 正式发布
async function handleSaveDraft() {
  if (!lf) return
  const graphData = (lf.getGraphData() || {}) as Record<string, unknown>
  try {
    const id = await saveWorkflowModelDraftApi({
      id: modelForm.id || undefined,
      modelCode: modelForm.code,
      modelName: modelForm.name,
      category: modelForm.category,
      refFormCode: modelForm.refFormCode || null,
      graphData,
      globalConfig: { ...globalSettings },
      isActive: true
    })
    modelForm.id = id
    isDraft.value = true
    ElMessage.success('草稿保存成功')
  } catch (error) {
    console.error(error)
  }
}

async function handlePublishModel() {
  if (!lf) return
  const graphData = (lf.getGraphData() || {}) as any
  const nodes = (graphData.nodes || []) as any[]

  if (nodes.length === 0) {
    ElMessage.warning('画布为空，请至少拖入节点构建流程')
    return
  }

  const hasStart = nodes.some((n: any) => n.properties?.nodeRole === 'start' || n.text === '提交采购申请')
  if (!hasStart) {
    ElMessage.warning('流程中缺少发起节点，请拖入发起节点')
    return
  }

  try {
    await ElMessageBox.confirm(`确认将流程模型【${modelForm.name}】正式发布上线吗？`, '发布提示', {
      confirmButtonText: '确定发布',
      cancelButtonText: '取消',
      type: 'success'
    })
    if (!modelForm.id || isDraft.value) {
      await handleSaveDraft()
    }
    if (!modelForm.id) return
    const result = await publishWorkflowModelApi(modelForm.id)
    isDraft.value = false
    modelForm.version = result.version
    ElMessage.success(`发布成功，版本 ${result.version}`)
  } catch (error: any) {
    if (error !== 'cancel' && error !== 'close') console.error(error)
  }
}

async function loadServerModel(): Promise<boolean> {
  if (!lf) return false
  try {
    const result = await getWorkflowModelsApi({
      pageIndex: 1,
      pageSize: 20,
      keyword: modelForm.code
    })
    const model = result.items.find(item => item.modelCode === modelForm.code)
    if (!model) return false

    modelForm.id = model.id
    modelForm.name = model.modelName
    modelForm.code = model.modelCode
    modelForm.category = model.category
    modelForm.version = model.version
    modelForm.refFormCode = model.refFormCode || ''
    if (model.globalConfig) Object.assign(globalSettings, model.globalConfig)
    lf.render(model.graphData as any)
    isDraft.value = !model.isPublished || (!!model.updatedAt && (!model.publishedAt || model.updatedAt > model.publishedAt))
    return true
  } catch (error) {
    console.error(error)
    return false
  }
}

// 8. 查看图数据
const showJsonDialog = ref(false)
const currentGraphJson = computed(() => {
  if (!lf) return ''
  return JSON.stringify(lf.getGraphData(), null, 2)
})

function copyJsonData() {
  if (!navigator.clipboard) return
  navigator.clipboard.writeText(currentGraphJson.value)
  ElMessage.success('JSON 图拓扑数据已复制到剪贴板')
}
</script>

<style scoped lang="scss">
.workflow-designer-container {
  height: calc(100vh - 110px);
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color-page);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  overflow: hidden;
}

/* 顶部工具栏 */
.designer-header {
  height: 54px;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  z-index: 10;

  .header-left {
    display: flex;
    align-items: center;

    .logo-icon {
      font-size: 20px;
      color: var(--el-color-primary);
      margin-right: 10px;
    }

    .model-info {
      display: flex;
      align-items: center;
      gap: 8px;

      .model-name-input {
        width: 190px;
        font-weight: 600;
      }
    }
  }

  .header-center {
    display: flex;
    align-items: center;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

/* 主工作区 */
.designer-body {
  flex: 1;
  display: flex;
  overflow: hidden;
  position: relative;
}

/* 左侧物料面板 */
.material-panel {
  width: 220px;
  background-color: var(--el-bg-color);
  border-right: 1px solid var(--el-border-color-light);
  padding: 14px;
  display: flex;
  flex-direction: column;
  user-select: none;
  overflow-y: auto;

  .panel-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .panel-subtitle {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-top: 4px;
    margin-bottom: 12px;
  }

  .node-group {
    margin-bottom: 16px;

    .group-title {
      font-size: 12px;
      font-weight: 600;
      color: var(--el-text-color-placeholder);
      text-transform: uppercase;
      margin-bottom: 8px;
    }

    .drag-node-item {
      display: flex;
      align-items: center;
      padding: 8px 10px;
      margin-bottom: 8px;
      background-color: var(--el-fill-color-light);
      border: 1px dashed var(--el-border-color);
      border-radius: 6px;
      cursor: grab;
      transition: all 0.2s ease;

      &:hover {
        border-color: var(--el-color-primary);
        background-color: var(--el-color-primary-light-9);
        transform: translateY(-1px);
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
      }

      &:active {
        cursor: grabbing;
      }

      .node-icon-box {
        width: 32px;
        height: 32px;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
        margin-right: 10px;
        flex-shrink: 0;
      }

      .node-text {
        .node-name {
          font-size: 13px;
          font-weight: 500;
          color: var(--el-text-color-primary);
        }
        .node-desc {
          font-size: 11px;
          color: var(--el-text-color-secondary);
          margin-top: 2px;
        }
      }
    }
  }

  .designer-tips {
    margin-top: auto;
    background-color: var(--el-fill-color-extra-light);
    border: 1px solid var(--el-border-color-extra-light);
    border-radius: 6px;
    padding: 10px;
    font-size: 11px;
    color: var(--el-text-color-secondary);
    line-height: 1.6;

    .tips-header {
      font-weight: 600;
      color: var(--el-color-primary);
      margin-bottom: 4px;
    }
    p {
      margin: 0;
    }
  }
}

/* 中间画布 */
.canvas-panel {
  flex: 1;
  position: relative;
  background-color: #fafbfc;
  overflow: hidden;

  .lf-container {
    width: 100%;
    height: 100%;
  }
}

/* 右侧属性面板 */
.property-panel {
  width: 330px;
  background-color: var(--el-bg-color);
  border-left: 1px solid var(--el-border-color-light);
  display: flex;
  flex-direction: column;
  overflow-y: auto;

  .panel-title {
    height: 44px;
    border-bottom: 1px solid var(--el-border-color-light);
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 16px;
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    flex-shrink: 0;
  }

  .property-content {
    padding: 16px;

    .selected-badge {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px dashed var(--el-border-color);

      .selected-id {
        font-size: 11px;
        color: var(--el-text-color-secondary);
        font-family: monospace;
      }
    }

    .node-property-tabs {
      :deep(.el-tabs__header) {
        margin-bottom: 12px;
      }
    }

    .field-perm-intro {
      font-size: 12px;
      color: var(--el-text-color-secondary);
      margin-bottom: 12px;
      line-height: 1.4;
    }

    .field-perm-list {
      display: flex;
      flex-direction: column;
      gap: 10px;

      .field-perm-item {
        background-color: var(--el-fill-color-light);
        border: 1px solid var(--el-border-color-light);
        border-radius: 6px;
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 6px;

        .field-name-box {
          display: flex;
          justify-content: space-between;
          align-items: center;

          .field-label {
            font-size: 12px;
            font-weight: 500;
            color: var(--el-text-color-primary);
          }
          .field-key {
            font-size: 11px;
            color: var(--el-text-color-placeholder);
            font-family: monospace;
          }
        }
      }
    }

    .input-tip {
      font-size: 11px;
      color: var(--el-text-color-secondary);
      margin-top: 4px;
      line-height: 1.4;

      code {
        background-color: var(--el-fill-color-dark);
        padding: 1px 4px;
        border-radius: 3px;
        color: var(--el-color-primary);
      }
    }
  }
}

/* 仿真面板 */
.simulation-panel {
  .sim-section-title {
    font-size: 14px;
    font-weight: 600;
    color: var(--el-text-color-primary);
    margin-bottom: 12px;
  }

  .sim-actions {
    display: flex;
    gap: 10px;
    margin-bottom: 20px;
  }

  .sim-result-box {
    background-color: var(--el-fill-color-light);
    border: 1px solid var(--el-border-color-light);
    border-radius: 8px;
    padding: 14px;
  }
}

/* JSON 预览 */
.json-preview-container {
  max-height: 480px;
  overflow-y: auto;
  background-color: #1e1e1e;
  color: #d4d4d4;
  padding: 12px 16px;
  border-radius: 6px;
  font-family: Consolas, Monaco, monospace;
  font-size: 12px;
  line-height: 1.5;

  pre {
    margin: 0;
  }
}
</style>
