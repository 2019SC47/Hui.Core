import fs from 'node:fs';

const html = fs.readFileSync('haowallpaper-detail.html', 'utf8');
const jsMatches = Array.from(new Set(html.match(/\/(_nuxt\/[a-zA-Z0-9_\-\.]+?\.js)/g) || []));

async function scan() {
  for (const jsPath of jsMatches.slice(0, 30)) {
    try {
      const res = await fetch('https://haowallpaper.com' + jsPath);
      const text = await res.text();
      if (text.includes('/file/download') || text.includes('downloadFile') || text.includes('previewFileImg') || text.includes('file/get')) {
        console.log('Found match in:', jsPath);
        const matches = text.match(/\/[\w\/]+/g) || [];
        console.log('Matched routes:', Array.from(new Set(matches.filter(m => m.includes('file') || m.includes('download')))));
      }
    } catch {}
  }
}

scan();
