import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * 登录面板的短信模式边界：Core 至今没有短信端点，本端不得出现假验证码与静默降级。
 * 缺陷出处：20261018 前 handleGetSmsCode 直接写死 666888 并提示「已自动填入」，
 * 提交分支还把模式静默切成密码登录，用户看到的是一个从未存在过的能力。
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(path.resolve(here, rel), 'utf8');

const authController = read('../../Core/modules/System/Hui.Core.System.HttpApi/Controllers/AuthController.cs');
const panel = read('../src/components/LoginPanel.vue');

test('Core AuthController 仍没有短信相关端点', () => {
  const templates = [...authController.matchAll(/\[Http(?:Get|Post|Put|Delete)\("([^"]*)"\)/g)].map((m) => m[1]);
  assert.ok(templates.length > 0, 'AuthController 路由模板应可解析');
  assert.equal(templates.filter((t) => /sms|code\/send/i.test(t)).length, 0);
});

test('获取验证码不给假码，只给未接入的事实', () => {
  assert.doesNotMatch(panel, /666888/, '不得再出现写死的演示验证码');
  assert.doesNotMatch(panel, /form\.smsCode\s*=\s*['"][^'"]/, '前端不得替用户填验证码（清空赋值除外）');
  const handler = panel.slice(panel.indexOf('function handleGetSmsCode'), panel.indexOf('function handleForget'));
  assert.ok(handler.includes('短信登录网关未接入'), '点击获取验证码必须说明网关未接入');
  assert.doesNotMatch(handler, /setInterval|ElMessage\.success/, '没有真实发送能力就不该跑倒计时或报成功');
});

test('短信模式提交不静默改状态', () => {
  const branch = panel.match(/else if \(mode\.value === 'sms'\) \{([\s\S]*?)\} else \{/);
  assert.ok(branch, '提交分支必须还在短信模式上');
  assert.doesNotMatch(branch[1], /mode\.value\s*=/, '不得静默切到密码登录');
  assert.doesNotMatch(branch[1], /form\.account\s*=/, '不得偷偷把手机号当账号');
  assert.ok(branch[1].includes('短信登录网关未接入'));
});

test('倒计时移除后不留无绑定的死样式', () => {
  assert.doesNotMatch(panel, /smsTimer/, '倒计时状态已随假发送一起删除');
  assert.doesNotMatch(panel, /\.sms-code-btn\.disabled/, '没有 .disabled 绑定就不该保留该样式');
});
