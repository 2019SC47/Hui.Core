import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const recommendApi = readFileSync(new URL('../src/api/modules/recommend.ts', import.meta.url), 'utf8');
const card = readFileSync(new URL('../src/components/RecommendCard.vue', import.meta.url), 'utf8');
const home = readFileSync(new URL('../src/views/HomeView.vue', import.meta.url), 'utf8');

test('H524-ECO 隐藏走已有 recommend hide，失败不静默', () => {
  const hide = recommendApi.match(/export async function hideRecommendItem[\s\S]*?\n\}/);
  assert.ok(hide, '缺少 hideRecommendItem');
  assert.match(
    hide[0],
    /\/v1\/recommend\/items\/\$\{encodeURIComponent\(contentType\)\}\/\$\{encodeURIComponent\(contentId\)\}\/hide/,
  );
  assert.doesNotMatch(hide[0], /silentError/);
});

test('H524-ECO 未登录不发隐藏，成功后才移出两条流，失败保留卡片', () => {
  const hideItem = home.match(/async function hideItem\(item: RecommendItemDto\) \{([\s\S]*?)\n\}/);
  assert.ok(hideItem, '缺少 hideItem');
  const body = hideItem[1];
  assert.match(body, /if \(!requireLogin\(\)\) \{\s*return;\s*\}/);
  const loginAt = body.indexOf('requireLogin');
  const postAt = body.indexOf('hideRecommendItem');
  const dropAt = body.indexOf('dropHidden');
  assert.ok(loginAt >= 0 && loginAt < postAt && postAt < dropAt);
  assert.match(body, /showToast\('已减少此类内容推荐'\)/);
  assert.match(body, /catch \{[\s\S]*?\}/);
  assert.doesNotMatch(body.slice(body.indexOf('catch')), /dropHidden|filter\(/);
  assert.match(home, /function dropHidden\(key: string\) \{[\s\S]*recommend\.items\.value[\s\S]*following\.items\.value/);
});

test('H524-ECO 行级锁替换 Set，推荐和关注卡片都能提交', () => {
  assert.match(home, /hidingKeys\.value = new Set\(hidingKeys\.value\)\.add\(key\)/);
  assert.equal(home.match(/hideable/g)?.length, 2);
  assert.equal(home.match(/@hide="hideItem\(item\)"/g)?.length, 2);
  assert.match(home, /:hiding="hidingKeys\.has\(itemKey\(item\)\)"/);
});

test('H524-ECO 隐藏按钮在链接外，在途改文案并禁用', () => {
  const linkEnd = card.indexOf('</router-link>');
  const buttonAt = card.indexOf('<button');
  assert.ok(linkEnd > 0 && buttonAt > linkEnd, '按钮必须在链接外面，避免点隐藏时打开详情');
  assert.match(card, /type="button"/);
  assert.match(card, /:disabled="hiding"/);
  assert.match(card, /hiding \? '正在提交' : '不感兴趣'/);
  assert.match(card, /min-height: 44px/);
});
