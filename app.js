if(!CanvasRenderingContext2D.prototype.roundRect)CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){r=Math.min(r||0,w/2,h/2);this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()};
const $=id=>document.getElementById(id);const DBKEY='university_id_mobile_students_v1';let students=load(),photoData='',photoImg=null,deferredPrompt=null;const frontImg=new Image(),backImg=new Image();const stampImg=new Image();stampImg.src='assets/stamp.png';stampImg.onload=()=>{buildStamp();drawCards()};frontImg.src='assets/front_template.png';backImg.src='assets/back_template.png';
function load(){try{return JSON.parse(localStorage.getItem(DBKEY)||'[]')}catch{return []}}const IDB={db:null,open(){return new Promise((ok,no)=>{if(this.db)return ok(this.db);if(!window.indexedDB)return no(new Error('no idb'));const r=indexedDB.open('university_id_mobile',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{this.db=r.result;ok(r.result)};r.onerror=()=>no(r.error)})},
async get(k){const db=await this.open();return new Promise((ok,no)=>{const q=db.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})},
async set(k,v){const db=await this.open();return new Promise((ok,no)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}};
function persist(){IDB.set('students',students).catch(()=>{try{localStorage.setItem(DBKEY,JSON.stringify(students))}catch{toast('تعذر الحفظ: المساحة ممتلئة. نزّل نسخة احتياطية.')}});renderList();stats()}
(async()=>{try{let d=await IDB.get('students');if(!Array.isArray(d)||!d.length){const old=load();if(old.length){d=old;await IDB.set('students',d)}}if(Array.isArray(d)){students=d;renderList();stats()}}catch{}})();
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2300)}
function stats(){$('total').textContent=students.length;$('ready').textContent=students.filter(x=>x.name&&x.student_id).length}
function tab(name){document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.tab===name));document.querySelectorAll('.panel').forEach(x=>x.classList.toggle('active',x.id===name))}
document.querySelectorAll('.tab').forEach(x=>x.onclick=()=>tab(x.dataset.tab));
function renderList(){const q=$('search').value.trim().toLowerCase(),list=$('studentList');list.innerHTML='';let rows=students.filter(s=>[s.name,s.student_id,s.faculty,s.year].join(' ').toLowerCase().includes(q));$('empty').style.display=rows.length?'none':'block';rows.forEach(s=>{let el=document.createElement('div');el.className='student';let info=document.createElement('div');let b=document.createElement('b');b.textContent=s.name;let sm=document.createElement('small');sm.textContent=`${s.student_id} · ${s.faculty||'—'} · ${s.year||'—'}`;info.append(b,sm);let actions=document.createElement('div');actions.className='mini';let edit=document.createElement('button');edit.textContent='فتح';edit.onclick=()=>editStudent(s.id);let del=document.createElement('button');del.textContent='حذف';del.className='outline';del.onclick=()=>{if(confirm('حذف سجل الطالب؟')){students=students.filter(x=>x.id!==s.id);persist();toast('تم حذف الطالب')}};actions.append(edit,del);el.append(info,actions);list.append(el)});stats()}
$('search').oninput=renderList;
function formData(){return {id:$('recordId').value||crypto.randomUUID(),student_id:$('sid').value.trim(),name:$('name').value.trim(),faculty:$('faculty').value.trim(),year:$('year').value.trim(),photo:photoData,photoZoom:(+$('pZoom').value||100)/100,photoX:(+$('pX').value)/100,photoY:(+$('pY').value)/100}}
function setPhoto(data){photoData=data||'';photoImg=null;if(photoData){photoImg=new Image();photoImg.onload=drawCards;photoImg.src=photoData}}
function resetAdjust(z=100,x=50,y=30){$('pZoom').value=z;$('pX').value=x;$('pY').value=y}
function clearForm(){ $('studentForm').reset();$('recordId').value='';setPhoto('');resetAdjust();drawCards() }
$('newBtn').onclick=()=>{clearForm();tab('card')};$('clearBtn').onclick=clearForm;
async function prepPhoto(file){
  // تصحيح اتجاه الصورة (EXIF) وتصغيرها لتناسب التخزين المحلي
  let src;
  try{src=await createImageBitmap(file,{imageOrientation:'from-image'})}
  catch{src=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=URL.createObjectURL(file)})}
  const w=src.width||src.naturalWidth,h=src.height||src.naturalHeight,k=Math.min(1,800/Math.max(w,h));
  const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(src,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',.88);
}
async function usePhotoFile(f){if(!f)return;try{setPhoto(await prepPhoto(f));resetAdjust();drawCards()}catch{toast('تعذر قراءة الصورة')}}
$('photo').onchange=e=>usePhotoFile(e.target.files[0]);
$('photoCapture').onchange=e=>{usePhotoFile(e.target.files[0]);e.target.value=''};
// الكاميرا: معاينة حية بإطار 3:4 مطابق لإطار الصورة في البطاقة
let camStream=null,camFacing='user';
function stopCam(){if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}}
function closeCam(){stopCam();$('camModal').hidden=true}
async function startCam(){
  stopCam();
  try{
    camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:camFacing,width:{ideal:1920},height:{ideal:1440}},audio:false});
    const v=$('camVideo');v.srcObject=camStream;await v.play();v.style.transform=camFacing==='user'?'scaleX(-1)':'none';
  }catch(err){closeCam();toast(err&&err.name==='NotAllowedError'?'لم يُسمح باستخدام الكاميرا. فعّل الإذن من إعدادات المتصفح':'تعذر فتح الكاميرا')}
}
$('camBtn').onclick=()=>{
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('photoCapture').click();return}
  $('camModal').hidden=false;startCam();
};
$('camSwitch').onclick=()=>{camFacing=camFacing==='user'?'environment':'user';startCam()};
$('camCancel').onclick=closeCam;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('camModal').hidden)closeCam()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!$('camModal').hidden)closeCam()});
$('camShot').onclick=async()=>{
  const v=$('camVideo');if(!v.videoWidth)return;
  const vw=v.videoWidth,vh=v.videoHeight,r=3/4;let cw,ch;if(vw/vh>r){ch=vh;cw=vh*r}else{cw=vw;ch=vw/r}
  const c=document.createElement('canvas');c.width=Math.round(cw);c.height=Math.round(ch);
  c.getContext('2d').drawImage(v,(vw-cw)/2,(vh-ch)/2,cw,ch,0,0,c.width,c.height);   // الالتقاط غير معكوس حتى مع الكاميرا الأمامية
  const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.92));closeCam();await usePhotoFile(blob);
};
['pZoom','pX','pY'].forEach(id=>$(id).oninput=drawCards);
$('studentForm').onsubmit=e=>{e.preventDefault();let s=formData();if(!s.student_id||!s.name)return;let idx=students.findIndex(x=>x.id===s.id||x.student_id===s.student_id);if(idx>=0){s.id=students[idx].id;students[idx]=s}else students.push(s);$('recordId').value=s.id;persist();drawCards();toast('تم حفظ بيانات الطالب')};
function editStudent(id){let s=students.find(x=>x.id===id);if(!s)return;$('recordId').value=s.id;$('sid').value=s.student_id;$('name').value=s.name;$('faculty').value=s.faculty||'';$('year').value=s.year||'';setPhoto(s.photo||'');resetAdjust(Math.round((s.photoZoom||1)*100),Math.round((s.photoX??.5)*100),Math.round((s.photoY??.3)*100));$('photo').value='';drawCards();tab('card')}
function drawQR(ctx,value,x,y,w,h){
  // يرسم رمز QR داخل الإطار الأبيض (x,y,w,h) مع هامش أبيض هادئ، بوحدات صحيحة البكسل لحدة أعلى عند الطباعة
  ctx.save();ctx.fillStyle='#fff';ctx.fillRect(x,y,w,h);
  const text=String(value||'').trim();
  if(!text||typeof qrcode==='undefined'){ctx.restore();return false}
  const qr=qrcode(0,'M');qr.addData(text,'Byte');qr.make();
  const n=qr.getModuleCount(),box=Math.min(w,h)-26,cell=Math.floor(box/n),size=cell*n;
  const ox=Math.round(x+(w-size)/2),oy=Math.round(y+(h-size)/2);
  ctx.fillStyle='#000';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(qr.isDark(r,c))ctx.fillRect(ox+c*cell,oy+r*cell,cell,cell);
  ctx.restore();return true;
}
function drawCover(ctx,img,x,y,w,h,r=0,zoom=1,px=.5,py=.3){
  if(!img||!img.naturalWidth)return;
  const iw=img.naturalWidth,ih=img.naturalHeight;
  ctx.save();ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.clip();
  ctx.fillStyle='#fff';ctx.fillRect(x,y,w,h);
  const scale=Math.max(w/iw,h/ih)*zoom,sw=w/scale,sh=h/scale;
  const sx=(iw-sw)*px,sy=(ih-sh)*py;
  ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);ctx.restore();
}
let stampBoost=null;
function buildStamp(){if(!stampImg.naturalWidth)return;const c=document.createElement('canvas');c.width=stampImg.naturalWidth;c.height=stampImg.naturalHeight;const x=c.getContext('2d');x.drawImage(stampImg,0,0);const d=x.getImageData(0,0,c.width,c.height);for(let i=3;i<d.data.length;i+=4)d.data[i]=Math.min(255,d.data[i]*2.26);x.putImageData(d,0,0);stampBoost=c}
function drawCards(){
  if(!frontImg.complete||!backImg.complete||!frontImg.naturalWidth||!backImg.naturalWidth)return;
  const s=formData(),fc=$('frontCanvas'),bc=$('backCanvas'),f=fc.getContext('2d'),b=bc.getContext('2d');
  f.clearRect(0,0,fc.width,fc.height);b.clearRect(0,0,bc.width,bc.height);
  f.drawImage(frontImg,0,0,fc.width,fc.height);b.drawImage(backImg,0,0,bc.width,bc.height);
  const pale='#ebe2be';
  [[560,248,412,78],[560,344,412,76],[560,438,412,77],[560,532,412,77]].forEach(([x,y,w,h])=>{f.fillStyle=pale;roundRect(f,x,y,w,h,22);f.fill()});
  f.fillStyle='#002711';f.textBaseline='middle';f.textAlign='right';f.direction='rtl';f.font='bold 38px Arabic';fitText(f,s.name,950,286,390);fitText(f,s.faculty,950,384,390);
  f.direction='ltr';f.textAlign='right';f.font='bold 36px Arial';f.fillText(s.year||'',950,478);f.fillText(s.student_id||'',950,575);
  // صورة الطالب: تملأ كامل إطار الصورة (الإطار في القالب 40..280 × 166..485)
  if(photoImg&&photoImg.complete&&photoImg.naturalWidth){
    drawCover(f,photoImg,41,167,238,317,26,s.photoZoom,s.photoX,s.photoY);
    if(stampBoost){f.save();roundRect(f,41,167,238,317,26);f.clip();f.drawImage(stampBoost,106,429);f.restore()}
    f.strokeStyle='#9f7c1d';f.lineWidth=5;roundRect(f,41,167,238,317,26);f.stroke();
  }
  // الوجه الخلفي: رمز QR للرقم الجامعي داخل الإطار الأبيض (41..252 × 402..611)
  drawQR(b,s.student_id,43,404,208,206);
}
function fitText(ctx,text,x,y,max){if(!text)return;let size=38;ctx.font=`bold ${size}px Arabic`;while(ctx.measureText(text).width>max&&size>17){size--;ctx.font=`bold ${size}px Arabic`}ctx.fillText(text,x,y)}
function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
[frontImg,backImg].forEach(i=>i.onload=drawCards);['sid','name','faculty','year'].forEach(id=>$(id).oninput=drawCards);
// CR80 القياسي: 85.6 × 54 مم (مقاس بطاقة Entrust Sigma DSE). القوالب أطول قليلاً (نسبة 1.537 مقابل 1.585)
// لذلك يُقصّ هامش علوي وسفلي متساوٍ من القالب دون أي تمديد، فتبقى الأبعاد والصورة والـ QR بنسبتها الحقيقية.
const CARD_MM={w:85.6,h:54};
const CALKEY='university_id_print_calibration_v1',CAL_DEFAULT={x:3.2,y:0,s:100,r:true};
function loadCal(){try{return Object.assign({},CAL_DEFAULT,JSON.parse(localStorage.getItem(CALKEY)||'{}'))}catch{return {...CAL_DEFAULT}}}
function readCal(){const n=(id,d)=>{const v=parseFloat($(id).value);return isFinite(v)?v:d};return {x:n('calX',CAL_DEFAULT.x),y:n('calY',CAL_DEFAULT.y),s:n('calS',100),r:$('calRot').checked}}
function showCal(c){$('calX').value=c.x;$('calY').value=c.y;$('calS').value=c.s;$('calRot').checked=!!c.r}
function saveCal(){try{localStorage.setItem(CALKEY,JSON.stringify(readCal()))}catch{}}
showCal(loadCal());['calX','calY','calS'].forEach(id=>$(id).oninput=saveCal);$('calRot').onchange=saveCal;
$('calReset').onclick=()=>{showCal(CAL_DEFAULT);saveCal();toast('أُعيدت المعايرة للقيم الافتراضية')};
function exactFace(src,isBack){
  // قص/تعبئة إلى نسبة CR80 بالضبط مع إزاحة (مم) وتحجيم من المعايرة؛ الفراغ الناتج أبيض مثل خلفية القالب
  const c0=readCal(),ratio=CARD_MM.w/CARD_MM.h,w=src.width,h=Math.round(w/ratio),pxmm=w/CARD_MM.w;
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);
  x.save();x.translate(w/2+c0.x*pxmm,h/2+c0.y*pxmm);if(isBack&&c0.r)x.rotate(Math.PI);x.scale(c0.s/100,c0.s/100);x.drawImage(src,-src.width/2,-src.height/2);x.restore();
  return c.toDataURL('image/png');
}
$('printBtn').onclick=async()=>{
  let s=formData();if(!s.student_id||!s.name){toast('أدخل الرقم الجامعي والاسم أولاً');return}
  if(photoImg&&!photoImg.complete)await new Promise(r=>{photoImg.onload=r;photoImg.onerror=r});
  drawCards();
  const area=$('printArea');area.innerHTML='';
  for(const id of ['frontCanvas','backCanvas']){
    const im=new Image();im.className='print-face';im.style.width=CARD_MM.w+'mm';im.style.height=CARD_MM.h+'mm';
    im.src=exactFace($(id),id==='backCanvas');try{await im.decode()}catch{}area.append(im);
  }
  window.print();
};
window.addEventListener('afterprint',()=>{$('printArea').innerHTML=''});
$('exportBtn').onclick=()=>download('university_students_backup.json',JSON.stringify(students,null,2),'application/json');$('sampleBtn').onclick=()=>download('students_template.csv','student_id,name,faculty,year\n2026001,اسم الطالب,كلية الهندسة,2026/2027\n','text/csv;charset=utf-8');
function download(name,data,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
$('jsonFile').onchange=e=>{let file=e.target.files[0];if(!file)return;let r=new FileReader();r.onload=()=>{try{let arr=JSON.parse(r.result);if(!Array.isArray(arr))throw 0;students=arr;persist();toast('تمت استعادة النسخة الاحتياطية')}catch{toast('ملف النسخة الاحتياطية غير صالح')}};r.readAsText(file);e.target.value=''};
$('csvFile').onchange=e=>{let file=e.target.files[0];if(!file)return;let r=new FileReader();r.onload=()=>{let lines=r.result.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean),head=csvLine(lines.shift()).map(x=>x.trim().toLowerCase()),count=0;for(let line of lines){let v=csvLine(line),o={};head.forEach((h,i)=>o[h]=v[i]||'');let sid=o.student_id||o['الرقم الجامعي'],name=o.name||o['اسم الطالب'];if(!sid||!name)continue;let s={id:crypto.randomUUID(),student_id:sid,name,faculty:o.faculty||o['الكلية']||'',year:o.year||o['العام الدراسي']||'',photo:''};let ix=students.findIndex(x=>x.student_id===sid);if(ix>=0){s.id=students[ix].id;students[ix]=s}else students.push(s);count++}persist();toast(`تم استيراد ${count} سجل`) };r.readAsText(file,'utf-8');e.target.value=''};
$('xlsxFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;const st=$('importStatus');
  try{
    st.textContent='جارٍ قراءة الملف…';
    const rows=await parseStudentsXlsx(file);let photos=0,failed=0,i=0;
    for(const r of rows){
      i++;let photo='';
      if(r.image){try{photo=await prepPhoto(r.image)}catch{failed++}}
      const ix=students.findIndex(x=>x.student_id===r.student_id),old=ix>=0?students[ix]:null;
      const s={id:old?old.id:crypto.randomUUID(),student_id:r.student_id,name:r.name,faculty:r.faculty||(old&&old.faculty)||'',year:r.year||(old&&old.year)||'',
        photo:photo||(old&&old.photo)||'',photoZoom:photo?1:(old&&old.photoZoom)||1,photoX:photo?.5:(old&&old.photoX)??.5,photoY:photo?.3:(old&&old.photoY)??.3};
      if(photo)photos++;if(ix>=0)students[ix]=s;else students.push(s);
      if(i%4===0){st.textContent=`جارٍ المعالجة ${i} / ${rows.length}…`;await new Promise(r=>setTimeout(r))}
    }
    persist();
    st.textContent=`تم استيراد ${rows.length} طالب، منهم ${photos} بصورة${failed?` (تعذرت قراءة ${failed} صورة)`:''}.`+(rows.length&&!photos?' لم أجد صوراً في الملف.':'');
    toast(`تم استيراد ${rows.length} طالب`);
  }catch(err){st.textContent='تعذر الاستيراد: '+((err&&err.message)||'ملف غير صالح')}
};
function csvLine(line){let out=[],cur='',q=false;for(let i=0;i<line.length;i++){let c=line[i];if(c==='"'&&line[i+1]==='"'&&q){cur+='"';i++}else if(c==='"')q=!q;else if(c===','&&!q){out.push(cur);cur=''}else cur+=c}out.push(cur);return out}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('installBtn').hidden=false});$('installBtn').onclick=async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('installBtn').hidden=true};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));renderList();stats();drawCards();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(drawCards);
