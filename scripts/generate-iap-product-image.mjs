/**
 * 앱인토스 인앱 상품 이미지 (1024×1024) — 앱 아이콘 + 하단 문구
 * 실행: node scripts/generate-iap-product-image.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outPath = path.join(root, 'assets', 'iap-product-counsel-10min.png');

const ICON_URL = 'https://saju.coupax.co.kr/icon';
const FONT_URL =
  'https://raw.githubusercontent.com/googlefonts/noto-cjk/main/Sans/SubsetOTF/KR/NotoSansCJKkr-Bold.otf';

async function loadFontBase64() {
  const res = await fetch(FONT_URL);
  if (!res.ok) throw new Error(`폰트 다운로드 실패: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return buf.toString('base64');
}

function buildTextSvg(fontBase64) {
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      @font-face {
        font-family: 'NotoSansKR';
        src: url('data:font/otf;base64,${fontBase64}') format('opentype');
        font-weight: 700;
      }
    </style>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d0b1e"/>
      <stop offset="100%" stop-color="#1a163a"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <text x="512" y="800" text-anchor="middle" fill="#f5f3ff" font-size="68" font-family="NotoSansKR, sans-serif" font-weight="700">AI 심층 상담</text>
  <text x="512" y="910" text-anchor="middle" fill="#e8c97e" font-size="108" font-family="NotoSansKR, sans-serif" font-weight="700">10분</text>
  <text x="512" y="970" text-anchor="middle" fill="rgba(245,243,255,0.55)" font-size="36" font-family="NotoSansKR, sans-serif" font-weight="700">사주 기반 1:1 상담</text>
</svg>`);
}

async function main() {
  const iconRes = await fetch(ICON_URL);
  if (!iconRes.ok) throw new Error(`아이콘 다운로드 실패: ${iconRes.status}`);
  const iconBuf = Buffer.from(await iconRes.arrayBuffer());

  const fontBase64 = await loadFontBase64();
  const textOverlay = await sharp(buildTextSvg(fontBase64)).png().toBuffer();
  const iconSized = await sharp(iconBuf).resize(580, 580, { fit: 'contain' }).png().toBuffer();

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await sharp(textOverlay)
    .composite([{ input: iconSized, top: 120, left: 222 }])
    .png()
    .toFile(outPath);

  const meta = await sharp(outPath).metadata();
  console.log(`[iap-image] ${outPath}`);
  console.log(`[iap-image] ${meta.width}x${meta.height}px`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
