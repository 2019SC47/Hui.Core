import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uniAppRoot = path.resolve(__dirname, '..');

function loadTsModule(relativePath) {
  const filePath = path.join(uniAppRoot, relativePath);
  let source = fs.readFileSync(filePath, 'utf8');
  // Strip import statements referencing other project aliases or modules
  source = source.replace(/import\s+[^;]+from\s+['"][^'"]+['"];?/g, '');
  source = source.replace(/export\s+type\s+[^;]+;/g, '');

  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const loaded = { exports: {} };
  const fn = new Function('exports', 'module', transpiled);
  fn(loaded.exports, loaded);
  return loaded.exports;
}

console.log('>>> [UniApp] 运行 Poll 草稿校验、Chat 消息模型与断线补拉同步测试...');

// --- 1. Poll 契约与草稿校验测试 ---
const pollModule = loadTsModule('src/utils/poll.ts');
const {
  POLL_MAX_OPTIONS,
  POLL_MIN_OPTIONS,
  POLL_TITLE_MAX_LENGTH,
  POLL_OPTION_MAX_LENGTH,
  createEmptyPollDraft,
  validatePollDraft,
  toCreatePollInput,
} = pollModule;

assert.equal(POLL_MIN_OPTIONS, 2, 'POLL_MIN_OPTIONS 必须为 2');
assert.equal(POLL_MAX_OPTIONS, 10, 'POLL_MAX_OPTIONS 必须为 10');
assert.equal(POLL_TITLE_MAX_LENGTH, 300, '标题上限 300 字符');
assert.equal(POLL_OPTION_MAX_LENGTH, 500, '选项上限 500 字符');

// 初始空草稿
const emptyDraft = createEmptyPollDraft();
assert.equal(emptyDraft.title, '');
assert.equal(emptyDraft.choiceMode, 'single');
assert.equal(validatePollDraft(emptyDraft), '请填写投票标题');

// 标题超长
const longTitleDraft = { ...emptyDraft, title: 'A'.repeat(301) };
assert.ok(validatePollDraft(longTitleDraft)?.includes('最多 300 个字符'));

// 选项数不足
const lackOptionsDraft = { ...emptyDraft, title: '正常标题', options: ['选项一'] };
assert.ok(validatePollDraft(lackOptionsDraft)?.includes('至少需要 2 个选项'));

// 选项数超标 (>10)
const tooManyOptions = { ...emptyDraft, title: '正常标题', options: Array.from({ length: 11 }, (_, i) => `选项${i}`) };
assert.ok(validatePollDraft(tooManyOptions)?.includes('最多 10 个选项'));

// 单选项超长 (>500)
const longOptionDraft = { ...emptyDraft, title: '正常标题', options: ['选项一', 'B'.repeat(501)] };
assert.ok(validatePollDraft(longOptionDraft)?.includes('最多 500 个字符'));

// 多选范围校验
const invalidMultiDraft = {
  ...emptyDraft,
  title: '多选投票',
  choiceMode: 'multiple',
  minChoices: 3,
  maxChoices: 2,
  options: ['A', 'B', 'C'],
};
assert.ok(validatePollDraft(invalidMultiDraft)?.includes('不能小于最少选择数'));

const overLimitMultiDraft = {
  ...emptyDraft,
  title: '多选投票',
  choiceMode: 'multiple',
  minChoices: 1,
  maxChoices: 5,
  options: ['A', 'B'],
};
assert.ok(validatePollDraft(overLimitMultiDraft)?.includes('不能超过选项数'));

// 合法草稿转换
const validDraft = {
  title: '  周末去哪玩？  ',
  description: '   ',
  choiceMode: 'single',
  minChoices: 1,
  maxChoices: 1,
  allowChange: true,
  options: ['  爬山  ', ' 露营 ', '   '],
};
assert.equal(validatePollDraft(validDraft), null, '合法单选应当通过校验');
const createInput = toCreatePollInput(validDraft);
assert.equal(createInput.title, '周末去哪玩？');
assert.equal(createInput.description, null, '空描述必须格式化为 null');
assert.equal(createInput.options.length, 2, '空白选项自动过滤');
assert.deepEqual(createInput.options, [{ text: '爬山' }, { text: '露营' }]);
assert.equal(createInput.allowChange, true);
console.log('[PASS] Poll 投票规则与转输入契约验证全部通过');

// --- 2. Chat 消息与撤回模型测试 ---
const chatMsgModule = loadTsModule('src/utils/chat-message.ts');
const {
  RECALL_WINDOW_MINUTES,
  CHAT_MESSAGE_TYPE,
  toDurationSeconds,
  canRecall,
  messagePreviewText,
  validateGroupProfile,
} = chatMsgModule;

assert.equal(RECALL_WINDOW_MINUTES, 2);
assert.equal(toDurationSeconds(0), 1, '零毫秒保底 1 秒');
assert.equal(toDurationSeconds(-100), 1, '负时长保底 1 秒');
assert.equal(toDurationSeconds(1400), 1, '四舍五入下取整');
assert.equal(toDurationSeconds(1600), 2, '四舍五入上取整');

const dummyMsg = { id: 'msg-1', senderId: 'user-100', messageType: 'text', content: '你好' };
assert.equal(canRecall(dummyMsg, 'user-100'), true, '本人未撤回消息可撤回');
assert.equal(canRecall(dummyMsg, 'user-200'), false, '非本人不能撤回');
assert.equal(canRecall({ ...dummyMsg, messageType: 'recalled' }, 'user-100'), false, '已撤回不能二次撤回');

assert.equal(messagePreviewText({ ...dummyMsg, messageType: 'recalled' }), '[消息已撤回]');
assert.equal(messagePreviewText({ ...dummyMsg, messageType: 'image' }), '[图片]');
assert.equal(messagePreviewText({ ...dummyMsg, messageType: 'file', content: 'spec.pdf' }), 'spec.pdf');
assert.equal(messagePreviewText({ ...dummyMsg, messageType: 'voice' }), '[语音]');

assert.equal(validateGroupProfile(''), '群名称不能为空。');
assert.equal(validateGroupProfile('  '), '群名称不能为空。');
assert.equal(validateGroupProfile('A'.repeat(101)), '群名称最多 100 个字符。');
assert.equal(validateGroupProfile('研发群', 'B'.repeat(501)), '群头像地址最多 500 个字符。');
assert.equal(validateGroupProfile('产品研发群', 'https://avatar.com/1.png'), '');
console.log('[PASS] Chat 消息与撤回模型验证全部通过');

// --- 3. Chat 断线补拉与游标推进测试 ---
const chatSyncModule = loadTsModule('src/utils/chat-sync.ts');
const {
  SYNC_LIMIT,
  SYNC_MAX_ROUNDS,
  maxChangeSequence,
  hasSequenceGap,
  advanceCursor,
  mergeMessages,
  shouldContinueSync,
} = chatSyncModule;

assert.equal(SYNC_LIMIT, 100);
assert.equal(SYNC_MAX_ROUNDS, 10);

const msgs = [
  { id: '1', sequence: 10, changeSequence: 105 },
  { id: '2', sequence: 11, changeSequence: 90 },
  { id: '3', sequence: 12, changeSequence: 120 },
];
assert.equal(maxChangeSequence(msgs), 120);

// 空洞跳号断言
assert.equal(hasSequenceGap(0, { changeSequence: 50 }), false, '游标为 0 时不报跳号');
assert.equal(hasSequenceGap(10, { changeSequence: 11 }), false, '连续消息不跳号');
assert.equal(hasSequenceGap(10, { changeSequence: 12 }), true, '跳过号报跳号以触发补拉');

// 游标单向递增
assert.equal(advanceCursor(100, { nextChangeSequence: 90, nextSequence: 95 }), 100);
assert.equal(advanceCursor(100, { nextChangeSequence: 110, nextSequence: 105 }), 110);

// 消息列表合并与排序
const baseRows = [
  { id: 'm1', sequence: 1, content: '初' },
  { id: 'm2', sequence: 3, content: '末' },
];
const incoming = [
  { id: 'm1', sequence: 1, content: '初(已改)' },
  { id: 'm3', sequence: 2, content: '中' },
];
const merged = mergeMessages(baseRows, incoming);
assert.equal(merged.length, 3);
assert.deepEqual(merged.map((m) => m.id), ['m1', 'm3', 'm2'], '必须按 sequence 升序排列');
assert.equal(merged[0].content, '初(已改)', '同 ID 必须更新');

assert.equal(shouldContinueSync(10, 20, { hasMore: true }), true);
assert.equal(shouldContinueSync(20, 20, { hasMore: true }), false, '游标停滞防死循环');
console.log('[PASS] Chat 断线补拉、游标递增与排序防死循环验证全部通过');

// --- 4. 边界检查：不得引用 UniAppWork 任何私有实现 ---
const allSrcFiles = fs.readdirSync(path.join(uniAppRoot, 'src'), { recursive: true });
for (const file of allSrcFiles) {
  if (typeof file === 'string' && (file.endsWith('.ts') || file.endsWith('.vue'))) {
    const fullPath = path.join(uniAppRoot, 'src', file);
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.ok(!content.includes('UniAppWork'), `UniApp 源码禁止引用 UniAppWork: ${file}`);
  }
}
console.log('[PASS] 项目边界隔离审查通过（未交叉引用 UniAppWork）');

// --- 5. Poll 端点路径对齐 Core PollController（api/v2/polls） ---
const configSource = fs.readFileSync(path.join(uniAppRoot, 'src/config/index.ts'), 'utf8');
assert.match(configSource, /create:\s*'\/api\/v2\/polls'/, '建票端点必须为 /api/v2/polls');
assert.match(configSource, /ballots:\s*\(id: string\)\s*=>\s*`\/api\/v2\/polls\/\$\{id\}\/ballots`/, '投票提交端点');
assert.match(configSource, /myBallot:\s*\(id: string\)\s*=>\s*`\/api\/v2\/polls\/\$\{id\}\/my-ballot`/, '我的票端点');
assert.match(configSource, /bindPoll:\s*\(topicId: string, pollId: string\)\s*=>\s*`\/api\/v2\/forum\/topics\/\$\{topicId\}\/polls\/\$\{pollId\}`/, '论坛主题绑定端点');
assert.match(configSource, /bindPoll:\s*\(postId: string, pollId: string\)\s*=>\s*`\/api\/v2\/space\/posts\/\$\{postId\}\/polls\/\$\{pollId\}`/, '空间帖子绑定端点');
const pollApiSource = fs.readFileSync(path.join(uniAppRoot, 'src/api/poll.ts'), 'utf8');
assert.match(pollApiSource, /return result \?\? null/, '绑定端点裸 Guid 必须直接取用，不可二次解包');
console.log('[PASS] Poll / 论坛 / 空间绑定端点对齐 Core api/v2');

// --- 6. Chat AI 端点与详情页状态/重试接线 ---
assert.match(configSource, /ai:\s*\(sessionId: string\)\s*=>\s*`\/api\/v1\/chat\/sessions\/\$\{sessionId\}\/ai`/, 'AI 状态端点须对齐 Core ChatAiController');
assert.match(configSource, /aiModel:\s*\(sessionId: string\)\s*=>\s*`\/api\/v1\/chat\/sessions\/\$\{sessionId\}\/ai\/model`/, 'AI 模型切换端点');
assert.match(configSource, /aiRetry:\s*\(sessionId: string, sourceId: string\)\s*=>\s*`[^`]*\/ai\/replies\/\$\{sourceId\}\/retry`/, 'AI 重试端点须带 sourceId');
const chatApiSource = fs.readFileSync(path.join(uniAppRoot, 'src/api/chat.ts'), 'utf8');
assert.match(chatApiSource, /export function getAiState\(sessionId: string\): Promise<ChatAiState>/, 'getAiState 契约');
assert.match(chatApiSource, /export function setAiModel\(sessionId: string, modelCode: string\): Promise<void>/, 'setAiModel 契约');
assert.match(chatApiSource, /export function retryAiReply\(sessionId: string, sourceId: string\): Promise<void>/, 'retryAiReply 契约');
const chatDetailSource = fs.readFileSync(path.join(uniAppRoot, 'src/pages/chat/detail.vue'), 'utf8');
assert.match(chatDetailSource, /const next = await getAiState\(sessionId\.value\)[\s\S]*aiState\.value = next/, 'Chat 详情必须加载并写入 AI 状态');
assert.match(chatDetailSource, /await retryAiReply\(sessionId\.value, message\.id\)/, '失败重试必须限定 sourceMessageId 那条用户消息');
assert.match(chatDetailSource, /useChatHub\(\{/, 'Chat 详情必须集成 useChatHub');
console.log('[PASS] Chat AI 三端点与详情页状态/重试接线验证通过');

// --- 7. 平台隔离：SignalR 仅 H5，小程序走空实现回退 HTTP ---
const hubSource = fs.readFileSync(path.join(uniAppRoot, 'src/composables/use-chat-hub.ts'), 'utf8');
assert.match(hubSource, /#ifdef H5[\s\S]*import \* as signalR from '@microsoft\/signalr'/, 'signalr 只能在 #ifdef H5 内引入');
assert.match(hubSource, /let join = async \(_sessionId: string\): Promise<void> => undefined/, '非 H5 侧须给空实现回退 HTTP');
assert.ok((hubSource.match(/#ifdef H5/g) || []).length >= 2, 'SignalR 引入与连接逻辑须分别隔离');
console.log('[PASS] Chat 实时通道平台隔离验证通过（H5 SignalR / 小程序 HTTP 回退）');

console.log('>>> [UniApp] 所有测试断言 100% 通过！');
