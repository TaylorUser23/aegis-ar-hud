#!/usr/bin/env node
/**
 * AEGIS AR HUD — local dev server
 * No dependencies. Serves the current folder as static files.
 *
 * Usage:
 *   node server.js            -> http://localhost:8000
 *   PORT=3000 node server.js  -> http://localhost:3000
 *
 * If cert.pem and key.pem exist (see generate-cert.sh), the server
 * switches to HTTPS automatically, which is what you need to test
 * camera/mic access from a phone over your LAN.
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = process.env.PORT || 8000;
const CERT_PATH = path.join(ROOT, 'cert.pem');
const KEY_PATH = path.join(ROOT, 'key.pem');

const MIME = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json; charset=UTF-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function handler(req, res) {
  let reqPath = decodeURIComponent(req.url.split('?')[0]);
  if (reqPath === '/') reqPath = '/index.html';
  const filePath = path.join(ROOT, reqPath);

  // basic path traversal guard
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found: ' + reqPath);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });

  console.log(`${req.method} ${reqPath}`);
}

const hasCerts = fs.existsSync(CERT_PATH) && fs.existsSync(KEY_PATH);

if (hasCerts) {
  const options = {
    cert: fs.readFileSync(CERT_PATH),
    key: fs.readFileSync(KEY_PATH),
  };
  https.createServer(options, handler).listen(PORT, () => {
    console.log(`AEGIS HUD (HTTPS) running at https://localhost:${PORT}`);
    console.log(`For phone testing on the same Wi-Fi, use https://<your-computer's-LAN-IP>:${PORT}`);
    console.log(`Your browser/phone will warn about the self-signed cert — that's expected, proceed anyway.`);
  });
} else {
  http.createServer(handler).listen(PORT, () => {
    console.log(`AEGIS HUD (HTTP) running at http://localhost:${PORT}`);
    console.log('Camera/mic will work here since localhost counts as a secure context.');
    console.log('To test on a phone over your LAN, run ./generate-cert.sh first, then restart this server.');
  });
}
