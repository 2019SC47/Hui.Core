import fs from 'node:fs';

async function examineDT3LAb18() {
  const res = await fetch('https://haowallpaper.com/_nuxt/DT3LAb18.js');
  const text = await res.text();
  console.log('DT3LAb18 length:', text.length);

  const idx = text.indexOf('previewFileImg');
  if (idx !== -1) {
    console.log('Context around previewFileImg:');
    console.log(text.slice(Math.max(0, idx - 400), Math.min(text.length, idx + 400)));
  }

  const idx2 = text.indexOf('getCroppingImg');
  if (idx2 !== -1) {
    console.log('Context around getCroppingImg:');
    console.log(text.slice(Math.max(0, idx2 - 300), Math.min(text.length, idx2 + 300)));
  }
}

examineDT3LAb18();
