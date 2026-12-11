const {JSDOM, VirtualConsole}=require('jsdom');
const fs=require('fs');
const [,, UA, IPTZ]=process.argv;
let html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8');
html=html.replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia|navigation/i.test(m)) errors.push(m.slice(0,200))});
let clip=null;
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',
 beforeParse(w){
  Object.defineProperty(w.navigator,'userAgent',{get:()=>UA});
  const J=o=>Promise.resolve({ok:true,json:()=>Promise.resolve(o)});
  w.fetch=u=>{u=String(u); if(u.includes('speed.cloudflare.com/meta'))return J({clientIp:'1.2.3.4',country:'US',city:'X',region:'Y',asOrganization:'Z',timezone:IPTZ,latitude:1,longitude:2}); return Promise.reject(new Error('blocked'))};
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:t=>{clip=t;return Promise.resolve()}}});
  w.RTCPeerConnection=undefined;
 }});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  await sleep(900);
  const w=dom.window,d=w.document,t=id=>d.getElementById(id).textContent.replace(/\s+/g,' ').trim(),vis=id=>!d.getElementById(id).hidden;
  console.log('sys TZ',process.env.TZ,'| IP tz',IPTZ);
  console.log(' errors:',errors);
  console.log(' box:',vis('tzsync'),'| status:',t('tzsync-st'));
  console.log(' run/install/cmd visible:',vis('tz-run'),vis('tz-install'),vis('tz-cmd'));
  const run=d.getElementById('tz-run');
  console.log(' run href:',decodeURIComponent(run.getAttribute('href')));
  d.getElementById('tz-install').click(); await sleep(20); console.log(' install copies:',clip);
  if(vis('tz-run')){
    // click without any blur -> hint must appear after ~2.5s
    run.addEventListener('click',e=>e.preventDefault());
    run.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));
    await sleep(2700); console.log(' no-blur  -> warn shown:',vis('tzsync-warn'),'|',t('tzsync-warn').slice(0,60));
    // click with a blur (protocol dialog opened) -> no hint
    run.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true}));
    await sleep(200); w.dispatchEvent(new w.Event('blur')); await sleep(2700);
    console.log(' with blur-> warn shown:',vis('tzsync-warn'));
  }
  process.exit(0);
})();
