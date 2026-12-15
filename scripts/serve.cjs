// node scripts/serve.cjs [视频路径]  ·  无需安装依赖
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream');

const root = path.resolve(__dirname, '..');
const page = path.join(root, 'output', '零号大坝-地标卡.html');
const source = path.resolve(root, '../三角洲/materials/原始视频/普坝攻略0.mp4');

// Browser video seeks use a single byte range, including open ends and suffixes.
function byteRange(header, size) {
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!parts || !size || (!parts[1] && !parts[2])) return null;
  const start = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  return start <= end ? { start, end } : null;
}

function createServer(video = source) {
  return http.createServer((req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'no-store');
    function fail(status, msg) {
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(msg);
    }
    if (!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(req.headers.host || '')) {
      return fail(403, '仅支持本机访问');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD');
      return fail(405, '只支持 GET 和 HEAD');
    }
    // Never pass any part of a URL to a filesystem API.
    const media = req.url === '/source.mp4';
    if (!media && req.url !== '/' && req.url !== '/index.html') return fail(404, '路径不存在');
    const file = media ? video : page;
    fs.stat(file, (err, stat) => {
      if (res.destroyed) return;
      if (err || !stat.isFile()) {
        return fail(404, media ? '未找到原片，请在启动时指定视频路径。' : '未找到地标卡，请先生成输出文件。');
      }
      const size = stat.size;
      if (media) res.setHeader('Accept-Ranges', 'bytes');
      let range;
      if (media && req.headers.range !== undefined) {
        range = byteRange(req.headers.range, size);
        if (!range) {
          res.setHeader('Content-Range', 'bytes */' + size);
          return fail(416, '请求的视频区间无效');
        }
        res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
      }
      res.writeHead(range ? 206 : 200, {
        'Content-Type': media ? 'video/mp4' : 'text/html; charset=utf-8',
        'Content-Length': range ? range.end - range.start + 1 : size,
      });
      if (req.method === 'HEAD') return res.end();
      // Close the file stream as soon as playback seeks away from this range.
      pipeline(fs.createReadStream(file, range), res, err => {
        if (err && err.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('读取中断', err.code);
      });
    });
  });
}

if (require.main === module) {
  const server = createServer(process.argv[2] ? path.resolve(process.argv[2]) : source);
  server.on('error', err => {
    console.error(err.code === 'EADDRINUSE' ? '本机 8732 端口已被占用。' : err.message);
    process.exitCode = 1;
  });
  server.listen(8732, '127.0.0.1', () => {
    console.log('打开 http://127.0.0.1:8732/ ，按 Ctrl+C 停止服务。');
  });
}

module.exports = { createServer };
