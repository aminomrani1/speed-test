const fs=require('fs'), crypto=require('crypto'), vm=require('vm');
const html=fs.readFileSync('/mnt/user-data/outputs/speed-test.html','utf8');
const src=html.match(/function sha256hex\(bytes\) \{[\s\S]*?\n\}\nfunction utf8Bytes[\s\S]*?\n\}\n/)[0];
const ctx={}; vm.createContext(ctx); vm.runInContext(src+';this.sha256hex=sha256hex;this.utf8Bytes=utf8Bytes;',ctx);
let bad=0;
for (const n of [0,1,3,55,56,57,63,64,65,119,120,121,127,128,1000,13812]) {
  const b=crypto.randomBytes(n); const mine=ctx.sha256hex(Array.from(b)); const ref=crypto.createHash('sha256').update(b).digest('hex');
  if(mine!==ref){bad++;console.log('MISMATCH len',n)}
}
console.log('random buffers (0..13812 bytes) mismatches:',bad);
const py=fs.readFileSync('/mnt/user-data/outputs/tz_sync.py');
console.log('file sha256 (js)    :',ctx.sha256hex(Array.from(py)));
console.log('file sha256 (node)  :',crypto.createHash('sha256').update(py).digest('hex'));
console.log('utf8Bytes(persian)  :',Array.from(ctx.utf8Bytes('تست')).join(',')==Array.from(Buffer.from('تست','utf8')).join(','));
