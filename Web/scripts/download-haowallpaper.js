import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const targetDir = path.resolve(__dirname, '../public/assets/backgrounds');

const selected = [
  { id: '19438802122527616', name: 'bg-hao-anime-girl-blade.webp', title: '酷飒冷光少女' },
  { id: '17395614222634368', name: 'bg-hao-sunset-mountain.webp', title: '黄昏水面遛狗' },
  { id: '19417512471319424', name: 'bg-hao-city-sunset.webp', title: '日落暖光都会' },
  { id: '19473721896686464', name: 'bg-hao-sakura-girl.webp', title: '樱花粉瞳少女' },
  { id: '19368346356831104', name: 'bg-hao-rooftop-cat.webp', title: '天台JK与猫' },
  { id: '19285714629383040', name: 'bg-hao-sunset-clouds.webp', title: '夕阳动漫浮云' },
  { id: '19438802323460992', name: 'bg-hao-kimono-sakura.webp', title: '和服短发线稿' },
  { id: '17202184696024448', name: 'bg-hao-newspaper-girl.webp', title: '黑发报纸插画' },
  { id: '19438802513449856', name: 'bg-hao-red-eyes.webp', title: '日系红瞳插画' },
  { id: '19320348091372416', name: 'bg-hao-blue-sky.webp', title: '晴空治愈动漫' },
  { id: '19412505290036096', name: 'bg-hao-pink-hair.webp', title: '粉发日系报纸' },
  { id: '18183258022923648', name: 'bg-hao-jk-uniform.webp', title: 'JK制服二次元' },
  { id: '19334019689894784', name: 'bg-hao-beach-silhouette.webp', title: '海浪海边剪影' },
  { id: '19382049797788544', name: 'bg-hao-sea-sunset.webp', title: '夕阳大海卡通' },
  { id: '19316814427411328', name: 'bg-hao-village-twilight.webp', title: '傍晚乡村云海' },
  { id: '19473601899418496', name: 'bg-hao-island-sky.webp', title: '海岛海洋白云' }
];

console.log(`Starting download of ${selected.length} wallpapers from haowallpaper.com...`);
let success = 0;

for (const item of selected) {
  const dest = path.join(targetDir, item.name);
  const url = `https://haowallpaper.com/link/common/file/previewFileImg/${item.id}`;
  console.log(`[DOWNLOADING] ${item.title} -> ${item.name}`);

  try {
    execSync(
      `curl.exe -L -s -S --connect-timeout 8 --max-time 20 -H "Referer: https://haowallpaper.com/" -H "User-Agent: Mozilla/5.0" -o "${dest}" "${url}"`,
      { stdio: 'inherit' }
    );
    if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) {
      console.log(`[OK] Saved ${item.name} (${(fs.statSync(dest).size / 1024).toFixed(1)} KB)`);
      success++;
    } else {
      console.warn(`[WARN] Empty file: ${item.name}`);
    }
  } catch (err) {
    console.error(`[ERROR] Failed to download ${item.name}:`, err.message);
  }
}

console.log(`\nCompleted: ${success}/${selected.length} haowallpaper backgrounds ready!`);
