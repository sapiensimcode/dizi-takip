// assets/icon.svg dosyasından uygulama simgelerini üretir. Çalıştırma: node assets/make-icons.js (Playwright gerekir)
const {chromium}=require('playwright');const fs=require('fs');
const R=require('path').join(__dirname,'..')+'/';
const src=fs.readFileSync(R+'assets/icon.svg','utf8');
const inner=src.replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'');
const defs=inner.match(/<defs>[\s\S]*?<\/defs>/)[0];const art=inner.replace(defs,'');
const make=(bg,scale)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}${bg}<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${art}</g></svg>`;
const BGR='<rect width="512" height="512" rx="112" fill="url(#bg)"/>',BGF='<rect width="512" height="512" fill="url(#bg)"/>';
const out=[['icon-512-v2.png',512,make(BGR,0.92)],['icon-192-v2.png',192,make(BGR,0.92)],['icon-maskable-v2.png',512,make(BGF,0.76)],['apple-touch-icon-v2.png',180,make(BGF,0.86)]];
(async()=>{const b=await chromium.launch();const p=await b.newPage();
for(const[f,size,svg]of out){await p.setViewportSize({width:size,height:size});
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ',`<svg width="${size}" height="${size}" `)}</body></html>`);
  await p.screenshot({path:R+f,omitBackground:true,clip:{x:0,y:0,width:size,height:size}});}
// önizleme: ana ekran taklidi
const img=f=>'data:image/png;base64,'+fs.readFileSync(R+f).toString('base64');
await p.setViewportSize({width:900,height:520});
await p.setContent(`<html><body style="margin:0;font-family:system-ui;background:#2a3346;color:#fff;display:flex;gap:40px;padding:36px;align-items:flex-start">
<div style="text-align:center"><img src="${img('icon-512-v2.png')}" width="300"><div style="margin-top:8px;opacity:.8">Simge (512 px)</div></div>
<div style="display:grid;grid-template-columns:repeat(2,130px);gap:28px 30px;text-align:center;font-size:14px">
 <div><img src="${img('icon-maskable-v2.png')}" width="96" style="border-radius:50%"><div>Android (yuvarlak)</div></div>
 <div><img src="${img('icon-maskable-v2.png')}" width="96" style="border-radius:28px"><div>Android (kare)</div></div>
 <div><img src="${img('apple-touch-icon-v2.png')}" width="96" style="border-radius:22px"><div>iPhone</div></div>
 <div><img src="${img('icon-192-v2.png')}" width="48"><div>Küçük boy</div></div>
</div></body></html>`);
await p.screenshot({path:require('os').tmpdir()+'/simge-onizleme.png'});await b.close()})();
