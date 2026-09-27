import fs from 'node:fs';

async function fetchPage(page) {
  const url = `https://haowallpaper.com/?page=${page}&typeId=553dff627434cc5683a776216c6045d2&sortType=6&wpType=1`;
  console.log(`Fetching page ${page}:`, url);
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': 'https://haowallpaper.com/'
    }
  });
  const html = await res.text();
  console.log(`Page ${page} HTML length:`, html.length);

  // 匹配所有 img 标签
  const imgTags = html.match(/<img[^>]+src="https:\/\/haowallpaper\.com\/link\/common\/file\/getCroppingImg\/([^"]+)"[^>]*>/gi) || [];
  const items = [];

  for (const tag of imgTags) {
    const fileIdMatch = tag.match(/getCroppingImg\/([^"]+)/);
    const altMatch = tag.match(/alt="([^"]+)"/);
    if (fileIdMatch) {
      const fileId = fileIdMatch[1];
      let title = altMatch ? altMatch[1].replace(/「哲风壁纸」/, '').trim() : `动漫壁纸-${fileId}`;
      items.push({
        fileId,
        title,
        croppingUrl: `https://haowallpaper.com/link/common/file/getCroppingImg/${fileId}`,
        previewUrl: `https://haowallpaper.com/link/common/file/previewFileImg/${fileId}`
      });
    }
  }

  return items;
}

async function main() {
  const allItems = [];
  for (let p = 1; p <= 3; p++) {
    const list = await fetchPage(p);
    console.log(`Page ${p} found ${list.length} wallpapers`);
    allItems.push(...list);
  }

  // 去重
  const map = new Map();
  for (const item of allItems) {
    if (!map.has(item.fileId)) {
      map.set(item.fileId, item);
    }
  }
  const uniqueItems = Array.from(map.values());
  console.log(`Total unique anime wallpapers extracted from haowallpaper: ${uniqueItems.length}`);
  fs.writeFileSync('haowallpaper-extracted.json', JSON.stringify(uniqueItems, null, 2), 'utf8');
}

main();
