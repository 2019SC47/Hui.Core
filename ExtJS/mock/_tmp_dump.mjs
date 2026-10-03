import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('./_tmp_dorm_smoke.mjs', import.meta.url), 'utf8');
const re = /(checkInDate|transferDate|checkOutDate|2025-09-20|2024-09-01): '([^']*)'/g;
let m, n = 0;
while ((m = re.exec(text)) !== null) {
    n += 1;
    console.log(n + ' ' + m[1] + ' codes=' + [...m[2]].map((c) => c.charCodeAt(0)).join(' '));
}
console.log('total=' + n + ' dash45=' + (text.split(String.fromCharCode(45) + '09').length - 1) +
    ' slash47=' + (text.split(String.fromCharCode(47) + '09').length - 1));
