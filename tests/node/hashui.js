const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs'), crypto=require('crypto');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8');
const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia|navigation/i.test(m)) errors.push(m.slice(0,150))});
let clip=null; const saved=[];
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){
  Object.defineProperty(w.navigator,'userAgent',{get:()=>'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130'});
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:t=>{clip=t;return Promise.resolve()}}});
  w.fetch=()=>Promise.reject(new Error('x')); w.RTCPeerConnection=undefined;
  w.URL.createObjectURL=b=>{saved.push({blob:b});return 'blob:x'}; w.URL.revokeObjectURL=()=>{};
  const orig=w.document.createElement.bind(w.document); w.document.createElement=t=>{const e=orig(t); if(t==='a'){e.click=function(){saved[saved.length-1].name=this.download}} return e};
}});
const read=(w,blob)=>new Promise(r=>{const fr=new w.FileReader();fr.onload=()=>r(Buffer.from(fr.result));fr.readAsArrayBuffer(blob)});
setTimeout(async()=>{
  const d=dom.window.document, shown=d.getElementById('tz-hash').textContent;
  d.getElementById('tz-setup-dl').click(); const buf=await read(dom.window,saved[0].blob);
  const real=crypto.createHash('sha256').update(buf).digest('hex');
  console.log('hash shown on the page :',shown);
  console.log('sha256 of the download :',real);
  console.log('equal:',shown===real,'| 64 hex chars:',/^[0-9a-f]{64}$/.test(shown),'| download name:',saved[0].name);
  d.getElementById('tz-hash-copy').click(); await new Promise(r=>setTimeout(r,30)); console.log('copy button copies the hash:',clip===shown);
  console.log('hidden on Linux? (checked separately) | errors:',errors);
  process.exit(0);
},400);
