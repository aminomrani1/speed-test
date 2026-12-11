// تست بررسی خودکار IP: منابع چندگانه، برآوردهای «حدسی»، DNSBL از راه DoH، WebRTC، و بررسی دوباره با عوض شدن IP.
// شبکه کاملاً mock است؛ هر ✔/✘ یک assertion است و کد خروج ۱ یعنی چیزی نخواند.
const {JSDOM, VirtualConsole}=require('jsdom'); const fs=require('fs');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8');
const IP='135.148.235.195', ZONES=['dnsbl.dronebl.org','bl.spamcop.net','psbl.surriel.com','ix.dnsbl.manitu.net','all.s5h.net','dnsbl-1.uceprotect.net'];
let FAILS=0, TOTAL=0;
function ok(c,msg){TOTAL++; if(!c)FAILS++; console.log((c?'  ✔ ':'  ✘ ')+msg);}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const IAOK={ip:IP,is_datacenter:true,is_vpn:false,is_proxy:false,is_tor:false,is_abuser:false,is_mobile:false,company:{type:'hosting',abuser_score:'0.0039 (Low)'},asn:{abuser_score:'0.0013 (Low)'}};
const IPAOK={status:'success',mobile:false,proxy:false,hosting:true};
const PCOK={proxy:'no',type:'Residential',risk:5};
const MVOK={blacklisted:{blacklisted:false,results:[{name:'a',blacklisted:false},{name:'b',blacklisted:false},{name:'c',blacklisted:false}]},mullvad_exit_ip:false};

function rtcCtor(kind,ip){
  if(kind==='absent')return undefined;
  if(kind==='throws')return function(){throw new Error('blocked by extension')};
  return function(){this.createDataChannel=()=>{};this.createOffer=()=>Promise.resolve({});
    this.setLocalDescription=()=>{setTimeout(()=>{const e=c=>this.onicecandidate&&this.onicecandidate(c);
      if(kind==='same')e({candidate:{candidate:'candidate:1 1 udp 1 '+ip+' 5000 typ srflx'}});
      if(kind==='leak'){e({candidate:{candidate:'candidate:1 1 udp 1 '+ip+' 5000 typ srflx'}});e({candidate:{candidate:'candidate:2 1 udp 1 8.8.4.4 5001 typ srflx'}});}
      if(kind==='hostpub'){e({candidate:{candidate:'candidate:1 1 udp 1 '+ip+' 5000 typ srflx'}});e({candidate:{candidate:'candidate:3 1 udp 1 2a00:1450::1 5002 typ host'}});e({candidate:{candidate:'candidate:4 1 udp 1 abcd-1234.local 5003 typ host'}});e({candidate:{candidate:'candidate:5 1 udp 1 192.168.1.5 5004 typ host'}});}
      e({candidate:null});},10);return Promise.resolve()};this.close=()=>{};};
}

// cfg: ip, v4, v6, mullvad/pc/ia/ipa ('fail' | 'http429' | object), zones{zone:'clean'|'listed'|'servfail'|'spamhaus'|'fail'}, rtc
async function load(cfg){
  cfg=Object.assign({ip:IP,org:'AS16276 OVH SAS',v4:IP,v6:'',mullvad:'fail',pc:'fail',ia:'fail',ipa:'fail',asn:'fail',zones:{},rtc:'same',tz:'America/New_York'},cfg);
  const fetched=[], errors=[]; const vc=new VirtualConsole();
  vc.on('jsdomError',e=>{const m=String(e.message||e); if(!/matchMedia|navigation/i.test(m))errors.push(m.slice(0,160))});
  vc.on('error',e=>errors.push('console.error: '+String(e&&e.message||e).slice(0,160)));
  const state={cfg}; let loadIPCalls=0, now0=Date.now(), skew=0;
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,url:'https://example.test/',beforeParse(w){
    const J=o=>Promise.resolve({ok:true,status:200,json:()=>Promise.resolve(o)}), F=()=>Promise.reject(new TypeError('Failed to fetch'));
    const pick=(v,okv)=>v==='fail'?F():v==='http429'?Promise.resolve({ok:false,status:429,json:()=>Promise.resolve({})}):J(v==='ok'?okv:v);
    w.AbortController=AbortController;
    w.fetch=(u,o)=>{u=String(u);fetched.push({u,h:o&&o.headers});const c=state.cfg;
      if(u.includes('ipinfo.io/json'))return J({ip:c.ip,org:c.org,country:'US',timezone:c.tz});
      if(u.includes('speed.cloudflare.com/meta'))return J({clientIp:c.ip,country:'US',city:'X',region:'Y',asOrganization:'Z',timezone:c.tz,latitude:1,longitude:2});
      if(u.includes('am.i.mullvad.net'))return pick(c.mullvad,Object.assign({ip:c.ip},MVOK));
      if(u.includes('proxycheck.io'))return (c.pc==='fail'||c.pc==='http429')?pick(c.pc):J({[c.ip]:c.pc==='ok'?PCOK:c.pc});
      if(/api\.ipapi\.is\/\?q=AS\d/i.test(u))return pick(c.asn);
      if(u.includes('api.ipapi.is/?q='))return pick(c.ia,IAOK);
      if(u.includes('ip-api.com/json'))return pick(c.ipa,IPAOK);
      if(u.includes('api4.ipify'))return c.v4?J({ip:c.v4}):F();
      if(u.includes('api6.ipify'))return c.v6?J({ip:c.v6}):F();
      const m=/[?&]name=([^&]+)/.exec(u);
      if(m&&(u.includes('cloudflare-dns.com/dns-query')||u.includes('dns.google/resolve'))){
        const name=decodeURIComponent(m[1]), z=ZONES.find(z=>name.endsWith('.'+z)), kind=(c.zones[z]||'clean');
        if(kind==='fail')return F();
        if(kind==='servfail')return J({Status:2});
        if(kind==='spamhaus')return J({Status:0,Answer:[{name,type:1,data:'127.255.255.254'}]});
        if(kind==='listed')return J({Status:0,Answer:[{name,type:1,data:'127.0.0.2'}]});
        return J({Status:3});}
      return F();};
    w.RTCPeerConnection=rtcCtor(cfg.rtc,cfg.v4||cfg.ip);
    w.Date.now=()=>now0+skew+(Date.now?0:0);
  }});
  const w=dom.window, d=w.document;
  const orig=w.loadIP; w.loadIP=function(){loadIPCalls++; return orig.apply(this,arguments)};
  const api={dom,w,d,fetched,errors,state,
    t:id=>d.getElementById(id).textContent.replace(/\s+/g,' ').trim(),
    v:id=>d.getElementById('f-'+id).value, idx:id=>d.getElementById('f-'+id).selectedIndex,
    rows:()=>[...d.querySelectorAll('#auto li')].map(l=>l.textContent),
    row:name=>[...d.querySelectorAll('#auto li')].map(l=>l.textContent).find(x=>x.includes(name))||'',
    loadIPCalls:()=>loadIPCalls, skew:ms=>{skew+=ms},
    settle:async(max=7000)=>{const t0=Date.now();while(Date.now()-t0<max){if(/^تمام شد/.test(d.getElementById('st').textContent.trim()))return true;await sleep(60)}return false},
    count:re=>fetched.filter(f=>re.test(f.u)).length};
  await api.settle(); return api;
}
const bye=a=>a.dom.window.close();

(async()=>{
console.log('— A) حالت اسکرین‌شات شما: proxycheck و Mullvad خراب، ولی ipapi.is + ip-api.com + DNSBL سالم');
let a=await load({ia:'ok',ipa:'ok'});
ok(a.v('type')==='30'&&a.v('flag')==='0','نوع = دیتاسنتر، علامت = بدون علامت (از ipapi.is و ip-api.com)');
ok(a.v('abuse')==='0','لیست سیاه = ندارد (از ۶ فهرست DNSBL)');
ok(a.v('score')==='8','امتیاز تقلب از سطح Low در ipapi.is برآورد شد (۸)');
ok(a.v('shared')==='0'&&a.v('leak')==='0'&&a.v('geo')==='10','اشتراکی/نشت/منطقه زمانی خودکار پر شد');
ok(/0 مورد از 6 فهرست \(DNSBL\)/.test(a.row('لیست سیاه'))&&/بدون جواب: Mullvad/.test(a.row('لیست سیاه')),'سطر لیست سیاه: «۰ مورد از ۶ فهرست (DNSBL)» + نام Mullvad که جواب نداد');
ok(/ipapi\.is \+ ip-api\.com/.test(a.row('پروکسی'))&&/بدون جواب: proxycheck\.io/.test(a.row('پروکسی')),'سطر پروکسی: منابع جواب‌داده و خراب هر دو نام برده شده');
ok(a.t('vbadge').includes('بالا'),'نشانهٔ اعتماد بالا شد (قبلاً «پایین» بود)  → '+a.t('vbadge'));
ok(/چند مورد حدسی/.test(a.t('st')),'وضعیت: «چند مورد حدسی است، بقیه خودکار بود» → '+a.t('st'));
ok(a.errors.length===0,'بدون خطای اسکریپت '+JSON.stringify(a.errors));
const cf=a.fetched.find(f=>/cloudflare-dns\.com\/dns-query/.test(f.u));
ok(cf&&cf.h&&cf.h.accept==='application/dns-json','پرسش کلودفلر هدر accept: application/dns-json دارد');
ok(a.count(/dns\.google\/resolve.*ct=application\/dns-json/)===6,'پرسش گوگل (با ct=application/dns-json) برای هر ۶ فهرست هست');
ok(a.fetched.some(f=>f.u.includes('195.235.148.135.dnsbl.dronebl.org')),'نام DNSBL با IP وارونه ساخته شد (195.235.148.135.<zone>)');
bye(a);

console.log('— B) IP در دو فهرست DNSBL است');
a=await load({pc:PCOK,zones:{'dnsbl.dronebl.org':'listed','bl.spamcop.net':'listed'}});
ok(a.v('abuse')==='35','لیست سیاه = زیاد');
ok(/dnsbl\.dronebl\.org، bl\.spamcop\.net/.test(a.row('لیست سیاه')),'نام فهرست‌ها در سطر آمده → '+a.row('لیست سیاه'));
bye(a);

console.log('— C) پاسخ‌های «خطا» (مثل Spamhaus با resolver عمومی: 127.255.255.254، یا SERVFAIL) فهرست‌شدن حساب نمی‌شوند');
a=await load({pc:PCOK,mullvad:Object.assign({ip:IP},MVOK),zones:{'dnsbl.dronebl.org':'spamhaus','bl.spamcop.net':'spamhaus','psbl.surriel.com':'spamhaus'}});
ok(a.v('abuse')==='0'&&/0 مورد از 6 فهرست \(Mullvad \+ DNSBL\)/.test(a.row('لیست سیاه')),'۳ فهرست خطا نادیده، ۳ فهرست تمیز + Mullvad؛ هیچ فهرست‌شدنی ثبت نشد → '+a.row('لیست سیاه'));
bye(a);
a=await load({pc:PCOK,mullvad:Object.assign({ip:IP},MVOK),zones:{'dnsbl.dronebl.org':'servfail','bl.spamcop.net':'servfail','psbl.surriel.com':'fail','ix.dnsbl.manitu.net':'fail'}});
ok(/بدون جواب: DNSBL/.test(a.row('لیست سیاه'))&&/1 مورد|0 مورد/.test(a.row('لیست سیاه'))&&!/DNSBL\)/.test(a.row('لیست سیاه').replace('بدون جواب: DNSBL','')),'فقط ۲ فهرست جواب داد (<۳) ⇒ DNSBL کنار گذاشته شد و Mullvad ماند → '+a.row('لیست سیاه'));
bye(a);

console.log('— D) همهٔ سرویس‌های لیست سیاه خراب، ipapi.is می‌گوید سوءاستفاده‌گر نیست ⇒ فقط حدسی');
a=await load({pc:PCOK,ia:'ok',zones:Object.fromEntries(ZONES.map(z=>[z,'fail']))});
ok(a.v('abuse')==='0'&&/حدسی/.test(a.row('لیست سیاه')),'«ندارد» فقط به‌صورت حدسی ثبت شد → '+a.row('لیست سیاه'));
bye(a);
a=await load({pc:PCOK,ia:Object.assign({},IAOK,{is_abuser:true}),zones:Object.fromEntries(ZONES.map(z=>[z,'fail']))});
ok(a.v('abuse')==='15'&&/سوءاستفاده‌گر/.test(a.row('لیست سیاه')),'اگر ipapi.is بگوید سوءاستفاده‌گر است ⇒ یک مورد (کم) → '+a.row('لیست سیاه'));
bye(a);

console.log('— E) IPv6 به‌عنوان IP اصلی: DNSBL با IPv4 ipify پرسیده می‌شود، آدرس v6 درست در URL می‌رود');
a=await load({ip:'2001:db8::1',v4:IP,v6:'2001:db8::1',ia:'ok',ipa:'ok',rtc:'same'});
ok(a.fetched.some(f=>f.u.includes('195.235.148.135.bl.spamcop.net')),'DNSBL برای IPv4 ipify پرسیده شد');
ok(a.fetched.some(f=>f.u.includes('api.ipapi.is/?q=2001%3Adb8%3A%3A1')),'ipapi.is برای آدرس v6 (کدگذاری‌شده)');
ok(a.fetched.some(f=>f.u.includes('ip-api.com/json/2001:db8::1?')),'ip-api.com برای آدرس v6');
ok(/بررسی‌شده: 135\.148\.235\.195 \(فقط IPv4\)/.test(a.row('لیست سیاه')),'سطر لیست سیاه می‌گوید DNSBL برای کدام IPv4 بوده → '+a.row('لیست سیاه'));
ok(a.errors.length===0,'بدون خطا '+JSON.stringify(a.errors));
bye(a);

console.log('— F) چهار حالت WebRTC');
a=await load({pc:PCOK,rtc:'absent'});
ok(a.v('leak')==='0'&&/خاموش یا مسدود/.test(a.row('WebRTC')),'WebRTC موجود نیست ⇒ نشتی ممکن نیست (قطعی، نه حدسی)');
ok(!/نشت WebRTC/.test(a.t('vconf')),'نشت در فهرست «نامعلوم» نیست');
bye(a);
a=await load({pc:PCOK,rtc:'throws'});
ok(a.v('leak')==='0'&&/خاموش یا مسدود/.test(a.row('WebRTC')),'سازندهٔ WebRTC خطا داد (افزونه) ⇒ مثل «موجود نیست»');
bye(a);
a=await load({pc:PCOK,rtc:'none'});
ok(a.v('leak')==='0'&&/برآورد/.test(a.row('WebRTC')),'STUN جواب نداد ⇒ «ندارد (برآورد)» → '+a.row('WebRTC'));
ok(/نشت WebRTC \(حدسی\)/.test(a.t('vconf'))||a.t('vbadge').includes('بالا'),'در نشانهٔ اعتماد حدسی حساب شد');
bye(a);
a=await load({pc:PCOK,rtc:'leak'});
ok(a.v('leak')==='20'&&/8\.8\.4\.4/.test(a.row('WebRTC')),'آدرس عمومی متفاوت ⇒ نشت دارد → '+a.row('WebRTC'));
bye(a);
a=await load({pc:PCOK,rtc:'hostpub',v6:'2001:db8::1'});
ok(a.v('leak')==='20'&&/2a00:1450::1/.test(a.row('WebRTC'))&&!/192\.168|abcd-1234/.test(a.row('WebRTC')),'آدرس عمومی IPv6 در host candidate لو رفت؛ آدرس خصوصی و mDNS نادیده → '+a.row('WebRTC'));
bye(a);

console.log('— G) نوع اتصال و VPN از منابع مختلف');
a=await load({ia:Object.assign({},IAOK,{is_tor:true,is_vpn:true}),ipa:'fail'});
ok(a.v('flag')==='30','Tor در ipapi.is ⇒ پروکسی/Tor (۳۰)');
bye(a);
a=await load({org:'AS12345 Example Mobile Carrier',ia:Object.assign({},IAOK,{is_datacenter:false,is_mobile:true,company:{type:'isp',abuser_score:'0.0003 (Very Low)'}}),ipa:{status:'success',mobile:true,proxy:false,hosting:false}});
ok(a.idx('type')===2&&a.v('flag')==='0'&&a.idx('shared')===2,'موبایل ⇒ نوع «موبایل»، اشتراکی (حدسی) → type idx '+a.idx('type')+' shared idx '+a.idx('shared'));
bye(a);
a=await load({ia:'fail',ipa:{status:'success',mobile:false,proxy:true,hosting:false}});
ok(a.v('flag')==='15'&&a.idx('shared')===2,'فقط ip-api.com می‌گوید proxy ⇒ VPN (۱۵) و اشتراکی');
bye(a);
a=await load({pc:{proxy:'yes',type:'VPN',risk:80},ia:'fail',ipa:'fail'});
ok(a.v('flag')==='15'&&a.v('score')==='80','proxycheck (مثل قبل): VPN و امتیاز ۸۰ → flag '+a.v('flag')+' score '+a.v('score'));
bye(a);
a=await load({ia:'http429',ipa:'fail',pc:'fail'});
ok(/ipapi\.is: HTTP 429/.test(a.row('پروکسی')),'سقف روزانهٔ ipapi.is (۴۲۹) در سطر خطا دیده می‌شود → '+a.row('پروکسی'));
bye(a);

console.log('— M) ipapi.is امتیاز IP نمی‌دهد: امتیاز شبکه (ASN) جایگزین می‌شود');
a=await load({ia:Object.assign({},IAOK,{company:{type:'hosting'},asn:{abuser_score:'0.0154 (Elevated)'}})});
ok(a.v('score')==='30'&&a.count(/ipapi\.is\/\?q=AS/i)===0,'امتیاز فقط در بخش asn بود ⇒ همان پاسخ کافی است (بدون درخواست اضافه) → score '+a.v('score'));
bye(a);
a=await load({ia:Object.assign({},IAOK,{company:{type:'hosting'},asn:{}}),asn:{asn:16276,abuser_score:'0.0013 (Low)'}});
ok(a.count(/ipapi\.is\/\?q=AS16276/i)===1,'درخواست جداگانه برای AS16276 فرستاده شد');
ok(a.v('score')==='8'&&/سطح شبکه/.test(a.row('پروکسی')),'امتیاز از سطح شبکه آمد و در سطر مشخص است → '+a.row('پروکسی'));
ok(a.t('vbadge').includes('بالا'),'با معلوم شدن امتیاز، اعتماد «بالا» شد → '+a.t('vbadge'));
bye(a);
a=await load({ia:Object.assign({},IAOK,{company:{type:'hosting'},asn:{}}),asn:'fail'});
ok(a.v('score')===''&&/ipapi\.is امتیازی نداد/.test(a.row('پروکسی')),'اگر هیچ امتیازی پیدا نشد صریح گفته می‌شود (نه سکوت) → '+a.row('پروکسی'));
bye(a);

console.log('— H) همهٔ منابع جدید خراب ⇒ مثل قبل (حدس از نام شبکه)، بدون خطا');
a=await load({});
ok(a.errors.length===0,'بدون خطای اسکریپت '+JSON.stringify(a.errors));
ok(a.v('type')!==''&&/حدس/.test(a.row('پروکسی')),'نوع اتصال از نام شبکه حدس زده شد → '+a.row('پروکسی'));
ok(/فقط موارد نامعلوم/.test(a.t('st')),'وضعیت: «فقط موارد نامعلوم را دستی بررسی کن» → '+a.t('st'));
bye(a);

console.log('— I) IP دست‌کاری‌شده از شبکه هرگز وارد URL نمی‌شود');
a=await load({ip:'1.2.3.4/../../x?y=1',v4:'',ia:'ok',ipa:'ok'});
ok(a.count(/ip-api\.com|api\.ipapi\.is\/\?q=|proxycheck\.io/)===0,'هیچ درخواستی با IP نامعتبر ساخته نشد');
ok(a.errors.length===0,'بدون خطا');
bye(a);

console.log('— J) بررسی دوباره با عوض شدن IP (ساعت جعلی؛ بدون انتظار ۶۰ ثانیه)');
a=await load({pc:PCOK,v6:'2001:db8::1',rtc:'same'});
const mv0=a.count(/am\.i\.mullvad/), li0=a.loadIPCalls();
const fire=async()=>{a.skew(30000);a.d.dispatchEvent(new a.w.Event('visibilitychange'));await sleep(500)};
await fire();
ok(a.count(/am\.i\.mullvad/)===mv0&&a.loadIPCalls()===li0,'IP همان است ⇒ بررسی دوباره نشد');
a.state.cfg.v4='9.9.9.9'; a.state.cfg.ip='9.9.9.9'; a.state.cfg.pc={proxy:'yes',type:'VPN',risk:70};
await fire(); await a.settle();
ok(a.count(/am\.i\.mullvad/)===mv0+1&&a.loadIPCalls()===li0+1,'IPv4 عوض شد ⇒ بررسی خودکار + تازه‌شدن پنل بالای صفحه (loadIP)');
ok(a.row('IP و شبکه').includes('9.9.9.9')&&a.v('flag')==='15','نتیجهٔ IP جدید جایگزین شد (VPN، امتیاز ۷۰) → flag '+a.v('flag'));
const mv1=a.count(/am\.i\.mullvad/);
a.state.cfg.v6=''; await fire(); ok(a.count(/am\.i\.mullvad/)===mv1,'IPv6 یک‌بار ناپدید شد ⇒ هنوز اقدامی نیست (ممکن است خطای لحظه‌ای باشد)');
await fire(); await a.settle(); ok(a.count(/am\.i\.mullvad/)===mv1+1,'IPv6 دو بار پیاپی ناپدید شد ⇒ بررسی دوباره');
a.d.getElementById('ipretry').hidden=false; const li1=a.loadIPCalls(); await fire();
ok(a.loadIPCalls()===li1+1,'دکمهٔ «تلاش دوباره»ی موقعیت‌یاب دیده می‌شد ⇒ خودکار تلاش شد');
bye(a);

console.log('— K) مقدار قبلی بعد از «بررسی دوباره» باقی نمی‌ماند');
a=await load({pc:{proxy:'yes',type:'VPN',risk:80}});
ok(a.v('flag')==='15','اجرای اول: VPN');
a.state.cfg.pc='fail'; a.d.getElementById('rerun').click(); await sleep(50);
ok(a.v('flag')===''&&a.v('score')==='','فوراً بعد از کلیک فرم پاک شد (نتیجهٔ IP قبلی نمی‌ماند)'); await a.settle();
ok(a.v('flag')===''||a.v('flag')==='0','اجرای دوم بدون proxycheck: «VPN» قبلی برنگشت → flag='+a.v('flag'));
bye(a);

console.log('— L) فیلدی که کاربر وسط بررسی دستی عوض کرده با نتیجهٔ دیرتر از شبکه رونویسی نمی‌شود');
a=await load({pc:PCOK,mullvad:Object.assign({ip:IP},MVOK)});
{ const sel=a.d.getElementById('f-abuse'); const ev=new a.w.Event('change',{bubbles:true}); let forged=true;
  try{Object.defineProperty(ev,'isTrusted',{get:()=>true})}catch(e){forged=false}
  if(!forged){console.log('  ⊘ رد شد: jsdom اجازهٔ جعل isTrusted را نمی‌دهد؛ این مورد فقط در Chrome واقعی قابل سنجش است')}
  else{ a.d.getElementById('rerun').click(); sel.value='35'; sel.dispatchEvent(ev); await a.settle();
    ok(a.v('abuse')==='35','انتخاب دستی کاربر (زیاد) با نتیجهٔ بعدی شبکه (۰ مورد) رونویسی نشد'); } }
bye(a);

console.log('\n'+(FAILS?'✘ ':'✔ ')+(TOTAL-FAILS)+' از '+TOTAL+' assertion درست بود');
process.exit(FAILS?1:0);
})();
