import fs from 'node:fs';

const html = fs.readFileSync('haowallpaper-detail.html', 'utf8');
const scriptSrcs = html.match(/src="(\/_nuxt\/[^"]+)"/g) || [];
console.log('Nuxt script bundles:', scriptSrcs.slice(0, 10));

// 看 HTML 里有没有包含 downloadFile 或类似下载链接
const allHrefs = html.match(/href="([^"]+)"/g) || [];
console.log('All hrefs:', allHrefs.slice(0, 20));

// 搜索任何包含 download 的文本或标签
const downloadMatches = html.match(/.{0,50}download.{0,50}/gi) || [];
console.log('Download occurrences in HTML:', downloadMatches.slice(0, 10));
