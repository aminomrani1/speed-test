import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--no-sandbox'], headless: 'shell' });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
await page.setRequestInterception(true);
page.on('request', r => { const u = r.url(); if (u.startsWith('file:') || u.startsWith('data:')) return r.continue();
  const J=o=>r.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(u.includes('speed.cloudflare.com/meta'))return J({clientIp:'104.167.199.60',country:'US',city:'Miami',region:'Florida',asOrganization:'Newserverlife LLC',timezone:'America/New_York',latitude:25.774,longitude:-80.194});
  if(u.includes('ipinfo.io/json'))return J({ip:'104.167.199.60',org:'AS1 Newserverlife',country:'US',timezone:'America/New_York'});
  if(u.includes('am.i.mullvad.net'))return J({ip:'104.167.199.60',blacklisted:{blacklisted:false,results:[{name:'a',blacklisted:false}]},mullvad_exit_ip:false});
  if(u.includes('proxycheck.io'))return J({'104.167.199.60':{proxy:'no',type:'Residential',risk:0}});
  if(u.includes('api4.ipify'))return J({ip:'104.167.199.60'});
  r.abort(); });
for (const [name,w,h] of [['fold_wide',1920,960],['fold_laptop',1440,800]]) {
  await page.setViewport({ width: w, height: h });
  await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 1500));
  const vis = await page.evaluate(() => {
    const top = id => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), visible: r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).display !== 'none' }; };
    return { vh: innerHeight, chromeLoc: top('chrome-loc'), iconset: top('tz-iconset'), shortcut: top('tz-shortcut') };
  });
  console.log(name, JSON.stringify(vis));
  await page.screenshot({ path: `./out/${name}.png` });
}
await page.setViewport({ width: 1920, height: 1080 });
await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 1200));
await page.screenshot({ path: './out/full.png', fullPage: true });
await browser.close();
