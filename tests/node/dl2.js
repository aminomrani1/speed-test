const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8').replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
const ico=fs.readFileSync(fs.existsSync('/mnt/user-data/uploads/speed-test.ico')?'/mnt/user-data/uploads/speed-test.ico':'/mnt/user-data/outputs/speed-test.ico'), py=fs.readFileSync('/mnt/user-data/outputs/tz_sync.py','utf8');
const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia|navigation/i.test(m)) errors.push(m.slice(0,150))});
const saved=[];
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){
  Object.defineProperty(w.navigator,'userAgent',{get:()=>'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130'});
  w.fetch=()=>Promise.reject(new Error('x')); w.RTCPeerConnection=undefined;
  w.URL.createObjectURL=b=>{saved.push({blob:b});return 'blob:x'}; w.URL.revokeObjectURL=()=>{};
  const orig=w.document.createElement.bind(w.document);
  w.document.createElement=t=>{const e=orig(t); if(t==='a'){e.click=function(){saved[saved.length-1].name=this.download}} return e};
}});
const read=(w,blob)=>new Promise(r=>{const fr=new w.FileReader();fr.onload=()=>r(Buffer.from(fr.result));fr.readAsArrayBuffer(blob)});
setTimeout(async()=>{
  const d=dom.window.document;
  d.getElementById('tz-icon-dl').click(); d.getElementById('tz-setup-dl').click();
  const [i,p]=saved; const ib=await read(dom.window,i.blob), pb=await read(dom.window,p.blob);
  console.log('icon :',i.name,i.blob.type,ib.length,'bytes | identical:',Buffer.compare(ib,ico)===0);
  console.log('py   :',p.name,p.blob.type,pb.length,'bytes | identical:',pb.toString('utf8')===py);
  console.log('errors:',errors); process.exit(0);
},400);
