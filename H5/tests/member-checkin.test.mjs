import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const view = readFileSync(new URL('../src/views/MemberCenterView.vue', import.meta.url), 'utf-8');

/** 签到请求被拒时若无 catch，会在模板事件里留下未处理的 rejection。 */
test('MC21-01 签到失败被吸收且复位在途标记', () => {
  const checkin = view.match(/async function doCheckin\(\) \{([\s\S]*?)\n\}/);
  assert.ok(checkin, '缺少 doCheckin');
  assert.match(checkin[1], /const result = await memberApi\.checkin\(\);/);
  assert.match(checkin[1], /\} catch \{[\s\S]*?\} finally \{[\s\S]*?checked\.value = false;/);
});
