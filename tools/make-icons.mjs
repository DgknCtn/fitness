// icon.svg'den PNG ikonları üretir: node tools/make-icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';

const svg = readFileSync('public/icon.svg', 'utf8');
// Tam kare (köşesiz) sürüm: iOS ve maskable kendi maskesini uygular
const square = svg.replace(/ rx="\d+"/, '');
// Maskable: içerik %80 güvenli alanda kalsın diye harfi küçült
const maskable = square.replace('<text ', '<text transform="translate(256 256) scale(0.78) translate(-256 -256)" ');

const jobs = [
  ['icon-192.png', 192, svg, true],
  ['icon-512.png', 512, svg, true],
  ['icon-180.png', 180, square, false],
  ['icon-maskable-512.png', 512, maskable, false],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, src, transparent] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: 'public/' + file, omitBackground: transparent });
  console.log(file);
}
await browser.close();
