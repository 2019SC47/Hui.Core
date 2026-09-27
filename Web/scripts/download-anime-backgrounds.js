import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const targetDir = path.resolve(__dirname, '../public/assets/backgrounds');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const wallpapers = [
  { name: 'bg-anime-sunset.jpg', file: '1005374.jpg', title: '夕暮微光' },
  { name: 'bg-anime-railway.jpg', file: '1307022.jpg', title: '彼方铁道' },
  { name: 'bg-anime-classroom.jpg', file: '1397691544922.jpg', title: '放课后教室' },
  { name: 'bg-anime-city-view.jpg', file: '1397691610941.jpg', title: '天际回廊' },
  { name: 'bg-anime-rain.jpg', file: '1397700480474.jpg', title: '雨后晴空' },
  { name: 'bg-anime-night-sky.jpg', file: '1397716997927.jpg', title: '繁星之夜' },
  { name: 'bg-anime-shrine.jpg', file: '1397717273533.jpg', title: '神社夕影' },
  { name: 'bg-anime-cloud.jpg', file: '1397822926255.jpg', title: '风起云涌' },
  { name: 'bg-anime-station.jpg', file: '1437212783083.jpg', title: '夏末站台' },
  { name: 'bg-anime-summer-sea.jpg', file: '1446264470612.jpg', title: '盛夏海岸' },
  { name: 'bg-anime-garden.jpg', file: '1453663569229.jpg', title: '绿野庭院' },
  { name: 'bg-anime-cherry-blossom.jpg', file: '177264.jpg', title: '樱落坂道' },
  { name: 'bg-anime-galaxy.jpg', file: '177343.jpg', title: '银河彼端' },
  { name: 'bg-anime-town.jpg', file: '332270.jpg', title: '静谧小镇' },
  { name: 'bg-anime-fantasy.jpg', file: '411888.jpg', title: '幻想之境' },
  { name: 'bg-anime-water-city.png', file: '1453663091539.png', title: '水之都' },
  { name: 'bg-anime-cloudy-sky.jpg', file: '644011.jpg', title: '晴空浮云' },
  { name: 'bg-anime-dreamy-lake.jpg', file: '653610.jpg', title: '梦幻湖泊' },
  { name: 'bg-anime-twilight.jpg', file: '673526.jpg', title: '暮色霞彩' }
];

console.log(`Starting download of ${wallpapers.length} anime wallpapers using curl.exe...`);
let successCount = 0;

for (const item of wallpapers) {
  const dest = path.join(targetDir, item.name);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 10000) {
    console.log(`[SKIP] Already exists: ${item.name} (${(fs.statSync(dest).size / 1024 / 1024).toFixed(2)} MB)`);
    successCount++;
    continue;
  }

  const url = `https://fastly.jsdelivr.net/gh/Asthetic/AnimeBackgrounds@master/${item.file}`;
  console.log(`[DOWNLOADING] ${item.title} -> ${item.name}`);

  try {
    execSync(`curl.exe -L -s -S --connect-timeout 8 --max-time 30 -o "${dest}" "${url}"`, {
      stdio: 'inherit'
    });
    if (fs.existsSync(dest) && fs.statSync(dest).size > 10000) {
      console.log(`[OK] Saved ${item.name} (${(fs.statSync(dest).size / 1024 / 1024).toFixed(2)} MB)`);
      successCount++;
    } else {
      console.warn(`[WARN] File empty or failed: ${item.name}`);
    }
  } catch (err) {
    console.error(`[ERROR] Failed to download ${item.name}:`, err.message);
  }
}

console.log(`\nCompleted: ${successCount}/${wallpapers.length} high-res anime wallpapers ready!`);
