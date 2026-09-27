import fs from 'node:fs';

const filePath = 'C:/Users/29125/.gemini/antigravity/brain/dcea0de0-3a71-47b3-ad9f-647038adf03c/.system_generated/steps/3624/content.md';
const content = fs.readFileSync(filePath, 'utf8');

const match = content.match(/<script type="application\/json" data-nuxt-data="nuxt-app" data-ssr="true" id="__NUXT_DATA__">([\s\S]*?)<\/script>/);

if (match) {
  const d = JSON.parse(match[1]);
  console.log('NUXT_DATA:', JSON.stringify(d, null, 2));
}

// 检查 HTML 里包含的 img 标签或 vue 组件里的属性
const imgTags = content.match(/<img[^>]+>/gi) || [];
console.log('img tags:', imgTags.length);
imgTags.forEach(t => console.log('tag:', t.slice(0, 150)));

// 检查是否有 div 带有 background-image 或 data-src 或类似
const dataSrcs = content.match(/data-[a-z-]+="[^"]+"/gi) || [];
console.log('data- attributes:', dataSrcs.slice(0, 20));
