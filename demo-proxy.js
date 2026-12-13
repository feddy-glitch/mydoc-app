// Фильтр между интернетом и сервером Expo: наружу видны только описание приложения, сборка и картинки.
// Служебные методы сервера разработки (открыть редактор, отладчик, перезагрузка) закрыты.
const http = require('http');

const build = Date.now();
const allowed = (req) => req.method === 'GET' && /^\/(\?.*)?$|^\/assets\/?\?|^\/(assets|node_modules)\/[^?]+\.(png|jpe?g|ttf|otf)(\?|$)|^\/[^?]*\.bundle\?|^\/status$/.test(req.url) && !/\.\.|%2e/i.test(req.url.split('?')[0]);

const server = http.createServer((req, res) => {
  if (!allowed(req)) return res.writeHead(404).end();
  const manifest = /^\/(\?|$)/.test(req.url);
  const headers = { ...req.headers, host: 'localhost:8081', ...(manifest && { 'accept-encoding': 'identity' }) };
  const up = http.get({ host: '127.0.0.1', port: 8081, path: req.url, headers }, async (r) => {
    if (!manifest) return res.writeHead(r.statusCode, r.headers) && r.pipe(res);
    // Expo называет сборку всегда «bundle», и телефон берёт из памяти старую, с прежним адресом API
    r.setEncoding('utf8');
    let text = '';
    for await (const part of r) text += part;
    const { 'content-length': _, 'transfer-encoding': __, ...rest } = r.headers;
    res.writeHead(r.statusCode, rest).end(text.replace('"key":"bundle"', `"key":"bundle-${build}"`));
  });
  up.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
});
server.listen(8082, '127.0.0.1');
