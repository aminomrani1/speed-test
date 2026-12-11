const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8').replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia|navigation/i.test(m)) errors.push(m.slice(0,150))});
let clip=null;
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:t=>{clip=t;return Promise.resolve()}}});
  w.fetch=()=>Promise.reject(new Error('x')); w.RTCPeerConnection=undefined;}});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  await sleep(300); const w=dom.window, d=w.document, a=d.getElementById('chrome-loc-link'), note=()=>d.getElementById('chrome-loc-note').textContent;
  console.log('href:',a.getAttribute('href'));
  const click=()=>{const ev=new w.MouseEvent('click',{bubbles:true,cancelable:true}); a.addEventListener('click',e=>e.preventDefault(),{once:true}); a.dispatchEvent(ev)};
  // helper installed: the browser window loses focus right after the click
  clip=null; click(); await sleep(150); w.dispatchEvent(new w.Event('blur')); await sleep(2700);
  console.log('helper ran   -> clipboard untouched:',clip===null,'| note unchanged:',note().startsWith('با کلیک'));
  // helper missing: nothing happens
  click(); await sleep(2700);
  console.log('helper absent-> copied:',clip,'| note:',note().slice(0,40)+'…');
  console.log('errors:',errors); process.exit(0);
})();
