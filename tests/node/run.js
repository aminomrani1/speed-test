const {JSDOM, VirtualConsole}=require('jsdom');
const fs=require('fs');
let html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8');
// drop external lucide script (not reachable/needed)
html=html;
const errors=[];
const vc=new VirtualConsole(); vc.on('jsdomError',e=>errors.push(String(e.message||e).slice(0,200)));
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',
 beforeParse(w){
  const J=(o)=>Promise.resolve({ok:true,json:()=>Promise.resolve(o)});
  w.fetch=(u)=>{u=String(u);
    if(u.includes('ipinfo.io/json'))return J({ip:'135.148.235.195',org:'AS16276 OVH SAS',country:'US',timezone:'America/New_York'});
    if(u.includes('am.i.mullvad.net'))return J({ip:'135.148.235.195',blacklisted:{blacklisted:false,results:[{name:'a',blacklisted:false},{name:'b',blacklisted:true},{name:'c',blacklisted:false}]},mullvad_exit_ip:false});
    if(u.includes('proxycheck.io'))return J({'135.148.235.195':{proxy:'no',type:'Hosting',risk:33}});
    if(u.includes('api4.ipify'))return J({ip:'135.148.235.195'});
    if(u.includes('api6.ipify'))return Promise.reject(new Error('no v6'));
    if(u.includes('speed.cloudflare.com/meta'))return J({clientIp:'135.148.235.195',country:'US',city:'Washington',region:'District of Columbia',asOrganization:'OVH SAS',timezone:'America/New_York',latitude:38.895,longitude:-77.036});
    return Promise.reject(new Error('blocked '+u));};
  w.RTCPeerConnection=function(){this.createDataChannel=()=>{};this.createOffer=()=>Promise.resolve({});this.setLocalDescription=()=>{setTimeout(()=>{this.onicecandidate({candidate:{candidate:'candidate:1 1 udp 1 135.148.235.195 5000 typ srflx'}});this.onicecandidate({candidate:null});},10);return Promise.resolve()};this.close=()=>{};};
  w.AbortController=AbortController;
 }});
setTimeout(()=>{
  const d=dom.window.document, t=id=>d.getElementById(id).textContent.replace(/\s+/g,' ').trim();
  console.log('errors:',errors);
  console.log('verdict:',t('vt'),'| bar',d.getElementById('bar').style.width);
  console.log('auto:\n  '+[...d.querySelectorAll('#auto li')].map(l=>l.textContent).join('\n  '));
  console.log('selects:',['type','shared','abuse','flag','score','leak','geo'].map(i=>i+'='+d.getElementById('f-'+i).value).join(' '));
  console.log('fixes:',[...d.querySelectorAll('#fxl .fix b')].map(b=>b.textContent));
  console.log('steps ticked:',t('prog'));
  console.log('clock:',t('m-utc'),'|',t('m-time'));
  console.log('status:',t('st'));
  process.exit(0);
},1500);
