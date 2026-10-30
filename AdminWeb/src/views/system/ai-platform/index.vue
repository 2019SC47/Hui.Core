<template>
  <div class="ai-platform-page">
    <div class="page-header">
      <div>
        <h2>AI 平台治理</h2>
        <p>在线维护 Provider、模型、逻辑路由、Prompt、Assistant，并查看用量与安全审计。运行时配置即时生效。</p>
      </div>
      <el-button :icon="Refresh" circle @click="reloadActive" />
    </div>

    <el-alert v-if="canManage"
      title="Provider 密钥不会回显；数据库密钥需部署环境配置 ASTER_AI_SECRET_KEY 后才可加密保存。Cloud Provider 强制 HTTPS，并拒绝私网/回环地址。"
      type="info"
      :closable="false"
      show-icon
    />
    <el-alert v-if="!canManage && !canAudit" title="当前账号没有 AI 平台治理或审计权限。" type="warning" :closable="false" show-icon />

    <el-card v-if="canManage || canAudit" shadow="never" class="main-card">
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <el-tab-pane v-if="canManage" label="Provider" name="providers">
          <div class="toolbar">
            <el-button type="primary" :icon="Plus" @click="openProvider()">新增 Provider</el-button>
          </div>
          <el-table v-loading="loading.providers" :data="providers" border>
            <template #empty>
              <ErrorState v-if="loadErrors.providers" @retry="loadProviders" />
              <EmptyState v-else description="还没有 Provider。先新增一个，再配置模型与逻辑路由。" />
            </template>
            <el-table-column prop="code" label="编码" min-width="150" />
            <el-table-column prop="name" label="名称" min-width="140" />
            <el-table-column prop="providerType" label="类型" width="150">
              <template #default="{ row }"><el-tag>{{ row.providerType }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="baseUrl" label="Base URL" min-width="260" show-overflow-tooltip />
            <el-table-column label="凭据" width="110" align="center">
              <template #default="{ row }">
                <el-tag :type="row.hasSecret ? 'success' : 'info'">{{ row.hasSecret ? '已配置' : '无' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="90" align="center">
              <template #default="{ row }">
                <el-tag :type="row.enabled ? 'success' : 'danger'">{{ row.enabled ? '启用' : '停用' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="210" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openProvider(row as AiProvider)">编辑</el-button>
                <el-button link type="success" :loading="testingProvider === row.id" :disabled="!!testingProvider && testingProvider !== row.id" @click="handleTestProvider(row as AiProvider)">测试连接</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="canManage" label="模型" name="models">
          <div class="toolbar">
            <el-button type="primary" :icon="Plus" @click="openModel()">新增模型</el-button>
          </div>
          <el-table v-loading="loading.models" :data="models" border>
            <template #empty>
              <ErrorState v-if="loadErrors.models" @retry="loadModels" />
              <EmptyState v-else description="还没有模型。先选一个 Provider 再登记远端模型。" />
            </template>
            <el-table-column prop="code" label="模型编码" min-width="170" />
            <el-table-column prop="displayName" label="显示名称" min-width="150" />
            <el-table-column prop="providerCode" label="Provider" min-width="130" />
            <el-table-column prop="remoteModel" label="远端模型" min-width="180" />
            <el-table-column prop="dataLevelMax" label="最高数据等级" width="150" />
            <el-table-column prop="contextLength" label="上下文" width="100" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'danger'">{{ row.enabled ? '启用' : '停用' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }"><el-button link type="primary" @click="openModel(row as AiModel)">编辑</el-button></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="canManage" label="逻辑路由" name="routes">
          <div class="toolbar">
            <el-button type="primary" :icon="Plus" @click="openRoute()">新增路由</el-button>
          </div>
          <el-table v-loading="loading.routes" :data="routes" border>
            <template #empty>
              <ErrorState v-if="loadErrors.routes" @retry="loadRoutes" />
              <EmptyState v-else description="还没有逻辑路由。要先有模型才能配置主备路由。" />
            </template>
            <el-table-column prop="routeCode" label="逻辑编码" min-width="170" />
            <el-table-column prop="primaryModelCode" label="主模型" min-width="180" />
            <el-table-column prop="fallbackModelCode" label="备用模型" min-width="180">
              <template #default="{ row }">{{ row.fallbackModelCode || '-' }}</template>
            </el-table-column>
            <el-table-column prop="maxDataLevel" label="最高数据等级" width="150" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'danger'">{{ row.enabled ? '启用' : '停用' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right">
              <template #default="{ row }"><el-button link type="primary" @click="openRoute(row as AiModelRoute)">编辑</el-button></template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="canManage" label="Prompt" name="prompts">
          <div class="toolbar">
            <el-button type="primary" :icon="Plus" @click="openPrompt()">新增 Prompt</el-button>
          </div>
          <el-table v-loading="loading.prompts" :data="prompts" border>
            <template #empty>
              <ErrorState v-if="loadErrors.prompts" @retry="loadPrompts" />
              <EmptyState v-else description="还没有 Prompt。先新建 Prompt 再上传版本。" />
            </template>
            <el-table-column prop="code" label="编码" min-width="180" />
            <el-table-column prop="name" label="名称" min-width="160" />
            <el-table-column prop="description" label="说明" min-width="240" show-overflow-tooltip />
            <el-table-column prop="versionCount" label="版本数" width="90" />
            <el-table-column prop="publishedVersion" label="已发布" width="100">
              <template #default="{ row }">{{ row.publishedVersion ? `v${row.publishedVersion}` : '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openPrompt(row as AiPrompt)">编辑</el-button>
                <el-button link type="success" @click="openPromptVersions(row as AiPrompt)">版本管理</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="canManage" label="Assistant" name="assistants">
          <div class="toolbar">
            <el-button type="primary" :icon="Plus" @click="openAssistant()">新增 Assistant</el-button>
          </div>
          <el-table v-loading="loading.assistants" :data="assistants" border>
            <template #empty>
              <ErrorState v-if="loadErrors.assistants" @retry="loadAssistants" />
              <EmptyState v-else description="还没有 Assistant。先配好 Prompt 版本与逻辑路由再创建。" />
            </template>
            <el-table-column prop="code" label="编码" min-width="170" />
            <el-table-column prop="name" label="名称" min-width="150" />
            <el-table-column prop="modelRouteCode" label="模型路由" min-width="170" />
            <el-table-column prop="maxDataLevel" label="数据等级" width="130" />
            <el-table-column prop="maxToolRounds" label="Tool轮数" width="100" />
            <el-table-column label="状态" width="90">
              <template #default="{ row }"><el-tag :type="row.enabled ? 'success' : 'danger'">{{ row.enabled ? '启用' : '停用' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="操作" width="250" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" @click="openAssistant(row as AiAssistant)">编辑</el-button>
                <el-button link type="primary" :loading="loadingGrantsId === row.id" @click="openGrants(row as AiAssistant)">授权</el-button>
                <el-button link type="success" @click="openPreview(row as AiAssistant)">调试</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane v-if="canAudit" label="Usage" name="usage">
          <div class="toolbar filters">
            <el-input v-model="usageQuery.modelCode" placeholder="模型编码" clearable style="width:180px" />
            <el-input v-model="usageQuery.assistantCode" placeholder="Assistant" clearable style="width:180px" />
            <el-select v-model="usageQuery.success" clearable placeholder="结果" style="width:120px">
              <el-option label="成功" :value="true" />
              <el-option label="失败" :value="false" />
            </el-select>
            <el-button type="primary" :loading="loading.usage" @click="searchUsage">查询</el-button>
          </div>
          <el-table v-loading="loading.usage" :data="usage.items" border>
            <template #empty>
              <ErrorState v-if="loadErrors.usage" @retry="loadUsage" />
              <EmptyState v-else description="所选条件下还没有调用记录。" />
            </template>
            <el-table-column prop="createdAt" label="时间" width="180" />
            <el-table-column prop="assistantCode" label="Assistant" min-width="140" />
            <el-table-column prop="providerCode" label="Provider" min-width="120" />
            <el-table-column prop="modelCode" label="模型路由" min-width="160" />
            <el-table-column label="Token" width="140">
              <template #default="{ row }">{{ row.inputTokens ?? '-' }} / {{ row.outputTokens ?? '-' }}</template>
            </el-table-column>
            <el-table-column prop="durationMs" label="耗时(ms)" width="110" />
            <el-table-column prop="toolCalls" label="Tool" width="70" />
            <el-table-column label="结果" width="90">
              <template #default="{ row }"><el-tag :type="row.success ? 'success' : 'danger'">{{ row.success ? '成功' : row.errorCode || '失败' }}</el-tag></template>
            </el-table-column>
          </el-table>
          <el-pagination class="pager" layout="total, prev, pager, next" :total="usage.total" :page-size="usageQuery.pageSize" v-model:current-page="usageQuery.pageIndex" @current-change="loadUsage" />
        </el-tab-pane>

        <el-tab-pane v-if="canAudit" label="Audit" name="audit">
          <div class="toolbar filters">
            <el-input v-model="auditQuery.assistantCode" placeholder="Assistant" clearable style="width:180px" />
            <el-input v-model="auditQuery.toolCode" placeholder="Tool Code" clearable style="width:180px" />
            <el-select v-model="auditQuery.success" clearable placeholder="结果" style="width:120px">
              <el-option label="成功" :value="true" />
              <el-option label="失败" :value="false" />
            </el-select>
            <el-button type="primary" :loading="loading.audit" @click="searchAudit">查询</el-button>
          </div>
          <el-table v-loading="loading.audit" :data="audit.items" border>
            <template #empty>
              <ErrorState v-if="loadErrors.audit" @retry="loadAudit" />
              <EmptyState v-else description="所选条件下还没有审计记录。" />
            </template>
            <el-table-column prop="createdAt" label="时间" width="180" />
            <el-table-column prop="assistantCode" label="Assistant" min-width="140" />
            <el-table-column prop="modelCode" label="模型" min-width="150" />
            <el-table-column prop="eventType" label="事件" min-width="130" />
            <el-table-column prop="toolCode" label="Tool" min-width="160" />
            <el-table-column prop="targetType" label="目标类型" min-width="150" />
            <el-table-column prop="dataLevel" label="等级" width="120" />
            <el-table-column label="外部处理" width="100">
              <template #default="{ row }"><el-tag :type="row.externalProcessing ? 'warning' : 'info'">{{ row.externalProcessing ? '是' : '否' }}</el-tag></template>
            </el-table-column>
            <el-table-column label="结果" width="100">
              <template #default="{ row }"><el-tag :type="row.success ? 'success' : 'danger'">{{ row.success ? '成功' : row.errorCode || '失败' }}</el-tag></template>
            </el-table-column>
          </el-table>
          <el-pagination class="pager" layout="total, prev, pager, next" :total="audit.total" :page-size="auditQuery.pageSize" v-model:current-page="auditQuery.pageIndex" @current-change="loadAudit" />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog v-model="providerDialog" :title="providerForm.id ? '编辑 Provider' : '新增 Provider'" width="680px" destroy-on-close @closed="providerForm.secretValue = ''">
      <el-form label-width="120px">
        <el-form-item label="编码"><el-input v-model="providerForm.code" placeholder="如 ollama-local" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="providerForm.name" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="providerForm.providerType" style="width:100%">
            <el-option label="Ollama" value="ollama" />
            <el-option label="OpenAI Compatible" value="openai_compatible" />
            <el-option label="Cloud" value="cloud" />
          </el-select>
        </el-form-item>
        <el-form-item label="Base URL"><el-input v-model="providerForm.baseUrl" placeholder="http://127.0.0.1:11434" /></el-form-item>
        <el-form-item label="环境密钥引用">
          <el-input v-model="providerForm.secretRef" placeholder="env:MY_AI_API_KEY（可选）" :disabled="!!providerForm.secretValue" />
        </el-form-item>
        <el-form-item label="新密钥">
          <el-input v-model="providerForm.secretValue" type="password" show-password autocomplete="new-password" placeholder="留空=保持原密钥；输入后加密保存" :disabled="!!providerForm.secretRef" />
          <div class="hint" v-if="providerForm.hasSecret">当前已有凭据，页面不会回显。</div>
        </el-form-item>
        <el-form-item label="清除凭据"><el-switch v-model="providerForm.clearSecret" /></el-form-item>
        <el-form-item label="配置 JSON"><el-input v-model="providerForm.config" type="textarea" :rows="4" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="providerForm.enabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="providerDialog=false">取消</el-button><el-button type="primary" :loading="submitting" @click="saveProvider">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="modelDialog" :title="modelForm.id ? '编辑模型' : '新增模型'" width="660px" destroy-on-close>
      <el-form label-width="120px">
        <el-form-item label="Provider">
          <el-select v-model="modelForm.providerId" style="width:100%">
            <el-option v-for="item in providers" :key="item.id" :label="`${item.name} (${item.code})`" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="模型编码"><el-input v-model="modelForm.code" placeholder="model.qwen3-8b" /></el-form-item>
        <el-form-item label="远端模型名"><el-input v-model="modelForm.remoteModel" placeholder="qwen3:8b" /></el-form-item>
        <el-form-item label="显示名称"><el-input v-model="modelForm.displayName" /></el-form-item>
        <el-form-item label="Capabilities"><el-input v-model="modelForm.capabilities" type="textarea" :rows="2" placeholder='["chat","structured_output"]' /></el-form-item>
        <el-form-item label="Context Length"><el-input-number v-model="modelForm.contextLength" :min="512" :max="1048576" /></el-form-item>
        <el-form-item label="最高数据等级">
          <el-select v-model="modelForm.dataLevelMax" style="width:100%">
            <el-option v-for="value in dataLevels" :key="value" :label="value" :value="value" />
          </el-select>
        </el-form-item>
        <el-form-item label="配置 JSON"><el-input v-model="modelForm.config" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="modelForm.enabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="modelDialog=false">取消</el-button><el-button type="primary" :loading="submitting" @click="saveModel">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="routeDialog" :title="routeForm.id ? '编辑逻辑路由' : '新增逻辑路由'" width="620px" destroy-on-close>
      <el-form label-width="120px">
        <el-form-item label="逻辑编码"><el-input v-model="routeForm.routeCode" placeholder="general.fast" /></el-form-item>
        <el-form-item label="主模型">
          <el-select v-model="routeForm.primaryModelCode" style="width:100%">
            <el-option v-for="item in models" :key="item.code" :label="`${item.displayName} (${item.code})`" :value="item.code" />
          </el-select>
        </el-form-item>
        <el-form-item label="备用模型（预留）">
          <el-select v-model="routeForm.fallbackModelCode" clearable style="width:100%">
            <el-option v-for="item in models" :key="item.code" :label="`${item.displayName} (${item.code})`" :value="item.code" />
          </el-select>
          <div class="hint">当前仅持久化治理信息，不自动在失败请求中切换，避免隐式跨 Provider/跨数据边界。</div>
        </el-form-item>
        <el-form-item label="最高数据等级">
          <el-select v-model="routeForm.maxDataLevel" style="width:100%">
            <el-option v-for="value in dataLevels" :key="value" :label="value" :value="value" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用"><el-switch v-model="routeForm.enabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="routeDialog=false">取消</el-button><el-button type="primary" :loading="submitting" @click="saveRoute">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="promptDialog" :title="promptForm.id ? '编辑 Prompt' : '新增 Prompt'" width="600px" destroy-on-close>
      <el-form label-width="100px">
        <el-form-item label="编码"><el-input v-model="promptForm.code" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="promptForm.name" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="promptForm.description" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="promptDialog=false">取消</el-button><el-button type="primary" :loading="submitting" @click="savePrompt">保存</el-button></template>
    </el-dialog>

    <el-drawer v-model="versionsDrawer" :title="versionPrompt ? `${versionPrompt.name} · 版本管理` : '版本管理'" size="65%" @close="closePromptVersions">
      <div class="toolbar"><el-button type="primary" :icon="Plus" :disabled="loading.versions || !!publishingVersionId" @click="versionDialog=true">新建草稿版本</el-button></div>
      <el-table v-loading="loading.versions" :data="promptVersions" border>
        <template #empty>
          <ErrorState v-if="loadErrors.versions" @retry="versionPrompt && openPromptVersions(versionPrompt)" />
          <EmptyState v-else description="这个 Prompt 还没有版本。先新建草稿版本再发布。" />
        </template>
        <el-table-column prop="versionNo" label="版本" width="80"><template #default="{ row }">v{{ row.versionNo }}</template></el-table-column>
        <el-table-column prop="status" label="状态" width="110">
          <template #default="{ row }"><el-tag :type="row.status === 'published' ? 'success' : row.status === 'draft' ? 'warning' : 'info'">{{ row.status }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="systemPrompt" label="System Prompt" min-width="380" show-overflow-tooltip />
        <el-table-column prop="publishedAt" label="发布时间" width="180" />
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button v-if="row.status === 'draft'" link type="success" :loading="publishingVersionId === row.id" :disabled="!!publishingVersionId || loading.versions" @click="publishVersion(row as AiPromptVersion)">发布</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-drawer>

    <el-dialog v-model="versionDialog" title="新建 Prompt 草稿版本" width="760px" destroy-on-close>
      <el-form label-width="120px">
        <el-form-item label="System Prompt"><el-input v-model="versionForm.systemPrompt" type="textarea" :rows="8" /></el-form-item>
        <el-form-item label="输出策略"><el-input v-model="versionForm.outputPolicy" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="数据安全策略"><el-input v-model="versionForm.dataSafetyPolicy" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="变量 JSON"><el-input v-model="versionForm.variables" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="versionDialog=false">取消</el-button><el-button type="primary" :loading="submitting" @click="saveVersion">保存草稿</el-button></template>
    </el-dialog>

    <el-dialog v-model="grantsDialog" :title="`助手授权 · ${activeAssistant?.name || ''}`" width="700px" destroy-on-close @close="invalidateGrants">
      <p class="grant-hint">复用系统角色作为用户组；组织不选表示该角色在所有有效组织下可用。未授权默认不可见。</p>
      <div v-for="(grant, index) in assistantGrants" :key="index" class="grant-row">
        <el-select v-model="grant.roleId" filterable placeholder="请选择角色">
          <el-option v-for="role in availableRoles" :key="role.id" :label="role.name" :value="role.id" />
        </el-select>
        <el-select v-model="grant.orgId" clearable :value-on-clear="null" filterable placeholder="全部组织">
          <el-option v-for="org in availableOrgs" :key="org.id" :label="org.name" :value="org.id" />
        </el-select>
        <el-button type="danger" link @click="assistantGrants.splice(index, 1)">移除</el-button>
      </div>
      <el-button @click="assistantGrants.push({roleId:'',orgId:null})">增加授权</el-button>
      <template #footer>
        <el-button @click="grantsDialog=false">取消</el-button>
        <el-button type="primary" :loading="submitting" @click="saveGrants">保存授权</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewDialog" :title="`助手调试 · ${activeAssistant?.name || ''}`" width="760px" destroy-on-close @close="invalidatePreview">
      <p class="grant-hint">仅测试当前已发布 Prompt 和模型路由；不读取业务工具，也不保存普通会话。</p>
      <el-input v-model="previewQuestion" type="textarea" :rows="4" maxlength="4000" show-word-limit placeholder="输入测试问题" />
      <el-checkbox v-model="previewExternal">我同意本次测试的上下文发送至所选外部模型（仅公开数据可用）</el-checkbox>
      <el-button type="primary" :loading="previewing" :disabled="previewing || !previewQuestion.trim()" style="margin-top:12px" @click="runPreview">生成回答</el-button>
      <div v-if="previewAnswer" class="preview-answer">{{ previewAnswer }}</div>
      <div v-if="previewMeta" class="grant-hint">{{ previewMeta }}</div>
    </el-dialog>

    <el-dialog v-model="assistantDialog" :title="assistantForm.id ? '编辑 Assistant' : '新增 Assistant'" width="720px" destroy-on-close>
      <el-form label-width="140px">
        <el-form-item label="编码"><el-input v-model="assistantForm.code" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="assistantForm.name" /></el-form-item>
        <el-form-item label="说明"><el-input v-model="assistantForm.description" /></el-form-item>
        <el-form-item label="模型路由">
          <el-select v-model="assistantForm.modelRouteCode" style="width:100%">
            <el-option v-for="item in routes" :key="item.routeCode" :label="item.routeCode" :value="item.routeCode" />
          </el-select>
        </el-form-item>
        <el-form-item label="Prompt版本">
          <el-select v-model="assistantForm.promptVersionId" clearable filterable style="width:100%">
            <el-option v-for="item in publishedPromptVersions" :key="item.id" :label="item.label" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="允许 Tool JSON"><el-input v-model="assistantForm.allowedToolCodes" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="Knowledge JSON"><el-input v-model="assistantForm.allowedKnowledgeSpaces" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="最高数据等级">
          <el-select v-model="assistantForm.maxDataLevel" style="width:100%">
            <el-option v-for="value in dataLevels" :key="value" :label="value" :value="value" />
          </el-select>
        </el-form-item>
        <el-form-item label="最大 Tool 轮数"><el-input-number v-model="assistantForm.maxToolRounds" :min="0" :max="5" /></el-form-item>
        <el-form-item label="会话策略 JSON"><el-input v-model="assistantForm.conversationPolicy" type="textarea" :rows="3" /></el-form-item>
        <el-form-item label="启用"><el-switch v-model="assistantForm.enabled" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="assistantDialog=false">取消</el-button><el-button type="primary" :loading="submitting" @click="saveAssistant">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import {
  getAiProviders, createAiProvider, updateAiProvider, testAiProvider,
  getAiModels, createAiModel, updateAiModel,
  getAiRoutes, createAiRoute, updateAiRoute,
  getAiPrompts, createAiPrompt, updateAiPrompt, getAiPromptVersions, createAiPromptVersion, publishAiPromptVersion,
  getAiAssistants, createAiAssistant, updateAiAssistant,
  getAiAssistantGrants, getAiAssistantGrantOptions, saveAiAssistantGrants, previewAiAssistant,
  type AiAssistantGrant, type AiAssistantGrantOption,
  getAiUsage, getAiAudit,
  type AiProvider, type AiProviderSaveInput, type AiModel, type AiModelSaveInput,
  type AiModelRoute, type AiModelRouteSaveInput, type AiPrompt, type AiPromptVersion,
  type AiAssistant, type AiUsage, type AiAudit
} from '@/api/ai-platform'
import { useUserStore } from '@/stores/user'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

const dataLevels = ['PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED'] as const

const userStore = useUserStore()
const canManage = computed(() => userStore.hasPermission('ai.platform.manage'))
const canAudit = computed(() => userStore.hasPermission('ai.platform.audit'))
const activeTab = ref('providers')
const loading = reactive({ providers:false, models:false, routes:false, prompts:false, assistants:false, versions:false, usage:false, audit:false })
const loadErrors = reactive<Record<string, boolean>>({})
const submitting = ref(false)
const testingProvider = ref('')
const publishingVersionId = ref('')
const loadingGrantsId = ref('')

const providers = ref<AiProvider[]>([])
const models = ref<AiModel[]>([])
const routes = ref<AiModelRoute[]>([])
const prompts = ref<AiPrompt[]>([])
const assistants = ref<AiAssistant[]>([])
const promptVersions = ref<AiPromptVersion[]>([])
const allPublishedVersions = ref<Array<{ id:string; label:string }>>([])

const usage = reactive<{items:AiUsage[];total:number}>({ items:[], total:0 })
const audit = reactive<{items:AiAudit[];total:number}>({ items:[], total:0 })
const usageQuery = reactive({ pageIndex:1, pageSize:20, modelCode:'', assistantCode:'', success: undefined as boolean | undefined })
const auditQuery = reactive({ pageIndex:1, pageSize:20, assistantCode:'', toolCode:'', success: undefined as boolean | undefined })

const providerDialog = ref(false)
const providerForm = reactive<AiProviderSaveInput & { id?:string; hasSecret?:boolean }>({
  code:'', name:'', providerType:'ollama', baseUrl:'', secretRef:'', secretValue:'', clearSecret:false, enabled:true, config:'{}'
})
const modelDialog = ref(false)
const modelForm = reactive<AiModelSaveInput & {id?:string}>({
  providerId:'', code:'', remoteModel:'', displayName:'', capabilities:'["chat"]', contextLength:4096, dataLevelMax:'CONFIDENTIAL', enabled:true, config:'{}'
})
const routeDialog = ref(false)
const routeForm = reactive<AiModelRouteSaveInput & {id?:string}>({
  routeCode:'', primaryModelCode:'', fallbackModelCode:null, maxDataLevel:'CONFIDENTIAL', enabled:true
})
const promptDialog = ref(false)
const promptForm = reactive<{id?:string;code:string;name:string;description:string}>({ code:'', name:'', description:'' })
const versionsDrawer = ref(false)
const versionDialog = ref(false)
const versionPrompt = ref<AiPrompt | null>(null)
const versionForm = reactive({ systemPrompt:'', outputPolicy:'', dataSafetyPolicy:'', variables:'[]' })
const assistantDialog = ref(false)
const grantsDialog = ref(false)
const previewDialog = ref(false)
const activeAssistant = ref<AiAssistant|null>(null)
const availableRoles = ref<AiAssistantGrantOption[]>([])
const availableOrgs = ref<AiAssistantGrantOption[]>([])
const assistantGrants = ref<AiAssistantGrant[]>([])
const previewQuestion = ref('')
const previewExternal = ref(false)
const previewAnswer = ref('')
const previewMeta = ref('')
const previewing = ref(false)
const assistantForm = reactive<any>({
  id:undefined, code:'', name:'', description:'', promptVersionId:null, modelRouteCode:'',
  allowedToolCodes:'[]', allowedKnowledgeSpaces:'[]', maxDataLevel:'CONFIDENTIAL', maxToolRounds:0,
  conversationPolicy:'{}', enabled:true
})
const publishedPromptVersions = computed(() => allPublishedVersions.value)

async function loadProviders() {
  loading.providers=true; loadErrors.providers=false
  try { providers.value = await getAiProviders() }
  catch { loadErrors.providers=true; providers.value=[] }
  finally { loading.providers=false }
}
async function loadModels() {
  loading.models=true; loadErrors.models=false
  try { models.value = await getAiModels() }
  catch { loadErrors.models=true; models.value=[] }
  finally { loading.models=false }
}
async function loadRoutes() {
  loading.routes=true; loadErrors.routes=false
  try { routes.value = await getAiRoutes() }
  catch { loadErrors.routes=true; routes.value=[] }
  finally { loading.routes=false }
}
async function loadPrompts() {
  loading.prompts=true; loadErrors.prompts=false
  try { prompts.value = await getAiPrompts() }
  catch { loadErrors.prompts=true; prompts.value=[] }
  finally { loading.prompts=false }
}
async function loadAssistants() {
  loading.assistants=true; loadErrors.assistants=false
  try { assistants.value = await getAiAssistants() }
  catch { loadErrors.assistants=true; assistants.value=[] }
  finally { loading.assistants=false }
}
let usageRequestId = 0
async function loadUsage() {
  const requestId=++usageRequestId
  loading.usage=true; loadErrors.usage=false
  try {
    const data = await getAiUsage({ ...usageQuery })
    if(requestId!==usageRequestId)return
    usage.items=data.items; usage.total=data.totalCount
  } catch {
    if(requestId!==usageRequestId)return
    loadErrors.usage=true; usage.items=[]; usage.total=0
  } finally { if(requestId===usageRequestId)loading.usage=false }
}
async function searchUsage() {
  usageQuery.pageIndex=1
  await loadUsage()
}
let auditRequestId = 0
async function loadAudit() {
  const requestId=++auditRequestId
  loading.audit=true; loadErrors.audit=false
  try {
    const data = await getAiAudit({ ...auditQuery })
    if(requestId!==auditRequestId)return
    audit.items=data.items; audit.total=data.totalCount
  } catch {
    if(requestId!==auditRequestId)return
    loadErrors.audit=true; audit.items=[]; audit.total=0
  } finally { if(requestId===auditRequestId)loading.audit=false }
}
async function searchAudit() {
  auditQuery.pageIndex=1
  await loadAudit()
}
async function reloadActive() {
  if(activeTab.value==='usage' || activeTab.value==='audit') {
    if(!canAudit.value)return
  } else if(!canManage.value) {
    if(canAudit.value) {
      activeTab.value='usage'
      await loadUsage()
    }
    return
  }
  const map:Record<string,()=>Promise<void>> = { providers:loadProviders, models:loadModels, routes:loadRoutes, prompts:loadPrompts, assistants:loadAssistants, usage:loadUsage, audit:loadAudit }
  await map[activeTab.value]?.()
}
async function onTabChange(name:string|number) {
  activeTab.value=String(name)
  await reloadActive()
}

function openProvider(row?:AiProvider) {
  Object.assign(providerForm, row ? {
    id:row.id, code:row.code, name:row.name, providerType:row.providerType, baseUrl:row.baseUrl||'',
    secretRef:row.secretRef||'', secretValue:'', clearSecret:false, hasSecret:row.hasSecret, enabled:row.enabled, config:row.config
  } : { id:undefined, code:'', name:'', providerType:'ollama', baseUrl:'http://127.0.0.1:11434', secretRef:'', secretValue:'', clearSecret:false, hasSecret:false, enabled:true, config:'{}' })
  providerDialog.value=true
}
async function saveProvider() {
  if(submitting.value)return
  submitting.value=true
  try {
    const input:AiProviderSaveInput = {
      code:providerForm.code, name:providerForm.name, providerType:providerForm.providerType, baseUrl:providerForm.baseUrl,
      secretRef:providerForm.secretRef||null, secretValue:providerForm.secretValue||null, clearSecret:providerForm.clearSecret,
      enabled:providerForm.enabled, config:providerForm.config
    }
    if (providerForm.id) await updateAiProvider(providerForm.id,input); else await createAiProvider(input)
    ElMessage.success('Provider 已保存并即时生效')
    providerDialog.value=false; await loadProviders()
  } finally { submitting.value=false }
}
async function handleTestProvider(row:AiProvider) {
  if(testingProvider.value)return
  testingProvider.value=row.id
  try {
    const result=await testAiProvider(row.id)
    result.success ? ElMessage.success(`${result.message} ${result.durationMs}ms`) : ElMessage.warning(result.message)
  } finally { testingProvider.value='' }
}

function openModel(row?:AiModel) {
  Object.assign(modelForm,row ? {
    id:row.id, providerId:row.providerId, code:row.code, remoteModel:row.remoteModel, displayName:row.displayName,
    capabilities:row.capabilities, contextLength:row.contextLength??4096, dataLevelMax:row.dataLevelMax, enabled:row.enabled, config:row.config
  } : { id:undefined, providerId:providers.value[0]?.id||'', code:'', remoteModel:'', displayName:'', capabilities:'["chat"]', contextLength:4096, dataLevelMax:'CONFIDENTIAL', enabled:true, config:'{}' })
  modelDialog.value=true
}
async function saveModel() {
  if(submitting.value)return
  submitting.value=true
  try {
    const input={ providerId:modelForm.providerId, code:modelForm.code, remoteModel:modelForm.remoteModel, displayName:modelForm.displayName,
      capabilities:modelForm.capabilities, contextLength:modelForm.contextLength, dataLevelMax:modelForm.dataLevelMax, enabled:modelForm.enabled, config:modelForm.config }
    if(modelForm.id) await updateAiModel(modelForm.id,input); else await createAiModel(input)
    ElMessage.success('模型已保存'); modelDialog.value=false; await loadModels()
  } finally { submitting.value=false }
}

function openRoute(row?:AiModelRoute) {
  Object.assign(routeForm,row ? { ...row } : { id:undefined, routeCode:'', primaryModelCode:models.value[0]?.code||'', fallbackModelCode:null, maxDataLevel:'CONFIDENTIAL', enabled:true })
  routeDialog.value=true
}
async function saveRoute() {
  if(submitting.value)return
  submitting.value=true
  try {
    const input={ routeCode:routeForm.routeCode, primaryModelCode:routeForm.primaryModelCode, fallbackModelCode:routeForm.fallbackModelCode||null, maxDataLevel:routeForm.maxDataLevel, enabled:routeForm.enabled }
    if(routeForm.id) await updateAiRoute(routeForm.id,input); else await createAiRoute(input)
    ElMessage.success('逻辑路由已保存并即时生效'); routeDialog.value=false; await loadRoutes()
  } finally { submitting.value=false }
}

function openPrompt(row?:AiPrompt) {
  Object.assign(promptForm,row ? {id:row.id,code:row.code,name:row.name,description:row.description||''}:{id:undefined,code:'',name:'',description:''})
  promptDialog.value=true
}
async function savePrompt() {
  if(submitting.value)return
  submitting.value=true
  try {
    const input={code:promptForm.code,name:promptForm.name,description:promptForm.description||null}
    if(promptForm.id) await updateAiPrompt(promptForm.id,input); else await createAiPrompt(input)
    ElMessage.success('Prompt 已保存'); promptDialog.value=false; await loadPrompts()
  } finally { submitting.value=false }
}
let versionRequestId = 0
function closePromptVersions() {
  versionRequestId++
  promptVersions.value=[]
  versionPrompt.value=null
  loading.versions=false
  loadErrors.versions=false
}
async function openPromptVersions(row:AiPrompt) {
  const requestId=++versionRequestId
  versionPrompt.value=row; versionsDrawer.value=true; loading.versions=true
  loadErrors.versions=false
  promptVersions.value=[]
  try {
    const versions=await getAiPromptVersions(row.id)
    if(requestId===versionRequestId && versionsDrawer.value)promptVersions.value=versions
  } catch {
    if(requestId===versionRequestId)loadErrors.versions=true
  } finally { if(requestId===versionRequestId)loading.versions=false }
}
async function saveVersion() {
  if(!versionPrompt.value || submitting.value)return
  const prompt=versionPrompt.value
  submitting.value=true
  try {
    await createAiPromptVersion(prompt.id,{...versionForm})
    ElMessage.success('草稿版本已创建'); versionDialog.value=false
    Object.assign(versionForm,{systemPrompt:'',outputPolicy:'',dataSafetyPolicy:'',variables:'[]'})
    if(versionsDrawer.value && versionPrompt.value?.id===prompt.id)await openPromptVersions(prompt)
    await loadPrompts()
  } finally { submitting.value=false }
}
async function publishVersion(row:AiPromptVersion) {
  if(!versionPrompt.value || publishingVersionId.value)return
  const prompt=versionPrompt.value
  publishingVersionId.value=row.id
  try {
    try {
      await ElMessageBox.confirm(`发布 v${row.versionNo} 后，当前已发布版本会冻结。确认继续？`,'发布 Prompt',{type:'warning'})
    } catch { return }
    if(!versionsDrawer.value || versionPrompt.value?.id!==prompt.id)return
    await publishAiPromptVersion(prompt.id,row.id)
    ElMessage.success('Prompt 版本已发布')
    if(versionsDrawer.value && versionPrompt.value?.id===prompt.id)await openPromptVersions(prompt)
    await loadPrompts()
    await loadPublishedVersions()
  } finally { publishingVersionId.value='' }
}
async function loadPublishedVersions() {
  try {
    const publishedPrompts=prompts.value.filter(prompt=>prompt.publishedVersion)
    const lists=await Promise.all(publishedPrompts.map(async prompt=>{
      const versions=await getAiPromptVersions(prompt.id)
      return versions.filter(x=>x.status==='published' || x.status==='frozen')
        .map(version=>({id:version.id,label:`${prompt.name} · v${version.versionNo}${version.status==='frozen' ? '（历史冻结）' : ''}`}))
    }))
    allPublishedVersions.value=lists.flat()
  } catch { allPublishedVersions.value=[] }
}

function openAssistant(row?:AiAssistant) {
  Object.assign(assistantForm,row ? {...row,description:row.description||'',promptVersionId:row.promptVersionId||null} :
    {id:undefined,code:'',name:'',description:'',promptVersionId:null,modelRouteCode:routes.value[0]?.routeCode||'',allowedToolCodes:'[]',allowedKnowledgeSpaces:'[]',maxDataLevel:'CONFIDENTIAL',maxToolRounds:0,conversationPolicy:'{}',enabled:true})
  assistantDialog.value=true
}
async function saveAssistant() {
  if(submitting.value)return
  submitting.value=true
  try {
    const {id,...input}=assistantForm
    if(id) await updateAiAssistant(id,input); else await createAiAssistant(input)
    ElMessage.success('Assistant 已保存'); assistantDialog.value=false; await loadAssistants()
  } finally { submitting.value=false }
}

let grantRequestId = 0
function invalidateGrants() {
  grantRequestId++
  loadingGrantsId.value=''
}
async function openGrants(assistant:AiAssistant) {
  const requestId=++grantRequestId
  loadingGrantsId.value=assistant.id
  try {
    const [grants, options]=await Promise.all([getAiAssistantGrants(assistant.id), getAiAssistantGrantOptions()])
    if(requestId!==grantRequestId)return
    activeAssistant.value=assistant
    assistantGrants.value=grants
    availableRoles.value=options.roles
    availableOrgs.value=options.orgs
    grantsDialog.value=true
  } finally { if(requestId===grantRequestId)loadingGrantsId.value='' }
}
async function saveGrants() {
  if(!activeAssistant.value || submitting.value)return
  if(assistantGrants.value.some(x=>!x.roleId)){ElMessage.warning('请先选择角色');return}
  const assistantId=activeAssistant.value.id
  const requestId=grantRequestId
  const grants=assistantGrants.value.map(grant=>({...grant}))
  submitting.value=true
  try {
    await saveAiAssistantGrants(assistantId,grants)
    ElMessage.success('助手授权已保存')
    if(requestId===grantRequestId && activeAssistant.value?.id===assistantId)grantsDialog.value=false
  } finally { submitting.value=false }
}
let previewRequestId = 0
function invalidatePreview() {
  previewRequestId++
  previewing.value=false
}
function openPreview(assistant:AiAssistant) {
  invalidatePreview()
  activeAssistant.value=assistant
  previewQuestion.value=''
  previewExternal.value=false
  previewAnswer.value=''
  previewMeta.value=''
  previewDialog.value=true
}
async function runPreview() {
  if(!activeAssistant.value || previewing.value || !previewQuestion.value.trim())return
  const requestId=++previewRequestId
  const assistantId=activeAssistant.value.id
  previewing.value=true
  previewAnswer.value=''
  previewMeta.value=''
  try {
    const result=await previewAiAssistant(assistantId,previewQuestion.value,previewExternal.value)
    if(requestId!==previewRequestId || !previewDialog.value)return
    previewAnswer.value=result.content
    previewMeta.value=`${result.modelCode} · ${result.durationMs}ms · Token ${result.inputTokens??'-'} / ${result.outputTokens??'-'}`
  } finally {
    if(requestId===previewRequestId)previewing.value=false
  }
}

onMounted(async()=>{
  if(canManage.value) {
    await Promise.all([loadProviders(),loadModels(),loadRoutes(),loadPrompts()])
    await loadPublishedVersions()
  } else if(canAudit.value) {
    activeTab.value='usage'
    await loadUsage()
  }
})
</script>

<style scoped>
.ai-platform-page{padding:16px;display:flex;flex-direction:column;gap:16px}
.grant-hint{font-size:13px;color:var(--el-text-color-secondary);margin-bottom:14px}
.grant-row{display:flex;gap:12px;margin-bottom:12px}
.grant-row .el-select{flex:1}
.preview-answer{white-space:pre-wrap;margin-top:16px;padding:16px;border:1px solid var(--el-border-color);border-radius:6px}
.page-header{display:flex;justify-content:space-between;align-items:flex-start}
.page-header h2{margin:0 0 8px;font-size:22px}
.page-header p{margin:0;color:var(--el-text-color-secondary)}
.main-card{min-height:560px}
.toolbar{display:flex;justify-content:flex-end;gap:10px;margin:0 0 12px}
.toolbar.filters{justify-content:flex-start}
.pager{justify-content:flex-end;margin-top:14px}
.hint{font-size:12px;color:var(--el-text-color-secondary);margin-top:6px}
:deep(.el-table .cell){line-height:1.45}
</style>
