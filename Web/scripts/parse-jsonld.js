import fs from 'node:fs';

const html = fs.readFileSync('haowallpaper-detail.html', 'utf8');
const jsonLdMatches = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi) || [];

console.log('JSON-LD count:', jsonLdMatches.length);
for (const tag of jsonLdMatches) {
  const content = tag.replace(/<script[^>]*>/, '').replace(/<\/script>/, '');
  try {
    const data = JSON.parse(content);
    console.log('JSON-LD data:', JSON.stringify(data, null, 2));
  } catch (e) {
    console.log('JSON parse error:', e.message);
  }
}
