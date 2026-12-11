const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
let html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8');
html=html.replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>errors.push(String(e.message||e).slice(0,160)));
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){w.fetch=()=>Promise.reject(new Error('x'));w.RTCPeerConnection=undefined;}});
setTimeout(()=>{
  const d=dom.window.document, sel=d.getElementById('f-leak'), fx=d.getElementById('fxl');
  for(const v of ['20','5']){
    sel.value=v; sel.dispatchEvent(new dom.window.Event('change',{bubbles:true}));
    console.log('leak='+v,'links:',[...fx.querySelectorAll('li a')].map(a=>a.textContent+' -> '+a.href));
    console.log('  raw {{ left:',fx.textContent.includes('{{'));
  }
  const last=[...fx.querySelectorAll('li')].map(l=>l.textContent).filter(t=>/ipleak/.test(t)); console.log(last);
  console.log('errors:',errors); process.exit(0);
},500);
