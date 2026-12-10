/**
 * 模擬 claude.ai Artifact 檢視器的環境來開單檔展示頁：
 * 沙盒（沒有 allow-same-origin → localStorage 不可用）＋嚴格 CSP（不能連外，只允許 Google Fonts）。
 * 用法：node scripts/sandbox-server.mjs dist/mimic-demo.html  → http://127.0.0.1:5599/
 */
import http from 'node:http';
import fs from 'node:fs';

const file = process.argv[2] || 'dist/mimic-demo.html';
const port = Number(process.env.PORT || 5599);
http
  .createServer((req, res) => {
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy':
        "sandbox allow-scripts allow-popups allow-forms; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data: blob:",
    });
    res.end(fs.readFileSync(file));
  })
  .listen(port, '127.0.0.1', () => console.log(`sandbox: http://127.0.0.1:${port}/  (${file})`));
