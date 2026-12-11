import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--no-sandbox'], headless: 'shell' });
const page = await browser.newPage();
await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36');
await page.setRequestInterception(true);
page.on('request', r => { const u = r.url(); if (u.startsWith('file:') || u.startsWith('data:')) return r.continue();
  const J=o=>r.respond({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(o)});
  if(u.includes('speed.cloudflare.com/meta'))return J({clientIp:'135.148.235.195',country:'US',city:'Washington',region:'District of Columbia',asOrganization:'OVH SAS',timezone:'America/New_York',latitude:38.895,longitude:-77.036});
  if(u.includes('ipinfo.io/json'))return J({ip:'135.148.235.195',org:'AS16276 OVH SAS',country:'US',timezone:'America/New_York'});
  if(u.includes('am.i.mullvad.net'))return J({ip:'135.148.235.195',blacklisted:{blacklisted:false,results:[{name:'a',blacklisted:false}]},mullvad_exit_ip:false});
  if(u.includes('proxycheck.io'))return J({'135.148.235.195':{proxy:'no',type:'Hosting',risk:33}});
  if(u.includes('api4.ipify'))return J({ip:'135.148.235.195'});
  r.abort(); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const probe = () => page.evaluate(() => {
  const R = sel => { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const b = e.getBoundingClientRect(); return (b.width||b.height) ? { top: Math.round(b.top), bottom: Math.round(b.bottom) } : null; };
  return { y: Math.round(scrollY), vh: innerHeight, dl: R('#tz-setup-dl'), h2: R('#ipcheck h2'), extras: R('.ipc-extras'), notes: R('.ipc-more .ipc-note'), h3: R('.ipc-more h3'), active: [...document.querySelectorAll('.jump button')].map(b => b.classList.contains('on') ? 1 : 0).join('') };
});
for (const [w,h] of [[1919,959],[1440,800],[1920,1080]]) {
  await page.setViewport({ width: w, height: h });
  await page.goto('file:///mnt/user-data/outputs/speed-test.html', { waitUntil: 'load' });
  await sleep(1500);
  console.log(`--- viewport ${w}x${h}`);
  for (const i of [2, 3, 1]) {
    await page.click(`.jump button:nth-child(${i})`); await sleep(1500);
    const p = await probe();
    const m = [];
    if (i === 1) m.push(`download buttons bottom margin ${p.vh - p.dl.bottom}px (top of heading at ${p.h2.top}px)`);
    if (i === 2) m.push(`download buttons top at ${p.dl.top}px, row-2 bottom margin ${p.vh - p.extras.bottom}px`);
    if (i === 3) m.push(`first heading at ${p.h3.top}px, notes bottom margin ${p.vh - p.notes.bottom}px`);
    console.log(`  btn${i}: scrollY=${p.y} active=${p.active} | ${m.join(' ')}`);
    if (w === 1919) await page.screenshot({ path: `./out/fit_${i}.png` });
  }
}
await browser.close();
