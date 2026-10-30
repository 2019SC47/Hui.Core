import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('literature comment endpoints and methods strictly match Core v1 contract', () => {
  const code = readFileSync(new URL('../src/api/modules/literature.ts', import.meta.url), 'utf8');

  // 1. 查询端点与路径
  assert.match(code, /getLiteratureComments\s*=\s*\(params:\s*LiteratureCommentQuery\)\s*=>\s*http\.get[^\n]*'\/v1\/literature\/comments'/);

  // 2. 发表端点 POST
  assert.match(code, /createLiteratureComment\s*=\s*\(input:\s*CreateLiteratureCommentInput\)\s*=>\s*http\.post[^\n]*'\/v1\/literature\/comments'/);

  // 3. 点赞端点 POST
  assert.match(code, /likeLiteratureComment\s*=\s*\(id:\s*string\)\s*=>\s*http\.post[^\n]*`\/v1\/literature\/comments\/\$\{id\}\/like`/);

  // 4. 取消点赞端点 DELETE
  assert.match(code, /unlikeLiteratureComment\s*=\s*\(id:\s*string\)\s*=>\s*http\.delete[^\n]*`\/v1\/literature\/comments\/\$\{id\}\/like`/);

  // 5. 删除评论端点 DELETE
  assert.match(code, /deleteLiteratureComment\s*=\s*\(id:\s*string\)\s*=>\s*http\.delete[^\n]*`\/v1\/literature\/comments\/\$\{id\}`/);
});

test('LiteratureCommentSection component is properly mounted in detail and reader views', () => {
  const detailCode = readFileSync(new URL('../src/views/literature/LiteratureDetailView.vue', import.meta.url), 'utf8');
  assert.match(detailCode, /import LiteratureCommentSection from '\.\/components\/LiteratureCommentSection\.vue'/);
  assert.match(detailCode, /<LiteratureCommentSection\s+[^>]*:work-id="work\.id"/);

  const readerCode = readFileSync(new URL('../src/views/literature/LiteratureReaderView.vue', import.meta.url), 'utf8');
  assert.match(readerCode, /import LiteratureCommentSection from '\.\/components\/LiteratureCommentSection\.vue'/);
  assert.match(readerCode, /<LiteratureCommentSection\s+[^>]*:work-id="chapter\.workId"\s+[^>]*:chapter-id="chapter\.id"/);
});

test('LiteratureCommentSection handles optimistic like and character boundary constraints', () => {
  const componentCode = readFileSync(new URL('../src/views/literature/components/LiteratureCommentSection.vue', import.meta.url), 'utf8');
  // 校验长度限制 1000
  assert.match(componentCode, /content\.length\s*>\s*1000/);
  // 校验空内容警告
  assert.match(componentCode, /请输入评论内容/);
  // 点赞与取消点赞逻辑
  assert.match(componentCode, /likeLiteratureComment/);
  assert.match(componentCode, /unlikeLiteratureComment/);
  // 删除评论逻辑与二次确认
  assert.match(componentCode, /deleteLiteratureComment/);
  assert.match(componentCode, /ElMessageBox\.confirm/);
});
