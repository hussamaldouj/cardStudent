/* قارئ ملفات Excel (.xlsx) للطلاب مع الصور: يدعم الصور العائمة (Insert > Pictures) والصور داخل الخلية (Place in Cell)
   يعتمد على JSZip فقط ويعمل دون إنترنت. يُرجع مصفوفة: {student_id,name,faculty,year,image(Blob|null)} */
async function parseStudentsXlsx(file){
  const R_NS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const zip=await JSZip.loadAsync(file);
  const text=async p=>{const f=zip.file(p);return f?await f.async('string'):null};
  const xml=s=>new DOMParser().parseFromString(s,'application/xml');
  const L=(n,name)=>n?Array.from(n.getElementsByTagNameNS('*',name)):[];
  const attrR=(el,name)=>el.getAttributeNS(R_NS,name)||el.getAttribute('r:'+name);
  const resolve=(dir,t)=>{if(t.startsWith('/'))return t.slice(1);const out=[];for(const p of (dir+t).split('/')){if(p==='..')out.pop();else if(p&&p!=='.')out.push(p)}return out.join('/')};
  async function rels(path){
    const i=path.lastIndexOf('/'),dir=path.slice(0,i+1),name=path.slice(i+1),t=await text(dir+'_rels/'+name+'.rels'),m={};
    if(t)L(xml(t),'Relationship').forEach(r=>m[r.getAttribute('Id')]=resolve(dir,r.getAttribute('Target')));return m;
  }
  const wbText=await text('xl/workbook.xml');if(!wbText)throw new Error('الملف ليس بصيغة xlsx صالحة (احفظه من Excel بصيغة .xlsx)');
  const sheet0=L(xml(wbText),'sheet')[0],wbRels=await rels('xl/workbook.xml'),sheetPath=wbRels[attrR(sheet0,'id')];
  if(!sheetPath)throw new Error('تعذر العثور على ورقة العمل الأولى');
  // النصوص المشتركة
  const sst=[],sstText=await text('xl/sharedStrings.xml');
  if(sstText)L(xml(sstText),'si').forEach(si=>sst.push(L(si,'t').map(t=>t.textContent).join('')));
  // الخلايا
  const colIdx=s=>[...s].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0);
  const sheetDoc=xml(await text(sheetPath)),grid=new Map(),vmCell=new Map();
  L(sheetDoc,'row').forEach(row=>{
    L(row,'c').forEach(c=>{
      const m=/^([A-Z]+)(\d+)$/.exec(c.getAttribute('r')||'');if(!m)return;
      const col=colIdx(m[1]),r=+m[2],t=c.getAttribute('t'),v=L(c,'v')[0];let val='';
      if(t==='s')val=v?sst[+v.textContent]||'':'';
      else if(t==='inlineStr')val=L(c,'t').map(x=>x.textContent).join('');
      else if(t==='e')val='';else val=v?v.textContent:'';
      if(!grid.has(r))grid.set(r,{});grid.get(r)[col]=String(val).trim();
      if(c.getAttribute('vm'))vmCell.set(r+':'+col,+c.getAttribute('vm'));
    });
  });
  // الصور العائمة (drawing)
  const img=new Map(),imgRow=new Map();
  const sRels=await rels(sheetPath);
  for(const dp of Object.values(sRels)){
    if(!/drawings\/[^/]+\.xml$/.test(dp))continue;
    const dt=await text(dp);if(!dt)continue;const dRels=await rels(dp),dd=xml(dt);
    [...L(dd,'twoCellAnchor'),...L(dd,'oneCellAnchor')].forEach(a=>{
      const pic=L(a,'pic')[0],blip=pic&&L(pic,'blip')[0],from=L(a,'from')[0];if(!blip||!from)return;
      const path=dRels[attrR(blip,'embed')];if(!path)return;
      const col=+L(from,'col')[0].textContent+1,row=+L(from,'row')[0].textContent+1;
      img.set(row+':'+col,path);if(!imgRow.has(row))imgRow.set(row,path);
    });
  }
  // الصور داخل الخلايا (Rich Value)
  const mdText=await text('xl/metadata.xml');
  if(mdText&&vmCell.size){
    const md=xml(mdText),vmBks=L(L(md,'valueMetadata')[0],'bk');
    const fm=L(md,'futureMetadata').find(f=>f.getAttribute('name')==='XLRICHVALUE'),fmBks=L(fm,'bk').map(b=>{const r=L(b,'rvb')[0];return r?+r.getAttribute('i'):-1});
    const rvT=await text('xl/richData/rdrichvalue.xml'),stT=await text('xl/richData/rdrichvaluestructure.xml'),relT=await text('xl/richData/richValueRel.xml');
    if(rvT&&stT&&relT){
      const rvRels=await rels('xl/richData/richValueRel.xml'),relList=L(xml(relT),'rel').map(r=>attrR(r,'id'));
      const structs=L(xml(stT),'s').map(s=>L(s,'k').map(k=>k.getAttribute('n')));
      const rvs=L(xml(rvT),'rv').map(rv=>({s:+rv.getAttribute('s'),v:Array.from(rv.children).filter(c=>c.localName==='v').map(v=>v.textContent)}));
      vmCell.forEach((vm,key)=>{
        const bk=vmBks[vm-1],rc=bk&&L(bk,'rc')[0];if(!rc)return;
        const rvi=fmBks[+rc.getAttribute('v')],rv=rvs[rvi];if(!rv)return;
        const pos=(structs[rv.s]||[]).indexOf('_rvRel:LocalImageIdentifier');if(pos<0)return;
        const path=rvRels[relList[+rv.v[pos]]];if(!path)return;
        img.set(key,path);const r=+key.split(':')[0];if(!imgRow.has(r))imgRow.set(r,path);
      });
    }
  }
  // تحديد الأعمدة من صف العناوين
  const norm=h=>String(h||'').toLowerCase().replace(/[\u064B-\u0652\s_\-ـ:*()]/g,'');
  const classify=h=>{h=norm(h);if(!h)return '';
    if(/photo|image|picture|صور/.test(h))return 'photo';
    if(/اسم|name/.test(h))return 'name';
    if(/كلي|faculty|college/.test(h))return 'faculty';
    if(/عام|سنة|year/.test(h))return 'year';
    if(/رقم|جامع|id|number/.test(h))return 'student_id';return ''};
  const rowsNums=[...grid.keys()].sort((a,b)=>a-b);let headRow=0,cols={};
  for(const r of rowsNums.slice(0,10)){const c={};Object.entries(grid.get(r)).forEach(([col,v])=>{const k=classify(v);if(k&&!c[k])c[k]=+col});if(c.student_id&&c.name){headRow=r;cols=c;break}}
  if(!headRow)throw new Error('لم أجد صف العناوين. يجب أن يحتوي على عمودين على الأقل: «الرقم الجامعي» و«اسم الطالب»');
  if(!cols.photo){const cnt={};img.forEach((p,k)=>{const c=k.split(':')[1];cnt[c]=(cnt[c]||0)+1});const best=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];if(best)cols.photo=+best[0]}
  const out=[];
  for(const r of rowsNums){if(r<=headRow)continue;const g=grid.get(r),sid=(g[cols.student_id]||'').trim(),name=(g[cols.name]||'').trim();if(!sid||!name)continue;
    const path=(cols.photo&&img.get(r+':'+cols.photo))||imgRow.get(r)||null;let image=null;
    if(path&&zip.file(path)){const ext=path.split('.').pop().toLowerCase(),mime={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',bmp:'image/bmp'}[ext]||'image/jpeg';
      const b=await zip.file(path).async(JSZip.support.blob?'blob':'uint8array');image=(b.type)?b:new Blob([b],{type:mime})}
    out.push({student_id:sid,name,faculty:(g[cols.faculty]||'').trim(),year:(g[cols.year]||'').trim(),image});
  }
  return out;
}
