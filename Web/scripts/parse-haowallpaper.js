import fs from 'node:fs';

const filePath = 'C:/Users/29125/.gemini/antigravity/brain/dcea0de0-3a71-47b3-ad9f-647038adf03c/.system_generated/steps/3624/content.md';
const content = fs.readFileSync(filePath, 'utf8');

const aMatches = content.match(/<a[^>]+href="([^"]+)"[^>]*>/gi) || [];
const hrefs = [];
for (const a of aMatches) {
  const m = a.match(/href="([^"]+)"/);
  if (m) hrefs.push(m[1]);
}

const uniqueHrefs = Array.from(new Set(hrefs));
console.log('Total unique hrefs:', uniqueHrefs.length);
console.log('Sample hrefs:', uniqueHrefs.slice(0, 30));
