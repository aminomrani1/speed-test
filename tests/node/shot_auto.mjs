// اسکرین‌شات از نسخهٔ خودکار در چهار اندازهٔ مرجع. شبکه mock است؛ سناریو با آرگومان اول:
//   user  = proxycheck و Mullvad خراب، ipapi.is + ip-api.com + DNSBL سالم (مثل وضعیت اسکرین‌شات کاربر)
//   full  = همهٔ سرویس‌ها سالم
//   dead  = هیچ سرویس لیست سیاه/پروکسی جواب نمی‌دهد (رفتار قدیمی)
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const scen = process.argv[2] || 'user';
const outDir = process.argv[3] || 'out';
fs.mkdirSync(outDir, { recursive: true });
const IP = '135.148.235.195';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--no-sandbox'], headless: 'shell' });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
await page.setRequestInterception(true);
page.on('request', r => { const u = r.url(); if (u.startsWith('file:') || u.startsWith('data:')) return r.continue();
  const J = o => r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (u.includes('speed.cloudflare.com/meta')) return J({ clientIp: IP, country: 'US', city: 'Miami', region: 'Florida', asOrganization: 'Newserverlive LLC', timezone: 'America/New_York', latitude: 25.774, longitude: -80.194 });
  if (u.includes('ipinfo.io/json')) return J({ ip: IP, org: 'AS36352 Newserverlive LLC', country: 'US', timezone: 'America/New_York' });
  if (u.includes('api4.ipify')) return J({ ip: IP });
  if (scen === 'dead') return r.abort();
  if (u.includes('am.i.mullvad.net')) return scen === 'full' ? J({ ip: IP, blacklisted: { blacklisted: false, results: [{ name: 'a', blacklisted: false }, { name: 'b', blacklisted: false }] }, mullvad_exit_ip: false }) : r.abort();
  if (u.includes('proxycheck.io')) return scen === 'full' ? J({ [IP]: { proxy: 'no', type: 'Hosting', risk: 33 } }) : r.abort();
  if (u.includes('api.ipapi.is/?q=')) return J({ ip: IP, is_datacenter: true, is_vpn: false, is_proxy: false, is_tor: false, is_abuser: false, is_mobile: false, company: { type: 'hosting', abuser_score: '0.0039 (Low)' }, asn: { abuser_score: '0.0013 (Low)' } });
  if (u.includes('ip-api.com/json')) return J({ status: 'success', mobile: false, proxy: false, hosting: true });
  if ((u.includes('cloudflare-dns.com/dns-query') || u.includes('dns.google/resolve'))) return J({ Status: 3 });
  r.abort(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sizes = [[1919, 959], [1440, 800], [1100, 800], [420, 900]];
for (const [w, h] of sizes) {
  await page.setViewport({ width: w, height: h });
  await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
  await sleep(2500);
  await page.screenshot({ path: `${outDir}/${scen}_${w}x${h}_top.png` });
  const info = await page.evaluate(() => {
    const t = id => (document.getElementById(id) || {}).textContent.replace(/\s+/g, ' ').trim();
    const sel = ['type', 'shared', 'abuse', 'flag', 'score', 'leak', 'geo'].map(i => i + '=' + document.getElementById('f-' + i).value).join(' ');
    return { verdict: t('vt'), badge: t('vbadge'), details: t('vconf'), st: t('st'), sel, hscroll: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      auto: [...document.querySelectorAll('#auto li')].map(l => l.textContent) };
  });
  console.log(`${w}x${h}`, JSON.stringify(info));
}
// full-page shot at the user's size to see rows 2 and 3
await page.setViewport({ width: 1919, height: 959 });
await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
await sleep(2500);
await page.screenshot({ path: `${outDir}/${scen}_1919x959_full.png`, fullPage: true });
await browser.close();
