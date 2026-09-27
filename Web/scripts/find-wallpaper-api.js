import fs from 'node:fs';

async function findWallpaperApi() {
  const res = await fetch('https://haowallpaper.com/_nuxt/DT3LAb18.js');
  const text = await res.text();
  const apiMatches = text.match(/\/pc\/wallpaper\/[a-zA-Z0-9_\/-]+/g) || [];
  console.log('pc/wallpaper APIs:', Array.from(new Set(apiMatches)));

  const linkMatches = text.match(/\/link\/[a-zA-Z0-9_\/-]+/g) || [];
  console.log('link APIs:', Array.from(new Set(linkMatches)));
}

findWallpaperApi();
