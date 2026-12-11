const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8').replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia/.test(m)) errors.push(m.slice(0,150))});
let clip=null;
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:t=>{clip=t;return Promise.resolve()}}});
  w.fetch=()=>Promise.reject(new Error('x')); w.RTCPeerConnection=undefined;}});
setTimeout(async()=>{ const d=dom.window.document; d.getElementById('chrome-loc-copy').click(); await new Promise(r=>setTimeout(r,30));
  console.log('copied:',clip,'| button label now:',d.getElementById('chrome-loc-copy').textContent,'| errors:',errors); process.exit(0)},300);
