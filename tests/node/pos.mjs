import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--no-sandbox'], headless: 'shell' });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
await page.setRequestInterception(true);
page.on('request', r => { const u = r.url(); if (u.startsWith('file:') || u.startsWith('data:')) return r.continue(); r.abort(); });
for (const [w,h] of [[1920,1080],[1100,900],[420,900]]) {
  await page.setViewport({ width: w, height: h });
  await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 700));
  const r = await page.evaluate(() => Object.fromEntries(['tz-shortcut','tz-iconset','chrome-loc'].map(id => { const b = document.getElementById(id).getBoundingClientRect(); return [id, { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width) }]; })));
  console.log(w, JSON.stringify(r), 'hscroll:', await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
}
await page.screenshot({ path: './out/narrow_last.png' });
await page.setViewport({ width: 1920, height: 1080 });
await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 700));
await page.screenshot({ path: './out/row2.png', clip: { x: 80, y: 1000, width: 1760, height: 520 }, captureBeyondViewport: true });
await browser.close();
