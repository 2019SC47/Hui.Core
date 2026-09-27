import fs from 'node:fs';

async function testDetail() {
  const url = 'https://haowallpaper.com/homeViewLook/19438816298554240';
  console.log('Fetching detail:', url);
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    }
  });
  const html = await res.text();
  console.log('HTML size:', html.length);
  fs.writeFileSync('haowallpaper-detail.html', html);

  // 找图片 URL
  const imgMatches = html.match(/https?:\/\/[^\s"'<>]+\.(?:jpg|jpeg|png|webp)[^\s"'<>]*/gi) || [];
  console.log('Images found in detail:', Array.from(new Set(imgMatches)));

  // 找所有的 file/ 链接
  const fileMatches = html.match(/https?:\/\/[^\s"'<>]*file[^\s"'<>]*/gi) || [];
  console.log('File URLs in detail:', Array.from(new Set(fileMatches)));

  // 找包含 download 或 preview 的链接
  const actionMatches = html.match(/https?:\/\/[^\s"'<>]*(?:download|preview|origin|large|raw)[^\s"'<>]*/gi) || [];
  console.log('Action matches:', Array.from(new Set(actionMatches)));
}

testDetail();
