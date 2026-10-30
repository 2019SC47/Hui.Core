import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('文件预览失败不得谎称已保存到本地', () => {
  for (const file of [
    'src/pages/disk/index.vue',
    'src/pages/disk/share-extract.vue',
    'src/pages/chat/detail.vue',
  ]) {
    const source = read(file);

    assert.ok(source.includes('uni.openDocument'), `${file} 应保留平台文档预览`);
    assert.ok(!source.includes('已保存到本地'), `${file} 不得把临时文件说成已保存到本地`);

    const failAt = source.indexOf("fail: () => {", source.indexOf('uni.openDocument'));
    assert.ok(failAt > 0, `${file} 的预览失败分支必须给出反馈`);

    const failBody = source.slice(failAt, source.indexOf('}', failAt) + 1);
    assert.match(failBody, /不支持预览/, `${file} 必须明确当前平台不支持预览该类型`);
    assert.match(failBody, /临时缓存/, `${file} 必须说明文件只存在临时缓存`);
  }
});

test('下载只有在 2xx 且有临时路径时才算成功', () => {
  const source = read('src/utils/upload.ts');

  assert.match(
    source,
    /response\.statusCode >= 200 && response\.statusCode < 300 && response\.tempFilePath/,
    '下载成功必须同时校验状态码与落盘路径',
  );
  assert.match(source, /reject\(new ApiError\(response\.statusCode, `下载失败（HTTP \$\{response\.statusCode\}）`\)\)/,
    '非 2xx 必须按失败返回，不能返回空路径');
});
