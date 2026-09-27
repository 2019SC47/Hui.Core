import fs from 'node:fs';

const html = fs.readFileSync('haowallpaper-detail.html', 'utf8');
const jsMatches = html.match(/\/(_nuxt\/[a-zA-Z0-9_\-\.]+?\.js)/g) || [];
console.log('JS files in HTML:', Array.from(new Set(jsMatches)));
