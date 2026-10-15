<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { useAuthStore } from '@/stores/auth';
import {
  listAssistants,listConversations,createConversation,getConversation,listMessages,archiveConversation,streamMessage,
  type AssistantOption,type AiConversation,type AiMessage,type AiStreamEvent,
} from '@/api/modules/ai-workbench';

const assistants=ref<AssistantOption[]>([]);
const auth=useAuthStore();
const conversations=ref<AiConversation[]>([]);
const active=ref<AiConversation|null>(null);
const messages=ref<AiMessage[]>([]);
const selectedAssistant=ref('');
const content=ref('');
const allowExternalProcessing=ref(false);
const loading=ref(false);
const busy=ref(false);
const creating=ref(false);
const loadingConversations=ref(false);
const loadingMessages=ref(false);
const error=ref('');
const drawerOpen=ref(false);
const conversationPage=ref(1);
const hasMoreConversations=ref(false);
const messagePage=ref(1);
const hasMoreMessages=ref(false);
const latestUserMessageId=computed(()=>[...messages.value].reverse().find(message=>message.role==='user')?.id);
const canUseConversation=computed(()=>assistants.value.some(assistant=>assistant.id===active.value?.assistantId));
const canCreateConversation=computed(()=>assistants.value.some(assistant=>assistant.id===selectedAssistant.value));
let controller:AbortController|undefined;
let generation=0;
let conversationListVersion=0;
let disposed=false;

function clearSession(){
  generation++;
  conversationListVersion++;
  controller?.abort();
  controller=undefined;
  assistants.value=[];
  conversations.value=[];
  active.value=null;
  messages.value=[];
  content.value='';
  selectedAssistant.value='';
  allowExternalProcessing.value=false;
  loading.value=false;
  busy.value=false;
  creating.value=false;
  loadingConversations.value=false;
  loadingMessages.value=false;
  error.value='';
  hasMoreConversations.value=false;
  hasMoreMessages.value=false;
}
watch(()=>[auth.userId,auth.isLogin],clearSession,{flush:'sync'});

async function refreshList(){
  if(disposed || !auth.isLogin)return;
  const version=++conversationListVersion;
  const [result,options]=await Promise.all([listConversations(),listAssistants()]);
  if(disposed || version!==conversationListVersion)return;
  assistants.value=options;
  if(!options.some(option=>option.id===selectedAssistant.value))selectedAssistant.value=options[0]?.id||'';
  conversations.value=result.items;
  conversationPage.value=1;
  hasMoreConversations.value=result.totalCount>result.items.length;
}
async function loadMoreConversations(){
  if(loadingConversations.value || !hasMoreConversations.value || busy.value || creating.value)return;
  loadingConversations.value=true;
  const version=conversationListVersion;
  const next=conversationPage.value+1;
  try{
    const result=await listConversations(next);
    if(version!==conversationListVersion)return;
    conversations.value.push(...result.items);
    conversationPage.value=next;
    hasMoreConversations.value=result.totalCount>conversations.value.length;
  }catch{ if(version===conversationListVersion)ElMessage.error('加载历史会话失败，请重试'); }
  finally{ if(version===conversationListVersion)loadingConversations.value=false; }
}
async function loadOlderMessages(){
  if(!active.value||busy.value||loadingMessages.value||!hasMoreMessages.value)return;
  loadingMessages.value=true;
  const id=active.value.id;
  const current=generation;
  const next=messagePage.value+1;
  try{
    const result=await listMessages(id,next);
    if(active.value?.id!==id || current!==generation)return;
    messages.value=[...result.items,...messages.value];
    messagePage.value=next;
    hasMoreMessages.value=result.totalCount>messages.value.length;
  }catch{ if(current===generation)ElMessage.error('加载历史消息失败，请重试'); }
  finally{ if(current===generation)loadingMessages.value=false; }
}
async function openConversation(id:string){
  if(disposed || !auth.isLogin)return;
  if(busy.value){
    ElMessage.warning('请先停止当前回答，再切换会话');
    return;
  }
  const current=++generation;
  loading.value=true;
  error.value='';
  try{
    const [conversation,history]=await Promise.all([getConversation(id),listMessages(id)]);
    if(current!==generation)return;
    active.value=conversation;
    content.value='';
    allowExternalProcessing.value=false;
    messages.value=history.items;
    messagePage.value=1;
    hasMoreMessages.value=history.totalCount>history.items.length;
    if(assistants.value.some(assistant=>assistant.id===conversation.assistantId))
      selectedAssistant.value=conversation.assistantId;
    drawerOpen.value=false;
  }catch{ if(current===generation)error.value='暂时无法读取对话'; }
  finally{ if(current===generation)loading.value=false; }
}
async function newConversation(){
  if(!canCreateConversation.value || busy.value || loading.value || creating.value)return;
  creating.value=true;
  const current=generation;
  try{
    const id=await createConversation(selectedAssistant.value);
    if(disposed || current!==generation)return;
    await refreshList();
    if(disposed || current!==generation)return;
    await openConversation(id);
  }catch{ if(!disposed && current===generation)ElMessage.error('新建对话失败，请重试'); }
  finally{ if(!disposed)creating.value=false; }
}
async function send(retryId?:string){
  if(!active.value || !canUseConversation.value || busy.value || loading.value || creating.value || (!retryId && !content.value.trim()))return;
  const conversationId=active.value.id;
  const text=content.value.trim();
  const current=++generation;
  busy.value=true;
  error.value='';
  const requestController=new AbortController();
  controller=requestController;
  if(!retryId){
    messages.value.push({id:'pending-user',role:'user',content:text,status:'completed',createdAt:new Date().toISOString()});
  }
  let assistantId='pending-assistant';
  messages.value.push({id:assistantId,role:'assistant',content:'',status:'pending',createdAt:new Date().toISOString()});
  try{
    await streamMessage(conversationId,{clientMessageId:retryId?undefined:crypto.randomUUID(),content:text,
      retryMessageId:retryId,allowExternalProcessing:allowExternalProcessing.value},(event:AiStreamEvent)=>{
      if(current!==generation)return;
      if(event.event==='message.started'){
        if(!retryId)content.value='';
        assistantId=event.data.messageId;
        const record=messages.value.find(x=>x.id==='pending-assistant');
        if(record)record.id=assistantId;
      }
      if(event.event==='content.delta'){
        const record=messages.value.find(x=>x.id===assistantId);
        if(record)record.content+=event.data.content;
      }
      if(event.event==='message.completed'){
        const record=messages.value.find(x=>x.id===assistantId);
        if(record)record.status='completed';
      }
    },requestController.signal);
  }catch(cause){
    if(current===generation)error.value=requestController.signal.aborted?'回答已停止，请刷新查看状态':cause instanceof Error?cause.message:'生成失败';
  }finally{
    if(current===generation){
      controller=undefined;
      allowExternalProcessing.value=false;
      try{
        await Promise.all([refreshList(),listMessages(conversationId).then(result=>{
          if(current===generation){
            messages.value=result.items;
            messagePage.value=1;
            hasMoreMessages.value=result.totalCount>result.items.length;
          }
        })]);
      }catch{
        if(current===generation)error.value='消息已提交，请刷新会话查看最新状态';
      }finally{
        if(current===generation)busy.value=false;
      }
    }
  }
}
async function archive(){
  if(!active.value || busy.value || loading.value || creating.value)return;
  const conversation=active.value;
  let current=generation;
  try{
    await ElMessageBox.confirm(`归档对话“${conversation.title}”？`,'归档对话');
    if(current!==generation)return;
    await archiveConversation(conversation.id);
    if(current!==generation)return;
    current=++generation;
    active.value=null;
    messages.value=[];
    content.value='';
    allowExternalProcessing.value=false;
    await refreshList();
    ElMessage.success('已归档');
  }catch(cause){if(cause!=='cancel' && cause!=='close' && current===generation)error.value='暂时无法归档对话，请重试';}
}
async function refreshWorkbench(){
  if(busy.value || loading.value || creating.value)return;
  const current=generation;
  loading.value=true;
  error.value='';
  try{
    await refreshList();
    if(current===generation && active.value)await openConversation(active.value.id);
  }catch{if(current===generation)error.value='暂时无法加载助手和会话，请刷新重试';}
  finally{if(current===generation)loading.value=false;}
}
onMounted(refreshWorkbench);
onBeforeUnmount(()=>{disposed=true;clearSession()});
</script>

<template>
  <div class="ai-workbench">
    <aside class="conversation-nav" :class="{opened:drawerOpen}">
      <h3>AI 工作台</h3>
      <el-select v-model="selectedAssistant" filterable placeholder="选择助手" :disabled="busy || loading || creating">
        <el-option v-for="assistant in assistants" :key="assistant.id" :value="assistant.id" :label="assistant.name" />
      </el-select>
      <el-button type="primary" :loading="creating" :disabled="!canCreateConversation || busy || loading || creating" @click="newConversation">新建对话</el-button>
      <div class="nav-label">最近的对话</div>
      <button v-for="item in conversations" :key="item.id" class="conversation-item"
        :class="{selected:active?.id===item.id}" @click="openConversation(item.id)">{{ item.title }}</button>
      <el-button v-if="hasMoreConversations" text :loading="loadingConversations" :disabled="busy || creating" @click="loadMoreConversations">加载更早会话</el-button>
      <p v-if="!conversations.length" class="muted">还没有历史对话</p>
    </aside>
    <main class="conversation-main" v-loading="loading">
      <header class="conversation-header">
        <el-button text class="nav-toggle" @click="drawerOpen=!drawerOpen">会话</el-button>
        <strong>{{ active?.assistantName || '选择助手开始对话' }}</strong>
        <div>
          <el-button text :disabled="busy || loading || creating" @click="refreshWorkbench">刷新</el-button>
          <el-button v-if="active" text :disabled="busy || loading || creating" @click="archive">归档</el-button>
        </div>
      </header>
      <p v-if="error" class="failed workbench-error" role="alert">{{error}}</p>
      <div v-if="!active" class="conversation-empty">
        <h2>开始使用 AI 助手</h2>
        <p>先在左侧选择已授权的助手，然后新建会话。</p>
        <p v-if="!assistants.length">当前没有可使用的助手，请联系管理员授予相应角色及组织权限。</p>
      </div>
      <template v-else>
        <div class="conversation-messages">
          <el-button v-if="hasMoreMessages" text :loading="loadingMessages" :disabled="busy" @click="loadOlderMessages">加载更早消息</el-button>
          <div v-for="message in messages" :key="message.id" class="message" :class="message.role">
            <div class="message-heading">{{ message.role==='user'?'我':'助手' }}</div>
            <div class="message-text">{{ message.content || (message.status==='pending'?'正在生成…':'') }}</div>
            <div v-if="message.status==='failed'" class="failed">
              本次回答失败
              <el-button v-if="message.replyToId===latestUserMessageId && canUseConversation" type="danger" link :disabled="busy || loading" @click="send(message.replyToId)">重新生成</el-button>
            </div>
          </div>
        </div>
        <footer class="composer">
          <p v-if="!canUseConversation" class="muted">当前助手已不可用或无使用权限。你仍可查看此会话的历史消息。</p>
          <el-input v-model="content" type="textarea" :rows="3" maxlength="4000" show-word-limit
            :disabled="busy || loading || !canUseConversation" placeholder="输入问题，Ctrl+Enter 发送" @keydown.ctrl.enter.prevent="send()" />
          <el-checkbox v-model="allowExternalProcessing" :disabled="busy || loading || !canUseConversation">
            我同意本次对话的上下文发送至所选外部模型（仅公开数据可用）
          </el-checkbox>
          <div class="composer-actions">
            <span class="muted">助手不会自动读取业务数据或执行操作</span>
            <el-button v-if="busy && controller" @click="controller?.abort()">停止</el-button>
            <el-button v-else type="primary" :loading="busy" :disabled="busy || creating || !content.trim() || loading || !canUseConversation" @click="send()">发送</el-button>
          </div>
        </footer>
      </template>
    </main>
  </div>
</template>

<style scoped>
.ai-workbench{display:flex;min-height:calc(100vh - 160px);max-width:1400px;margin:20px auto;border:1px solid var(--el-border-color);border-radius:8px;overflow:hidden}
.conversation-nav{width:260px;flex-shrink:0;background:var(--el-fill-color-light);padding:20px;display:flex;flex-direction:column;gap:12px;border-right:1px solid var(--el-border-color)}
.conversation-nav h3{font-size:18px;margin:0 0 8px}
.nav-label{font-size:12px;color:var(--el-text-color-secondary);margin-top:12px}
.conversation-item{text-align:left;background:transparent;border:0;border-radius:6px;padding:10px;cursor:pointer;color:var(--el-text-color-primary);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.conversation-item.selected,.conversation-item:hover{background:var(--el-fill-color)}
.conversation-main{display:flex;flex:1;min-width:0;flex-direction:column;min-height:650px}
.conversation-header{height:64px;border-bottom:1px solid var(--el-border-color);display:flex;align-items:center;justify-content:space-between;padding:0 24px}
.workbench-error{margin:12px 24px}
.conversation-messages{flex:1;overflow:auto;padding:24px max(24px,calc((100% - 760px)/2));display:flex;flex-direction:column;gap:24px}
.message{max-width:100%}.message.user{align-self:flex-end;background:var(--el-fill-color-light);padding:14px;border-radius:8px;max-width:82%}
.message-heading{font-size:12px;color:var(--el-text-color-secondary);margin-bottom:8px}.message-text{font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8}
.composer{padding:16px max(24px,calc((100% - 760px)/2));border-top:1px solid var(--el-border-color)}
.composer-actions{display:flex;justify-content:space-between;align-items:center;margin-top:10px}.muted{font-size:12px;color:var(--el-text-color-secondary)}.failed{color:var(--el-color-danger);font-size:13px}
.conversation-empty{margin:auto;text-align:center;color:var(--el-text-color-secondary);padding:30px}.conversation-empty h2{color:var(--el-text-color-primary)}.nav-toggle{display:none}
@media(max-width:850px){.conversation-nav{display:none}.conversation-nav.opened{display:flex;position:absolute;z-index:3;top:90px;bottom:0;box-shadow:0 8px 24px #0002}.nav-toggle{display:inline-flex}.ai-workbench{margin:0;border:0;border-radius:0}}
</style>
