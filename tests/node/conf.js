const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8').replace(/<script src="https:\/\/cdn\.jsdelivr[^>]*><\/script>/,'').replace('<script>document.addEventListener("DOMContentLoaded",()=>lucide.createIcons())</script>','');
const IP='135.148.235.195';
async function scenario(name, {mullvadFail=false, proxyFail=false, webrtc=true, proxy={proxy:'no',type:'Residential',risk:5}, setShared=null}){
  const errors=[]; const vc=new VirtualConsole(); vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia/.test(m)) errors.push(m.slice(0,150))});
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){
    const J=o=>Promise.resolve({ok:true,json:()=>Promise.resolve(o)}); const F=()=>Promise.reject(new TypeError('Failed to fetch'));
    w.AbortController=AbortController;
    w.fetch=u=>{u=String(u);
      if(u.includes('ipinfo.io/json')) return J({ip:IP,org:'AS7922 Comcast Cable',country:'US',timezone:'America/New_York'});
      if(u.includes('am.i.mullvad.net')) return mullvadFail?F():J({ip:IP,blacklisted:{blacklisted:false,results:[{name:'a',blacklisted:false},{name:'b',blacklisted:false}]},mullvad_exit_ip:false});
      if(u.includes('proxycheck.io')) return proxyFail?F():J({[IP]:proxy});
      if(u.includes('api4.ipify')) return J({ip:IP}); if(u.includes('api6.ipify')) return F();
      if(u.includes('speed.cloudflare.com')) return J({clientIp:IP,country:'US',city:'X',region:'Y',asOrganization:'Z',timezone:'America/New_York',latitude:1,longitude:2});
      return F();};
    if(webrtc) w.RTCPeerConnection=function(){this.createDataChannel=()=>{};this.createOffer=()=>Promise.resolve({});this.setLocalDescription=()=>{setTimeout(()=>{this.onicecandidate({candidate:{candidate:'candidate:1 1 udp 1 '+IP+' 5000 typ srflx'}});this.onicecandidate({candidate:null});},10);return Promise.resolve()};this.close=()=>{};};
    else w.RTCPeerConnection=undefined;
  }});
  await new Promise(r=>setTimeout(r,1200));
  const d=dom.window.document, t=id=>d.getElementById(id).textContent.replace(/\s+/g,' ').trim();
  if(setShared!==null){const sel=d.getElementById('f-shared'); sel.value=setShared; sel.dispatchEvent(new dom.window.Event('change',{bubbles:true}));}
  console.log('— '+name);
  console.log('  title :',t('vt'),'| border:',d.getElementById('verdict').style.borderColor);
  console.log('  badge :',t('vbadge'),'| details:',t('vconf')||'(none)');
  console.log('  advice:',t('vs').slice(0,70));
  if(errors.length) console.log('  ERRORS:',errors);
  dom.window.close();
}
(async()=>{
  await scenario('1) همه‌چیز جواب داد، «اشتراکی» هنوز وارد نشده',{});
  await scenario('2) همه‌چیز جواب داد و «اشتراکی» را خودت گفتی',{setShared:'0'});
  await scenario('3) فقط لیست سیاه (Mullvad) جواب نداد',{mullvadFail:true});
  await scenario('4) لیست سیاه و پروکسی هر دو جواب ندادند (مثل عکس شما)',{mullvadFail:true,proxyFail:true});
  await scenario('5) پروکسی جواب نداد و WebRTC هم نبود',{proxyFail:true,webrtc:false});
  await scenario('6) داده ناقص ولی نشانهٔ بد دارد (هاستینگ)',{mullvadFail:true,proxy:{proxy:'yes',type:'VPN',risk:80}});
  process.exit(0);
})();
