// Фильтр между интернетом и сервером Expo: наружу видны только описание приложения, сборка и картинки.
// Служебные методы сервера разработки (открыть редактор, отладчик, перезагрузка) закрыты.
const http = require('http');

const allowed = (req) => req.method === 'GET' && /^\/(\?.*)?$|^\/assets\/?\?|^\/(assets|node_modules)\/[^?]+\.(png|jpe?g|ttf|otf)(\?|$)|^\/[^?]*\.bundle\?|^\/status$/.test(req.url) && !/\.\.|%2e/i.test(req.url.split('?')[0]);

const server = http.createServer((req, res) => {
  if (!allowed(req)) return res.writeHead(404).end();
  const up = http.get({ host: '127.0.0.1', port: 8081, path: req.url, headers: { ...req.headers, host: 'localhost:8081' } }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
});
server.listen(8082, '127.0.0.1');
