import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = 'D:/Project/PEMS/ExtJS/hui/app/view';
const files = [
    'workflow/Instances.js', 'video/Video.js', 'video/Comment.js',
    'erp/master/Customer.js', 'erp/master/Supplier.js', 'erp/master/Project.js',
    'podcast/Podcast.js', 'content/Blog.js', 'content/Forum.js', 'content/Space.js',
    'content/ForumBoard.js', 'sys/Notification.js', 'sys/Report.js', 'sys/Role.js',
    'sys/Storage.js', 'sys/User.js'
];
const re = /^(\s*)tooltip: '([a-zA-Z][a-zA-Z0-9_.]*)'(\s*,?)\s*$/;
const apply = process.argv.includes('--apply');
const backups = new Map();
let total = 0;
const skipped = [];

for (const rel of files) {
    const abs = path.join(root, rel);
    const lines = fs.readFileSync(abs, 'utf8').split('\n');
    let count = 0;

    for (let i = 0; i < lines.length; i++) {
        const m = re.exec(lines[i]);

        if (!m) {
            continue;
        }
        if (/^\s*renderer:/.test(lines[i + 1] || '')) {
            skipped.push(`${rel}:${i + 1} ${m[2]} -> 同列已有 renderer，留给人工改`);
            continue;
        }
        lines[i] = `${m[1]}renderer: Hui.util.GridCrud.qtip${m[3]}`;
        count++;
    }
    if (!count) {
        continue;
    }
    total += count;
    console.log(`${rel}: ${count}`);
    if (apply) {
        backups.set(abs, fs.readFileSync(abs, 'utf8'));
        fs.writeFileSync(abs, lines.join('\n'), 'utf8');
        try {
            execFileSync('node', ['--check', abs], { stdio: 'pipe' });
        } catch (e) {
            console.error(`语法失败，回滚 ${rel}`);
            fs.writeFileSync(abs, backups.get(abs), 'utf8');
            process.exit(1);
        }
    }
}
console.log(`合计 ${total} 处，模式 ${apply ? 'APPLY' : 'DRY-RUN'}`);
for (const s of skipped) {
    console.log('跳过 ' + s);
}
