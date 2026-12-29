// ══════════════════════════════════════════════════════════════
// docs/bosta-table-check.mjs — فحص جداول «رفع بوسطة» (EcoTable v1.0.0 · html-builder v10.5.0)
//
// 🔴 فحص متصفح فعلي بـWorker وهمي لـ`Bosta-Orders-Upload.html`: الجداول على محرّك `EcoTable`
//    (رفع · سجل server-side · قاموس العناوين) · أزرار الخلايا · مربعات حالة العنوان · تبديل الوضع ·
//    تأكيد الرفع · كاش الصفوف · مفيش تاب «إعادة الرفع» ولا تصدير أوردرات.
// ⚠️ فحص المحرّك العام (`checkTables` من `suite.mjs`) بيتشغّل لو `ECO_SUITE` فيه مسار المهارة.
// ⚠️ الملف ده **مش** في `queues-check`/`tools-check` — الأداة دي كانت برّه الفحصين من v1.13.0.
//    خطأ تحميل الموارد الخارجية (الخطوط · ExcelJS) بيتتجاهل — البنود هنا عن الصفحة مش عن الشبكة.
// التشغيل:  npm i playwright --no-save && node docs/bosta-table-check.mjs   (PW_CHROMIUM=… لو لزم)
// ══════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.png':'image/png' };
const server = http.createServer((req,res)=>{ const f=path.join(ROOT,decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/,'')); if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('nf');} res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'}); res.end(fs.readFileSync(f)); });
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const BASE=`http://127.0.0.1:${server.address().port}`;
let pass=0, fail=0; const is=(c,m,d='')=>{ c?pass++:fail++; console.log(c?'  ✅':'  ❌',m,c?'':d); };
const browser = await chromium.launch({ args:['--no-sandbox'], ...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{}) });

const prov=['Cairo','Giza','Alexandria','Giza','Cairo','Menofia','Sharqia','Giza','Cairo','Dakahlia'];
const modes=['district','zone','province','ambiguous','district','cityDoubt','district','zone','district','district'];
const rows=prov.map((p,i)=>({ orderId:String(1000+i), orderNumber:'#'+(59600+i), customer:'عميل '+i+' اسم طويل جدا جدا', phone:'0100000000'+i,
  province:p, addressCity:'مدينة '+i, address1:'شارع '+i+' عنوان طويل شوية للاختبار', address2:'', createdAt:new Date(Date.UTC(2026,9,11-i%3,10)).toISOString(),
  s1: i%4===0?'Confirmed + Edit':'Confirmed', addressOk:true, uploadable:true, mode:modes[i], ambiguous:modes[i]==='ambiguous', cityDoubt:modes[i]==='cityDoubt',
  candidates:[{districtId:'d1',name:'A'},{districtId:'d2',name:'B'}], zoneName:'Z', zoneId:'z'+i, districtName:'D'+i, districtId:'d'+i, cityId:'c'+i, cityName:p, cityNameAr:'', alreadyUploaded:false, problems:[] }));
const logs=Array.from({length:30},(_,i)=>({ timestamp:new Date(Date.UTC(2026,9,10,8,i)).toISOString(), employee:i%2?'Ahmed_Ibraheem':'Sara', type:i%5?'uploaded':'skipped',
  order_name:'#'+(59000+i), order_id:String(900+i), notes:'ملاحظة '+i, extra:JSON.stringify({result:'success',tracking_number:'85672163'+i,contract_used:'documented',district_sent:'Dokki'}) }));
const calls=[];
async function mk(){
  const ctx=await browser.newContext({ viewport:{width:1500,height:900} }); const page=await ctx.newPage(); const errs=[];
  page.on('pageerror',e=>errs.push(e.message)); page.on('console',m=>{ if(m.type()==='error'&&!/ERR_TUNNEL|net::ERR/.test(m.text())) errs.push('c:'+m.text()); });
  await page.addInitScript(()=>{ sessionStorage.setItem('woc_session',JSON.stringify({v:1,username:'Ahmed_Ibraheem',displayName:'Ahmed Ibraheem',loginAt:'2026-10-11T08:00:00.000Z'})); localStorage.setItem('warehouse_ops_worker_secret','S'); });
  await page.route('**/*.workers.dev/**', async route=>{
    const u=new URL(route.request().url()); const a=u.searchParams.get('action'); calls.push({a,q:Object.fromEntries(u.searchParams)});
    let body={ ok:true, success:true, version:'99.0.0', checks:[], entries:[], employees:[], total:0 };
    if(a==='get_aliases') body={...body, aliases:[{id:1,term:'فليمنج',alias:'فليمينج',createdBy:'Sara',createdAt:'2026-10-01T10:00:00Z'},{id:2,term:'عبدالرحمن',alias:'عبد الرحمن',createdBy:'Ahmed_Ibraheem',createdAt:'2026-10-02T10:00:00Z'}]};
    if(a==='delete_alias') body={...body, aliases:[]};
    if(a==='get_employees') body={...body, employees:[{username:'Sara',display_name:'سارة'},{username:'Ahmed_Ibraheem',display_name:'أحمد'}]};
    if(a==='get_orders') body={...body, rows, filterGuard:{checked:true,consistent:true}, catalogLoaded:true};
    if(a==='fetch_candidates') body={...body, rows:[], catalogLoaded:true};
    if(a==='get_logs'){ let e=logs; const s=u.searchParams.get('search'); if(s) e=e.filter(x=>x.order_name.includes(s)||x.notes.includes(s)); const t=u.searchParams.get('types'); if(t) e=e.filter(x=>t.split(',').includes(x.type)); body={...body, entries:e}; }
    if(a==='get_logs_count'){ let e=logs; const s=u.searchParams.get('search'); if(s) e=e.filter(x=>x.order_name.includes(s)||x.notes.includes(s)); const t=u.searchParams.get('types'); if(t) e=e.filter(x=>t.split(',').includes(x.type)); body={...body,total:e.length}; }
    await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(body)});
  });
  return {ctx,page,errs};
}
const {page,errs}=await mk();
const T='[data-et-id="bosta-upload-s1"]', TRE='[data-et-id="bosta-upload-re"]';
await page.goto(BASE+'/Bosta-Orders-Upload.html'); await page.waitForSelector(T+' tbody tr:not(.et-state)',{timeout:8000});
await page.waitForTimeout(600);
const rowsN=()=>page.$$eval(T+' tbody tr:not(.et-state)',t=>t.length);
const cnt=()=>page.$eval(T+' .et-results-count',e=>e.textContent.trim());
console.log('\n── التابات والأزرار ──');
is(await page.$('#tabReupload')===null,'تاب «جاهز لإعادة الرفع» اتشال');
is(!(await page.$eval('body',e=>e.innerText)).includes('جاهز لإعادة الرفع'),'ولا نص ليه في الصفحة');
is(await page.$$eval('button',b=>b.filter(x=>/تصدير XLSX|ملف بوسطة/.test(x.textContent)&&x.closest('#panelMain')).length)===0,'مفيش تصدير أوردرات في تاب «جاهز للرفع»');
is(await page.evaluate(()=>['exportOrdersXLSX','exportBostaExcel','openStatusConfirmModal','clearUploadMarks','confirmDuplicates'].every(f=>typeof window[f]==='undefined')),'دوال التصدير والمكرر اتشالت');
console.log('\n── جدول الرفع ──');
is(await rowsN()===10,'10 صفوف اترسمت');
const funnels=await page.$$eval(T+' thead [data-flt]',b=>b.map(x=>x.dataset.flt));
is(JSON.stringify(funnels)==='["orderNumber","date","customer","shopifyAddr","cityName","districtZone","district","addrMode","s1"]','قمع لكل عمود: '+funnels);
is(await page.$eval('#jobBtn-s1 .jb-n',e=>e.textContent)==='10','عدّاد الوضع = الأوردرات اللي ما اترفعتش');
// الأوردر المرفوع قبل كده مخفي
await page.evaluate(()=>{ allRows[9].alreadyUploaded=true; mainTable.setRows(mainRows()); });
is(await rowsN()===9,'المرفوع قبل كده مش في الجدول');
await page.evaluate(()=>{ delete allRows[9].alreadyUploaded; mainTable.setRows(mainRows()); });
// فلتر المحافظة + مربعات حالة العنوان
await page.click(T+' [data-flt="shopifyAddr"]'); await page.click('.et-pop [data-ms="Giza"]'); await page.click('.et-pop [data-ms="Cairo"]');
await page.keyboard.press('Escape');
is(await cnt()==='6','Giza+Cairo = 6 ('+await cnt()+')');
await page.click(T+' [data-clearall]'); is(await cnt()==='10','مسح كل الفلاتر → 10');
await page.click('#addrChips [data-am="district"]'); await page.waitForTimeout(150);
is(await cnt()==='5'&&await page.$eval(T+' th[data-col="addrMode"]',e=>e.classList.contains('et-flt-on')),'مربع «مطابقة كاملة» = فلتر العمود: '+await cnt());
is(await page.$eval('#addrChips [data-am="district"]',e=>e.classList.contains('on')),'والمربع متعلّم');
await page.click(T+' [data-clearall]'); await page.waitForTimeout(150);
is(await page.$('#addrChips .addr-chip.on')===null,'مسح الفلاتر بيشيل علامة المربعات');
await page.click('#addrChips [data-am-row="district,zone"]'); await page.waitForTimeout(150);
is(await cnt()==='7','«قابل للرفع» = المطابقة + المدينة: '+await cnt());
await page.click(T+' [data-clearall]');
// التحديد و«رفع الكل»
const allN=()=>page.$eval('#bulkAllCnt',e=>e.textContent), selN=()=>page.$eval('#bulkSelCnt',e=>e.textContent);
is(await allN()==='7','«رفع الكل» = الصفوف القابلة للرفع: '+await allN());
is(await page.$eval(T+' tbody tr:has-text("#59602") [data-selrow]',e=>e.disabled),'الصف الموقوف مقفول الشيك بوكس');
is(await page.$eval(T+' tbody tr:has-text("#59602")',e=>e.classList.contains('row-blocked')),'وملوّن');
await page.click(T+' [data-selall]'); await page.waitForTimeout(100);
is(await selN()==='7','«تحديد الكل» = 7 ('+await selN()+')');
await page.click('#clearSelBtn'); is(await selN()==='0','إلغاء التحديد');
await page.click(T+' tbody tr:has-text("#59600") [data-selrow]');
is(await selN()==='1'&&!(await page.$eval('#bulkBtn',e=>e.disabled)),'تحديد صف واحد بيفعّل «رفع المحدد»');
await page.click('#bulkBtn'); await page.waitForTimeout(150);
is(await page.$eval('#bulkAllOverlay',e=>e.classList.contains('open'))&&(await page.$eval('#bulkAllStats',e=>e.textContent)).includes('1'),'نافذة التأكيد على المحدد بس');
await page.evaluate(()=>closeBulkAllConfirm()); await page.click('#clearSelBtn');
// بحث برقم الأوردر والعميل
await page.click(T+' [data-flt="orderNumber"]'); await page.fill('.et-pop [data-q]','59603'); await page.waitForTimeout(150);
is(await cnt()==='1','بحث برقم الأوردر: '+await cnt()); await page.click(T+' [data-clearall]');
await page.click(T+' [data-flt="customer"]'); await page.fill('.et-pop [data-q]','عميل 7'); await page.waitForTimeout(150);
is(await cnt()==='1','بحث باسم العميل: '+await cnt()); await page.click(T+' [data-clearall]');
is(await page.$eval(T+' thead th',e=>getComputedStyle(e).position)==='sticky','العناوين sticky');
// ── تأكيد «المحافظة فقط» من الجدول + autofocus نافذة المنطقة (v1.37.0) ──
console.log('\n── تأكيد المحافظة فقط · autofocus ──');
{
  const tr=n=>`${T} tbody tr:has-text("#${n}")`;
  const btn=n=>page.$(`${tr(n)} .prov-confirm-btn`);
  const modeCell=n=>page.$eval(tr(n),e=>e.querySelector('.badge')?.className||'');
  is(!!await btn(59602),'صف «المحافظة فقط» عليه زرار تأكيد');
  is(await (await btn(59602)).evaluate(e=>e.textContent.includes('تأكيد')),'نص الزرار «تأكيد»');
  is(await (await btn(59602)).evaluate(e=>!e.hasAttribute('title')),'الزرار من غير tooltip');
  const others=await page.$$eval(T+' tbody .prov-confirm-btn',b=>b.length);
  is(others===2,'الزرار على صف «المحافظة فقط» وصف الشك بس ('+others+')');
  is(await page.$(`${tr(59603)} .prov-confirm-btn`)===null,'صف «أكتر من مطابقة» ما فيهوش زرار');
  is((await modeCell(59602)).includes('badge-warn'),'البادج أصفر قبل التأكيد');
  const uploadableBefore=await page.evaluate(()=>rowUploadable(allRows.find(r=>r.orderId==='1002')));
  is(uploadableBefore===false,'الصف موقوف عن الرفع قبل التأكيد');
  await (await btn(59602)).click(); await page.waitForTimeout(150);
  is(await page.$eval('#districtOverlay',e=>!e.classList.contains('open')),'ضغط التأكيد ما فتحش نافذة المنطقة');
  is(await page.evaluate(()=>JSON.stringify(districtOverride['1002']))==='{"forceProvince":true}','كتب {forceProvince:true} بالظبط (نفس زرار النافذة)');
  is(await page.evaluate(()=>rowUploadable(allRows.find(r=>r.orderId==='1002'))),'الصف بقى قابل للرفع');
  is((await modeCell(59602)).includes('badge-success'),'البادج بقى أخضر');
  is(await page.$(`${tr(59602)} .prov-confirm-btn`).then(b=>b.evaluate(e=>e.textContent.includes('تراجع'))),'ظهر زرار «تراجع»');
  is(await rowsN()===10,'الصف فضل في الجدول');
  // تراجع
  await (await btn(59602)).click(); await page.waitForTimeout(150);
  is(await page.evaluate(()=>districtOverride['1002']===undefined),'التراجع مسح التثبيت');
  is((await modeCell(59602)).includes('badge-warn')&&(await (await btn(59602)).evaluate(e=>e.textContent.includes('تأكيد'))),'رجع أصفر وزرار «تأكيد»');
  // لو التثبيت معاه مدينة معدّلة — مفيش تراجع
  await page.evaluate(()=>{ districtOverride['1002']={forceProvince:true,cityId:'cX',cityName:'X'}; applyFilters(); });
  await page.waitForTimeout(100);
  is(await page.$(`${tr(59602)} .prov-confirm-btn`)===null,'تثبيت معاه مدينة معدّلة: مفيش زرار تراجع');
  await page.evaluate(()=>{ delete districtOverride['1002']; applyFilters(); }); await page.waitForTimeout(100);
  // ── تأكيد المحافظة على صف «المحافظة خطأ غالباً» (cityDoubt = 59605) ──
  is(!!await btn(59605),'صف «المحافظة خطأ غالباً» عليه زرار تأكيد المحافظة');
  is(await page.evaluate(()=>rowUploadable(allRows.find(r=>r.orderId==='1005')))===false,'صف الشك موقوف قبل التأكيد');
  await (await btn(59605)).click(); await page.waitForTimeout(150);
  is(await page.evaluate(()=>JSON.stringify(districtOverride['1005']))==='{"forceProvince":true}','تأكيد الشك كتب {forceProvince:true}');
  is(await page.evaluate(()=>rowUploadable(allRows.find(r=>r.orderId==='1005'))),'صف الشك بقى قابل للرفع');
  is(await page.evaluate(()=>rowAddrMode(allRows.find(r=>r.orderId==='1005')))==='province','بقى «المحافظة فقط»');
  await (await btn(59605)).click(); await page.waitForTimeout(150);
  is(await page.evaluate(()=>districtOverride['1005']===undefined&&rowAddrMode(allRows.find(r=>r.orderId==='1005'))==='cityDoubt'),'التراجع رجّعه «خطأ غالباً»');
  // ── اقتراحات «المحافظة خطأ غالباً» في التلات أعمدة (59605) ──
  await page.evaluate(()=>{ const r=allRows.find(r=>r.orderId==='1005');
    r.crossCity=[{kind:'district',cityId:'g1',cityName:'Giza',cityNameAr:'الجيزه',districtId:'gd1',districtName:'Dokki',districtNameAr:'الدقي',zone:'Dokki',zoneAr:'الدقي',zoneId:'gz1'},
      {kind:'zone',cityId:'g2',cityName:'Cairo',cityNameAr:'القاهره',zone:'Obour',zoneAr:'العبور',zoneId:'oz1'}]; applyFilters(); });
  const x=sel=>page.$$eval(`${tr(59605)} ${sel}`,b=>b.map(e=>e.textContent.trim()));
  is((await x('.cross-gov')).join('|')==='🏙️ الجيزه فقط|🏙️ القاهره فقط','زرار لكل محافظة مقترحة: '+await x('.cross-gov'));
  is((await x('.cross-zone')).length===2&&(await x('.cross-district')).length===1,'زرار لكل مدينة ومنطقة مقترحة');
  is((await x('.cross-more')).join('|')==='اختر محافظة أخرى|اختر مدينة أخرى|اختر منطقة أخرى','«اختر … أخرى» في التلات أعمدة');
  is(await page.$eval(`${tr(59605)} .cross-more`,e=>{const c=getComputedStyle(e);return c.borderTopWidth==='1px'&&c.fontWeight==='400'&&c.fontSize==='14px'}),'زرار القرار أزرق من غير Bold');
  is(await page.$$eval(T+' tbody .cand-stack .mini-btn.doubt',b=>b.length)===0&&(await x('.cross-district'))[0]==='الجيزه ◀ الدقي ◀ الدقي','مربعات محايدة والترتيب محافظة ◀ مدينة ◀ منطقة: '+await x('.cross-district'));
  for(const [cls,mode,want] of [['cross-gov','province','{"forceProvince":true,"cityId":"g1"'],['cross-zone','zone','{"forceZone":true,"zoneId":"gz1"'],['cross-district','district','{"districtId":"gd1"']]){
    await page.click(`${tr(59605)} .${cls}`); await page.waitForTimeout(120);
    const got=await page.evaluate(()=>[JSON.stringify(districtOverride['1005']),rowAddrMode(allRows.find(r=>r.orderId==='1005')),rowUploadable(allRows.find(r=>r.orderId==='1005'))]);
    is(got[0].startsWith(want)&&got[0].includes('"cityId":"g1"')&&got[1]===mode&&got[2],cls+' ⇒ '+mode,JSON.stringify(got));
    await (await btn(59605)).click(); await page.waitForTimeout(120);
    is(await page.evaluate(()=>districtOverride['1005']===undefined),cls+': تراجع');
  }
  await page.evaluate(()=>{ delete allRows.find(r=>r.orderId==='1005').crossCity; applyFilters(); });
  // ── احتمالات متعددة من الجدول (59603) ──
  await page.evaluate(()=>{ const r=allRows.find(r=>r.orderId==='1003');
    r.candidates=[{id:'d1',name:'A',nameAr:'ا',zone:'Z1',zoneAr:'',zoneId:'z1',matchedText:'ا'},{id:'d2',name:'B',nameAr:'ب',zone:'Z2',zoneAr:'',zoneId:'z2',matchedText:'ب'},
      {id:'d3',name:'C',nameAr:'ج',zone:'Z2',zoneAr:'',zoneId:'z2',matchedText:'ج'},{id:'d4',name:'D',nameAr:'د',zone:'Z3',zoneId:'z3',matchedText:'د'}]; applyFilters(); });
  const n=sel=>page.$$eval(`${tr(59603)} ${sel}`,b=>b.length);
  is(await page.$eval(`${tr(59603)} .cand-zone`,e=>{const td=e.closest('td'),o=td.parentElement.querySelector('.cand-btn').closest('td');return td!==o&&td.nextElementSibling===o}),'أزرار المدينة في عمود «مدينة بوسطة» (قبل عمود المنطقة)');
  is(await n('.cand-btn')===3,'3 احتمالات بس');
  await page.evaluate(()=>{ allRows.find(r=>r.orderId==='1003').addressZones=[{zoneId:'z9',zone:'ElMokattam',zoneAr:'المقطم'}]; applyFilters(); });
  is(await n('.cand-zone')===3,'مدينة العنوان بتظهر كزرار');
  await page.click(`${tr(59603)} .cand-zone`); await page.waitForTimeout(120);
  is(await page.evaluate(()=>districtOverride['1003']?.zoneId==='z9'),'اختيار مدينة العنوان');
  await page.click(`${tr(59603)} .prov-confirm-btn`); await page.waitForTimeout(120);
  await page.evaluate(()=>{ delete allRows.find(r=>r.orderId==='1003').addressZones; applyFilters(); });
  is(await n('.cand-zone')===2,'زرار «المدينة فقط» لكل مدينة مرة واحدة');
  is(await page.$eval(`${tr(59603)} .cand-more`,e=>e.textContent.trim()==='اختر منطقة أخرى (+1)'),'«اختر منطقة أخرى (+1)»');
  is(await page.$eval(`${tr(59603)} .cand-more-city`,e=>e.textContent.trim()==='اختر مدينة أخرى'),'«اختر مدينة أخرى» في عمود المدينة');
  is(await page.$$eval(`${tr(59603)} .cand-btn small`,b=>b.length)===0,'مفيش سطر «طابق»');
  await page.click(`${tr(59603)} .cand-btn`); await page.waitForTimeout(120);
  is(await page.evaluate(()=>districtOverride['1003']?.districtId==='d1'&&rowAddrMode(allRows.find(r=>r.orderId==='1003'))==='district'&&rowUploadable(allRows.find(r=>r.orderId==='1003'))),'اختيار منطقة من الجدول');
  is(await page.$eval('#districtOverlay',e=>!e.classList.contains('open')),'من غير ما تتفتح النافذة');
  await page.click(`${tr(59603)} .prov-confirm-btn`); await page.waitForTimeout(120);
  is(await page.evaluate(()=>districtOverride['1003']===undefined),'تراجع المنطقة');
  await page.click(`${tr(59603)} .cand-zone`); await page.waitForTimeout(120);
  is(await page.evaluate(()=>districtOverride['1003']?.forceZone===true&&districtOverride['1003']?.zoneId==='z1'&&rowAddrMode(allRows.find(r=>r.orderId==='1003'))==='zone'),'اختيار المدينة فقط');
  await page.click(`${tr(59603)} .prov-confirm-btn`); await page.waitForTimeout(120);
  is(await page.evaluate(()=>districtOverride['1003']===undefined),'تراجع المدينة');
  // autofocus
  await page.evaluate(()=>openDistrictPicker('1002')); await page.waitForTimeout(250);
  is(await page.evaluate(()=>document.activeElement&&document.activeElement.id)==='dpSearch','أول ما النافذة تفتح الفوكس على مربع البحث');
  await page.keyboard.type('abc'); await page.waitForTimeout(50);
  is(await page.$eval('#dpSearch',e=>e.value)==='abc','الكتابة على الكيبورد دخلت مربع البحث على طول');
  await page.evaluate(()=>closeDistrictPicker());
  // فتح من الزرار في الجدول (مش من الـ API) بيفوكس برضه
  await page.click(`${tr(59602)} .zone-empty`); await page.waitForTimeout(250);
  is(await page.evaluate(()=>document.activeElement&&document.activeElement.id)==='dpSearch','الفتح من زرار الجدول بيفوكس على البحث');
  await page.evaluate(()=>closeDistrictPicker()); await page.waitForTimeout(100);
}
// تبديل الوضع
console.log('\n── تبديل الوضع ──');
await page.click('#jobBtn-return'); await page.waitForTimeout(600);
const colsR=await page.$$eval(TRE+' thead th',c=>c.map(x=>x.dataset.col));
is(colsR.includes('cycle')&&colsR.includes('cod')&&!colsR.includes('s1'),'أعمدة الاسترجاع: '+colsR);
is(await page.$(T)===null&&await page.$$eval('.et',e=>e.length)>0,'جدول الشحن اتشال واتبنى جدول الاسترجاع');
await page.click('#jobBtn-s1'); await page.waitForSelector(T+' tbody tr:not(.et-state)'); await page.waitForTimeout(300);
is(await rowsN()===10,'رجوع للشحن العادي');
// السجل (server-side)
console.log('\n── جدول السجل ──');
const L='[data-et-id="bosta-log"]', last=a=>[...calls].reverse().find(c=>c.a===a);
await page.click('#tabLog'); await page.waitForSelector(L+' tbody tr:not(.et-state)'); await page.waitForTimeout(400);
const lf=await page.$$eval(L+' thead [data-flt]',b=>b.map(x=>x.dataset.flt));
is(JSON.stringify(lf)==='["date","employee","type","orderName"]','قمع السجل: '+lf);
is(last('get_logs').q.limit==='100'&&last('get_logs').q.offset==='0','صفحة 100');
await page.click(L+' [data-flt="type"]'); await page.click('.et-pop [data-ms="skipped"]'); await page.waitForTimeout(700);
is(last('get_logs').q.types==='skipped'&&last('get_logs_count').q.types==='skipped','فلتر النوع اتبعت للسيرفر وللعدّ');
is(await page.$eval(L+' .et-results-count',e=>e.textContent.trim())==='6','النتائج 6 من السيرفر');
await page.keyboard.press('Escape');
await page.click(L+' [data-flt="employee"]'); await page.click('.et-pop [data-ms="Sara"]'); await page.waitForTimeout(700);
is(last('get_logs').q.employees==='Sara','فلتر الموظف بأسماء get_employees');
await page.keyboard.press('Escape');
await page.click(L+' [data-flt="orderName"]'); await page.fill('.et-pop [data-q]','59005'); await page.waitForTimeout(1000);
is(last('get_logs').q.search==='59005','البحث اتبعت: '+last('get_logs').q.search);
await page.keyboard.press('Escape');
await page.click(L+' [data-flt="date"]'); await page.click('.et-pop [data-preset="today"]'); await page.waitForTimeout(700);
is(!!last('get_logs').q.dateFrom&&last('get_logs').q.dateFrom===last('get_logs').q.dateTo,'فلتر التاريخ: dateFrom/dateTo');
await page.keyboard.press('Escape');
await page.click(L+' [data-clearall]'); await page.waitForTimeout(700);
const g3=last('get_logs').q; is(!g3.search&&!g3.types&&!g3.employees&&!g3.dateFrom,'مسح كل فلاتر السجل');
await page.click(L+' th [data-sort="employee"]'); await page.waitForTimeout(400);
is(last('get_logs').q.sortBy==='employee'&&last('get_logs').q.sortDir==='asc','الترتيب server-side');
const exp=page.waitForEvent('download',{timeout:4000}).catch(()=>null);
await page.click(L+' [data-et-act="export"]'); await page.waitForTimeout(500);
is(!!last('get_logs_export'),'تصدير السجل بينده get_logs_export');
// قاموس العناوين
console.log('\n── قاموس العناوين ──');
const A='[data-et-id="bosta-alias"]';
await page.click('#tabAliases'); await page.waitForSelector(A+' tbody tr:not(.et-state)'); await page.waitForTimeout(200);
is(await page.$$eval(A+' tbody tr:not(.et-state)',r=>r.length)===2,'صفّين في القاموس');
await page.click(A+' [data-flt="createdBy"]'); await page.click('.et-pop [data-ms="Sara"]'); await page.keyboard.press('Escape');
is(await page.$eval(A+' .et-results-count',e=>e.textContent)==='1','فلتر «أضافها»');
await page.click(A+' [data-clearall]');
await page.click(A+' tbody tr:has-text("فليمنج") [data-et-act="del"]'); await page.waitForTimeout(200);
is(await page.evaluate(()=>document.getElementById('askOverlay').classList.contains('open')&&document.activeElement.id==='askCancel'),'نافذة تأكيد الحذف · الإلغاء هو الافتراضي');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
is(!last('delete_alias'),'Escape = مفيش حذف');
await page.click(A+' tbody tr:has-text("فليمنج") [data-et-act="del"]'); await page.click('#askOk'); await page.waitForTimeout(300);
is(!!last('delete_alias'),'زرار الحذف بينده delete_alias');
await page.click('#tabMain'); await page.waitForTimeout(300);
// تأكيد الأفعال اللي مالهاش رجعة
console.log('\n── تأكيد إلغاء الشحنة وإعادة الرفع ──');
const askOpen=()=>page.$eval('#askOverlay',e=>e.classList.contains('open'));
await page.evaluate(()=>{ cancelShipment('111','1000','#59600'); }); await page.waitForTimeout(150);
is(await askOpen()&&(await page.$eval('#askLead',e=>e.textContent)).includes('111'),'إلغاء الشحنة بيسأل ويسمّي رقم التتبع');
await page.click('#askCancel'); await page.waitForTimeout(200);
is(!last('cancel_re'),'«إلغاء» = مفيش نداء لبوسطة');
await page.evaluate(()=>{ cancelShipment('111','1000','#59600'); }); await page.click('#askOk'); await page.waitForTimeout(300);
is(!!last('cancel_re'),'«إلغاء الشحنة» بينده cancel_re');
await page.evaluate(()=>{ redo.look={orderName:'#59600',jobType:'s1',cancel:['222'],blocked:null}; redo.row=allRows[0]; submitRedo(); }); await page.waitForTimeout(150);
is(await askOpen()&&(await page.$eval('#askLines',e=>e.textContent)).includes('222'),'إعادة الرفع بتسمّي الشحنة اللي هتتلغي');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
is(!(await askOpen())&&!last('reupload'),'Escape = مفيش إعادة رفع');
await page.evaluate(()=>{ redo.look=null; redo.row=null; });
// ── بنود خاصة بهب المخزن (الصفحة نسخة متطابقة بالبايت مع هب الشحن — اللي بيختلف جاي من hub-config/core) ──
is((await page.title()).includes('رفع بوسطة') && (await page.title()).includes('مركز عمليات المخزن'),'عنوان التاب باسم مركز المخزن (ECO_HUB.name)',await page.title());
is(await page.evaluate(()=>ECO_HUB.isBusy()===false),'حارس الدفعة: ECO_HUB.isBusy() = false وقت الراحة');
is(await page.evaluate(()=>{ uploadRunning=true; const b=ECO_HUB.isBusy(); uploadRunning=false; return b; }),'🔴 والخروج التلقائي موقوف وقت الرفع: ECO_HUB.isBusy() = true لما uploadRunning');
const auths=[]; page.on('request',r=>{ if(/workers\.dev/.test(r.url())&&r.method()!=='OPTIONS') auths.push(r.headers()['authorization']); });
await page.reload(); await page.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await page.waitForTimeout(500);
const SEC=await page.evaluate(()=>localStorage.getItem('warehouse_ops_worker_secret'));
is(auths.length>0&&SEC&&auths.every(a=>a==='Bearer '+SEC),'🔴 كل النداءات بسر مجموعة المخزن بالظبط',JSON.stringify(auths.slice(0,2)));
is(await page.evaluate(()=>getSecret()===localStorage.getItem('warehouse_ops_worker_secret')),'السر من مفتاح المخزن `warehouse_ops_worker_secret`');
is(await page.evaluate(()=>ecoSession.username==='Ahmed_Ibraheem' && !!sessionStorage.getItem('woc_session') && !sessionStorage.getItem('dco_session')),'الجلسة من `woc_session` بس');

// ── §CACHE-ROWS + §FRESH-UNIT — «رفع بوسطة»: كاش الصفوف (١٠ د) + الوحدة الموحّدة + التأكد قبل الرفع (طلب أحمد 25-10-2026) ──
console.log('\n── رفع بوسطة: كاش الصفوف + الوحدة الموحّدة + التأكد قبل الرفع ──');
{
  const g = (extra) => calls.filter(c=>c.a==='get_orders'&&(!extra||extra(c)));
  const a = await mk(); const p = a.page;
  calls.length = 0;
  await p.goto(BASE+'/Bosta-Orders-Upload.html'); await p.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await p.waitForTimeout(700);
  is(g().length===1,'أول فتح: نداء `get_orders` واحد',String(g().length));
  is(await p.$('#mainFresh .eco-qref')!==null&&await p.$('#mainFresh .eco-agebox')!==null,'🔴 زرار التحديث و«آخر تحديث منذ:» بنفس ماركب صف الرئيسية (`.eco-qref` + `.eco-agebox`)');
  is(await p.$('#mainFresh .eco-rbtn-badge, #mainRefreshBtn')===null,'⛔ بلا بادج رقم ولا زرار `eco-rbtn` القديم');
  is((await p.$eval('#mainFreshBtn',e=>e.textContent.replace(/\s/g,'')))==='↻تحديث','نص الزرار «↻ تحديث»');
  is(await p.$$eval('#panelMain button',b=>b.filter(x=>x.textContent.includes('↺')).length)===0,'⛔ مفيش زرار «↺ تحديث» مكرر في صف جدول الرفع');
  is(await p.$eval('#mainFresh',e=>/age-(fresh|ok)/.test(e.className)),'الوحدة بلون مرحلة العمر بعد الجلب');
  await p.reload(); await p.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await p.waitForTimeout(900);
  is(g().length===1,'🔴 الفتح التاني (كاش < ١٠ د) = صفر نداء `get_orders` جديد',String(g().length));
  is((await p.$eval('#mainFreshAgo',e=>e.textContent)).trim()!=='في انتظار التحديث...','الختم من الكاش (بوقته الحقيقي)');
  const KEY = await p.evaluate(()=>ECO_CACHE_UPLOAD_ROWS.s1);
  await p.evaluate((k)=>{ const c=JSON.parse(sessionStorage.getItem(k)); c.at=new Date(Date.now()-11*60000).toISOString(); sessionStorage.setItem(k,JSON.stringify(c)); },KEY);
  await p.reload(); await p.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await p.waitForTimeout(700);
  is(g().length===2,'كاش أقدم من ١٠ دقايق = جلب جديد',String(g().length));
  // زرار «تحديث» = جلب بـ refresh=1
  await p.click('#mainFreshBtn'); await p.waitForTimeout(900);
  is(g(c=>c.q.refresh==='1').length>=1,'زرار «تحديث» بيجيب بـ `refresh=1` (تجاوز كاش الـ Worker)');
  // 🔴 خيار ب: الرفع من عرض الكاش بيجيب نسخة طازة ويقارن — الأوردر اتغيّرت حالته فبيوقف
  await p.reload(); await p.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await p.waitForTimeout(700);
  calls.length = 0;
  rows[0].alreadyUploaded = true;
  await p.evaluate(()=>{ startUpload([allRows[0]]); }); await p.waitForTimeout(1200);
  is(g(c=>c.q.refresh==='1').length===1,'🔴 قبل الرفع: جلب طازة (`refresh=1`) للتأكد',JSON.stringify(calls.map(c=>c.a)));
  is(!calls.some(c=>c.a==='upload'),'🔴 الأوردر اتغيّر (`alreadyUploaded`) = **صفر نداء رفع**');
  is(await p.evaluate(()=>mainTable.selected().length===0&&!mainTable.rows().some(r=>r.orderId===allRows[0].orderId)),'القايمة اتحدّثت والأوردر المرفوع خرج منها');
  is((await p.$eval('.toast-container',e=>e.textContent)).includes('اتغيّرت'),'توست بيقول إن الحالة اتغيّرت');
  rows[0].alreadyUploaded = undefined; delete rows[0].alreadyUploaded;
  await a.ctx.close();
  // مفيش تغيير → بيكمّل (وبعد جلب طازة واحد بس)
  const b = await mk(); const q = b.page;
  await q.goto(BASE+'/Bosta-Orders-Upload.html'); await q.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await q.waitForTimeout(500);
  await q.reload(); await q.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)',{timeout:8000}); await q.waitForTimeout(700);
  calls.length = 0;
  await q.evaluate(()=>{ startUpload([allRows[1]]); }); await q.waitForTimeout(1200);
  is(g(c=>c.q.refresh==='1').length===1,'مفيش تغيير: جلب طازة واحد قبل الرفع',JSON.stringify(calls.map(c=>c.a)));
  is(!(await q.$eval('.toast-container',e=>e.textContent)).includes('اتغيّرت'),'ومفيش تحذير تغيّر — الرفع بيكمّل');
  await b.ctx.close();
}
if (process.env.ECO_SUITE) {
  console.log('\n── فحص المحرّك العام (suite.mjs) ──');
  const { checkTables } = await import(path.join(process.env.ECO_SUITE, 'suite.mjs'));
  const c = await mk();
  await c.page.goto(BASE+'/Bosta-Orders-Upload.html'); await c.page.waitForSelector('[data-et-id="bosta-upload-s1"] tbody tr:not(.et-state)'); await c.page.waitForTimeout(800);
  let r = await checkTables(c.page, { ids:['bosta-upload-s1'] }); pass+=r.pass; fail+=r.fail;
  await c.page.click('#tabAliases'); await c.page.waitForTimeout(600);
  r = await checkTables(c.page, { ids:['bosta-alias'] }); pass+=r.pass; fail+=r.fail;
  errs.push(...c.errs); await c.ctx.close();
}
is(errs.length===0,'صفر أخطاء كونسول',errs.join(' | '));
console.log(`\n${pass} ✅  ${fail} ❌`); await browser.close(); server.close(); process.exit(fail?1:0);
