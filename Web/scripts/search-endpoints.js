import fs from 'node:fs';

async function fetchBundle() {
  const url = 'https://haowallpaper.com/_nuxt/BhFDP8Qi.js';
  console.log('Fetching bundle:', url);
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0' }
  });
  const text = await res.text();
  console.log('Bundle length:', text.length);

  // 找所有包含 /common/file/ 的 API 路由
  const apiMatches = text.match(/\/common\/file\/[a-zA-Z0-9_-]+/g) || [];
  console.log('API routes matching /common/file/:', Array.from(new Set(apiMatches)));

  // 找所有包含 download 的函数或路径
  const downloadEndpoints = text.match(/\/link\/[a-zA-Z0-9_\/-]+/g) || [];
  console.log('Endpoints matching /link/:', Array.from(new Set(downloadEndpoints)));
}

fetchBundle();
