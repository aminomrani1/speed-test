const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
const html0=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8').replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
async function run(UA){
  const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia/.test(m)) errors.push(m.slice(0,150))});
  const dom=new JSDOM(html0,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){Object.defineProperty(w.navigator,'userAgent',{get:()=>UA});w.fetch=()=>Promise.reject(new Error('x'));w.RTCPeerConnection=undefined;}});
  await new Promise(r=>setTimeout(r,300)); const d=dom.window.document;
  console.log(UA.slice(0,22).padEnd(23),'| install block:',!d.getElementById('tz-setup').hidden,'| shortcut block:',!d.getElementById('tz-shortcut').hidden,'| icon block:',!d.getElementById('tz-iconset').hidden,'| errors:',errors);
}
(async()=>{await run('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130');await run('Mozilla/5.0 (X11; Linux x86_64) Chrome/130');process.exit(0)})();
