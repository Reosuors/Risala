
import fs from 'fs';
import path from 'path';

const root = '/tmp/pulsechat';
const outDir = '/tmp/pulsechat-dist';
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/styles.css'), 'utf8');
const subaruB64 = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(root, 'assets/subaru.jpg')).toString('base64');

const scripts = [
  'js/firebase-config.js',
  'js/firebase-bridge.js',
  'js/bot-engine.js',
  'js/subaru-engine.js',
  'js/app.js'
].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n;\n').replaceAll('assets/subaru.jpg', subaruB64);

html = html.replace('<link rel="stylesheet" href="css/styles.css" />', `<style>${css}</style>`);
html = html.replace(/<script src="js\/[^"]+"><\/script>\s*/g, '');
html = html.replace('</body>', `<script>${scripts}</script></body>`);
html = html.replace('<link rel="manifest" href="manifest.json" />', '');

fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
console.log('Bundled single-file dist:', fs.statSync(path.join(outDir, 'index.html')).size, 'bytes');
