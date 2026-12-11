import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const exe = await chromium.executablePath();
console.log('exe', exe);
const browser = await puppeteer.launch({ executablePath: exe, args: [...chromium.args, '--no-sandbox'], headless: 'shell' });
const page = await browser.newPage();
await page.setRequestInterception(true);
page.on('request', r => {
  const u = r.url();
  if (u.startsWith('file:') || u.startsWith('data:')) return r.continue();
  if (u.includes('speed.cloudflare.com/meta')) return r.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ clientIp: '135.148.235.195', country: 'US', city: 'Washington', region: 'District of Columbia', asOrganization: 'OVH SAS', timezone: 'America/New_York', latitude: 38.895, longitude: -77.036 }) });
  const J=o=>r.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(u.includes('ipinfo.io/json'))return J({ip:'135.148.235.195',org:'AS16276 OVH SAS',country:'US',timezone:'America/New_York'});
  if(u.includes('am.i.mullvad.net'))return J({ip:'135.148.235.195',blacklisted:{blacklisted:false,results:[{name:'a',blacklisted:false},{name:'b',blacklisted:false}]},mullvad_exit_ip:false});
  if(u.includes('proxycheck.io'))return J({'135.148.235.195':{proxy:'no',type:'Hosting',risk:33}});
  if(u.includes('api4.ipify'))return J({ip:'135.148.235.195'});
  return r.abort();
});
const out = {};
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
for (const [name, w, h] of [['wide', 1920, 1080], ['mid', 1100, 900], ['narrow', 420, 900]]) {
  await page.setViewport({ width: w, height: h });
  await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1500));
  const info = await page.evaluate(() => {
    const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height) }; };
    return { stage: r('.stage'), ipc: r('#ipcheck'), aside: r('aside'), hscroll: document.documentElement.scrollWidth > innerWidth };
  });
  console.log(name, w, JSON.stringify(info));
  await page.screenshot({ path: `./out/${name}.png`, fullPage: true });
}
await browser.close();
