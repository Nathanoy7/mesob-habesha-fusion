import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const EXACT_FILES = new Set([
  'index.html',
  'menu.html',
  'qr.html',
  'Mesob_Habesha_Fusion_Pitch_Deck.html',
  'mesob_cursor.js',
  'hero_video.mp4',
]);

const ASSET_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.avif',
  '.svg',
]);

const EXCLUDED_FILES = new Set([
  'Baby special.avif',
]);

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

let fileCount = 0;
let totalBytes = 0;

for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const name = entry.name;
  if (EXCLUDED_FILES.has(name)) continue;

  const ext = path.extname(name).toLowerCase();
  if (!EXACT_FILES.has(name) && !ASSET_EXTENSIONS.has(ext)) continue;

  const srcPath = path.join(rootDir, name);
  const destPath = path.join(distDir, name);
  fs.copyFileSync(srcPath, destPath);
  const { size } = fs.statSync(destPath);
  fileCount += 1;
  totalBytes += size;
}

const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`Built dist/ with ${fileCount} files (${totalMB} MB).`);
