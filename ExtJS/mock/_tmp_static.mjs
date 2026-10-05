// 临时静态服务：桩的 CORS origin 钉死在 http://localhost:1841，应用必须从 1841 起才能跨源取数。
// 仅用于页面样式渲染取证，不作为功能验收依据。
import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {extname, join, resolve, sep} from 'node:path';

const root = resolve(new URL('../', import.meta.url).pathname.replace(/^\/(\w:\/)/, '$1'));
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
    '.gif': 'image/gif', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2',
    '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject', '.ico': 'image/x-icon'};

createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let file = resolve(join(root, decodeURIComponent(url.pathname)));

    if (file !== root && !file.startsWith(root + sep)) {
        res.writeHead(403).end('forbidden');
        return;
    }
    try {
        if ((await stat(file)).isDirectory()) {
            file = join(file, 'index.html');
        }
        res.writeHead(200, {'content-type': mime[extname(file)] || 'application/octet-stream',
            // Ext 的 _dc 时间戳只在构建变化时更新，本地反复重编会让同 URL 命中强缓存 ⇒ 一律 no-store
            'cache-control': 'no-store, must-revalidate'});
        res.end(await readFile(file));
    } catch {
        res.writeHead(404).end('not found');
    }
}).listen(1841, () => console.log('static on http://localhost:1841 root ' + root));
