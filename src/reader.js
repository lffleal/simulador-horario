const PDFJS_BASES = window.__PDFJS_BASE ? [window.__PDFJS_BASE] : ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/','https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/','https://unpkg.com/pdfjs-dist@4.10.38/build/'];
const TIMES = {M31:[480,660],MT65:[660,1040],M1:[480,900],M12:[420,900],M19:[480,780],M2:[480,870],M4:[480,840],M9:[480,960],MT1:[480,1230],MT115:[420,1200],MT13:[480,1140],MT20:[480,1020],
 MT25:[420,930],MT35:[540,960],MT372:[420,1080],MT43:[420,1020],MT44:[660,1140],MT45:[420,1140],MT5:[480,1200],MT51:[660,1200],MT66:[660,1020],MT9:[480,1080],
 MTN:[480,1920],N1:[1200,1950],N10:[1140,1920],N4:[1200,1920],T1:[840,1230],T17:[840,1140],T26:[780,1200],T27:[840,1080],T4:[840,1200],T52:[780,1230],
 TN1:[840,1950],TN11:[1080,1920],TN3:[840,1920],Prv:[480,840]};
const OFF = new Set(['D','DC','DS','F','Fe']);
const BLOCK = new Set(['L','LP','A','Cgs','No','G']); // G = greve
const INFO = new Set(['PP','HE','UCIC']); // anotações sem horário (ex.: PP = prolongamento não programado): não entram nas trocas
const MONTHS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const MON_AB = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const WD = ['dom','seg','ter','qua','qui','sex','sáb'];
/* ======================= Datas e feriados ======================= */
const dayMs = 86400000;
const dkey = t => new Date(t).toISOString().slice(0,10);
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),da=((h+l-7*m+114)%31)+1;return Date.UTC(y,mo-1,da)}
const holCache={};
function holidays(y){ if(holCache[y]) return holCache[y]; const e=easter(y); const s=new Set([
  [1,1],[4,25],[5,1],[6,10],[8,15],[10,5],[11,1],[11,11],[12,1],[12,8],[12,25]].map(([m,d])=>dkey(Date.UTC(y,m-1,d))));
  [e-47*dayMs,e-2*dayMs,e,e+60*dayMs].forEach(t=>s.add(dkey(t))); return holCache[y]=s; }
let HOL={}; // dias em que a escala da Hemodinâmica ou a chefe dizem se conta como feriado
const isHoliday = t => { const o=HOL[t/dayMs]; return o==null?holidays(new Date(t).getUTCFullYear()).has(dkey(t)):!!o; };
const wday = t => new Date(t).getUTCDay();
function fmtDate(t){const d=new Date(t);return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MON_AB[d.getUTCMonth()]}`}
const hm = m => {m=((m%1440)+1440)%1440;return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`};
/* ======================= Leitura do PDF ======================= */
let pdfjs=null;
async function loadPdfjs(){
  if(pdfjs) return pdfjs; let lastErr;
  for(const base of PDFJS_BASES){
    try{ const lib=await import(base+'pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.mjs'; pdfjs=lib; return lib; }
    catch(e){ lastErr=e; console.warn('pdf.js falhou em',base,e); }
  }
  throw new Error('Não consegui carregar o leitor de PDF (verifica a ligação à internet). '+(lastErr&&lastErr.message||''));
}

const BG_REF = [
  ['none',[255,255,255]],['none',[200,200,200]],['none',[238,238,238]],['none',[243,243,243]],['none',[245,245,245]],['none',[223,231,239]],['none',[244,229,154]],['none',[128,128,128]],['none',[51,51,51]],
  ['HEMO',[209,128,46]],['PREV',[255,128,0]],['CIC',[0,128,255]],['FI',[31,143,255]],['REAB',[128,128,255]],['ENSINOS',[255,255,128]],
  ['RECOBRO',[255,0,0]],['MEDCIR',[255,128,255]],['EXTRA',[0,128,0]]];
const FG_REF = [['black',[0,0,0]],['black',[51,51,51]],['green',[0,255,0]],['green',[128,255,0]],['red',[173,30,58]],['white',[255,255,255]]];
const d2 = (a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
const nearest = (c,refs)=>{let best=null,bd=1e9;for(const [n,r] of refs){const d=d2(c,r);if(d<bd){bd=d;best=n}}return [best,Math.sqrt(bd)]};

function makeSampler(img, W, H, S){
  const px = img.data;
  return function(x0,y0,x1,y1){
    const X0=Math.max(0,Math.round(x0*S)),X1=Math.min(W-1,Math.round(x1*S)),Y0=Math.max(0,Math.round(y0*S)),Y1=Math.min(H-1,Math.round(y1*S));
    const hist=new Map(); const pts=[];
    for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const i=(y*W+x)*4;const c=[px[i],px[i+1],px[i+2]];pts.push(c);const k=(c[0]>>4)<<8|(c[1]>>4)<<4|(c[2]>>4);hist.set(k,(hist.get(k)||0)+1)}
    let bk=null,bn=-1;for(const [k,n] of hist) if(n>bn){bn=n;bk=k}
    const acc=[0,0,0]; let an=0; for(const c of pts){ if(((c[0]>>4)<<8|(c[1]>>4)<<4|(c[2]>>4))===bk){acc[0]+=c[0];acc[1]+=c[1];acc[2]+=c[2];an++} }
    const bg=acc.map(v=>Math.round(v/Math.max(1,an)));
    let fg=bg,fd=-1;for(const c of pts){const d=d2(c,bg);if(d>fd){fd=d;fg=c}}
    return {bg,fg,contrast:Math.sqrt(fd)};
  };
}

// classificação tolerante a pequenas diferenças de cor entre navegadores
function classFg(c){ const [r,g,b]=c; if(r>215&&g>215&&b>215) return 'white'; if(g>140&&g>r+40&&g>b+80) return 'green'; if(r>120&&g<90&&b<110&&r>g+50) return 'red'; return 'black'; }
const PREV_CODES=new Set(['MTN','TN11','N10','TN3','Prv']);
function classBg(c,fg,code){
  const [r,g,b]=c, mx=Math.max(r,g,b), mn=Math.min(r,g,b);
  const green=classFg(fg)==='green';
  if(PREV_CODES.has(code) && code!=='MTN') return 'PREV';
  if(mx-mn<45) return (green&&PREV_CODES.has(code))?'PREV':'none';
  if(r>200&&g>200&&b<140) return 'ENSINOS';
  if(r>235&&g>95&&g<165&&b>=45&&b<115) return 'ECO';   // ecostress (salmão 255,128,64); castanho da hemodinâmica tem r≈209 e laranja da prevenção b≈0
  if(r>150&&r>=g&&g>=b&&r-b>110&&g>60&&g<190){   // laranja (prevenção) ou castanho (hemodinâmica)
    if(PREV_CODES.has(code)) return 'PREV';
    if(code==='MT9') return 'HEMO';
    return green?'PREV':'HEMO'; }
  if(r>190&&g<80&&b<80) return 'RECOBRO';
  if(r>190&&b>190&&g<190) return 'MEDCIR';
  if(g>90&&r<70&&b<70) return 'EXTRA';
  if(r>200&&g>200) return 'none';
  if(b>190&&r<80) return (code==='Fi'||/^\d+h$/.test(code))?'FI':'CIC';
  if(b>190&&r>=80&&g>=80&&r<190&&g<190) return 'REAB';
  return nearest(c,BG_REF)[0];
}

async function readPdf(buf){
  const lib = await loadPdfjs();
  const doc = await lib.getDocument({data:buf,isEvalSupported:false}).promise;
  const page = await doc.getPage(1);
  const vp1 = page.getViewport({scale:1});
  const S = 5;
  const vp = page.getViewport({scale:S});
  const canvas = document.createElement('canvas'); canvas.width=Math.ceil(vp.width); canvas.height=Math.ceil(vp.height);
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  await page.render({canvasContext:ctx,canvas,viewport:vp}).promise;
  const img = ctx.getImageData(0,0,canvas.width,canvas.height);
  const sample = makeSampler(img,canvas.width,canvas.height,S);
  const tc = await page.getTextContent();
  const toks=[];
  for(const it of tc.items){ const str=(it.str||'').trim(); if(!str) continue;
    const [vx,vy]=vp1.convertToViewportPoint(it.transform[4],it.transform[5]);
    const h = it.height || Math.hypot(it.transform[2],it.transform[3]);
    // dois turnos na mesma célula podem vir num só texto ("MT9 TN11"): separa-os
    const pt=str.split(/\s+/);
    if(pt.length>1&&pt.every(c=>TIMES[c]||OFF.has(c)||BLOCK.has(c))){ let k=0; for(const c of pt){ const at=str.indexOf(c,k); k=at+c.length; toks.push({s:c,x:vx+it.width*at/str.length,y:vy,w:it.width*c.length/str.length,h}); } continue; }
    toks.push({s:str,x:vx,y:vy,w:it.width,h}); }
  canvas.width=canvas.height=1;
  return parseTokens(toks, sample);
}

function parseTokens(toks, sample){
  const warn=[];
  const all = toks.map(t=>t.s).join(' ');
  const mm = all.match(/(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/i);
  if(!mm) throw new Error('Não encontrei o mês e o ano no PDF. Confirma que é o horário exportado do SISQUAL.');
  const month = MONTHS.indexOf(mm[1].toLowerCase().replace('marco','março')); const year=+mm[2];
  const first = toks.find(t=>/^1-[a-zç]{3}$/i.test(t.s));
  if(!first) throw new Error('Não encontrei a linha dos dias no PDF.');
  const hdr = toks.filter(t=>Math.abs(t.y-first.y)<1.2 && /^\d{1,2}(-[a-zç]{3})?$/i.test(t.s)).sort((a,b)=>a.x-b.x);
  const fi = hdr.indexOf(first);
  const cols = hdr.map((t,i)=>{ const n=parseInt(t.s,10); let ts;
    if(i<fi) ts=Date.UTC(year,month,1)-(fi-i)*dayMs; else ts=Date.UTC(year,month,n);
    return {cx:t.x+t.w/2, t:ts}; });
  // check sequence
  for(let i=1;i<cols.length;i++) if(cols[i].t-cols[i-1].t!==dayMs) warn.push('Sequência de dias irregular no cabeçalho.');
  const colW = (cols[cols.length-1].cx-cols[0].cx)/(cols.length-1);
  const left = cols[0].cx - colW*0.55, right = cols[cols.length-1].cx + colW*0.75;
  const footer = toks.find(t=>t.s==='Manhã' && t.y>first.y);
  const yMax = footer? footer.y-1 : 1e9;
  // group headers and employees
  const leftToks = toks.filter(t=>t.x<left-2 && t.y>first.y+1 && t.y<yMax);
  const lines = [];
  for(const t of leftToks.sort((a,b)=>a.y-b.y||a.x-b.x)){ let L=lines.find(l=>Math.abs(l.y-t.y)<1.0); if(!L){L={y:t.y,t:[]};lines.push(L)} L.t.push(t); }
  lines.sort((a,b)=>a.y-b.y);
  const people=[]; let grp={code:'',label:''};
  for(const L of lines){ L.t.sort((a,b)=>a.x-b.x); const f=L.t[0];
    if(/^\d{5,7}$/.test(f.s)){ const name=L.t.slice(1).filter(t=>t.x<left-2).map(t=>t.s).join(' ').replace(/\s+/g,' ').trim();
      people.push({num:f.s,name,group:grp.code,groupLabel:grp.label,y:f.y,cells:new Map()}); }
    else { grp={code:f.s,label:L.t.slice(1).map(t=>t.s).join(' ')}; }
  }
  if(!people.length) throw new Error('Não encontrei enfermeiros no PDF.');
  // colunas da direita: ciclo, real, saldo do mês, saldo anterior, saldo final, carga. Só aceita se a conta bater certo
  const toMin=s=>{const m=s.match(/^(-?)(\d+):(\d\d)$/);return m?(m[1]?-1:1)*(+m[2]*60+ +m[3]):null};
  for(const p of people){const v=toks.filter(t=>t.x>cols[cols.length-1].cx&&Math.abs(t.y-p.y)<2.5&&toMin(t.s)!=null).sort((a,b)=>a.x-b.x).map(t=>toMin(t.s));
    if(v.length>=5&&v[2]+v[3]===v[4]) {p.saldo=v[4];p.antes=v[3]} }
  // code tokens
  const body = toks.filter(t=>{const cx=t.x+t.w/2;return cx>left&&cx<right&&t.y>first.y+2&&t.y<yMax});
  let lost=0;
  for(const t of body){
    let best=null,bd=99; for(const p of people){const d=Math.abs(p.y-t.y);if(d<bd){bd=d;best=p}}
    if(!best||bd>3.6){lost++; continue}
    const cx=t.x+t.w/2; let ci=0,cd=1e9; cols.forEach((c,i)=>{const d=Math.abs(c.cx-cx);if(d<cd){cd=d;ci=i}});
    const key=cols[ci].t; if(!best.cells.has(key)) best.cells.set(key,[]);
    let bgc=[255,255,255], fgc=[0,0,0];
    let topc=null;
    if(sample){ const band=sample(t.x+t.w*0.15, t.y+t.h*0.28, t.x+t.w*0.85, t.y+t.h*0.52); // metade de baixo do fundo, por baixo das letras
      const glyph=sample(t.x+0.25, t.y-t.h*0.72, t.x+t.w-0.25, t.y-t.h*0.05);           // metade de cima, entre as letras
      bgc=band.bg; fgc=glyph.fg; topc=glyph.bg; }
    // em ecrãs onde as letras ocupam quase toda a zona de cima, a "cor de cima" é a das letras e a "cor da letra" sai igual ao fundo: corrige
    if(topc && d2(fgc,bgc)<90*90){ fgc=topc; topc=null; }
    if(topc && d2(topc,fgc)<80*80) topc=null; // a "cor de cima" era só a cor das letras
    let bgClass=classBg(bgc,fgc,t.s);
    if(topc){ const tc=classBg(topc,fgc,t.s);
      // células de duas cores: roxo em cima (reabilitação) e amarelo em baixo (ensinos)
      if((tc==='REAB'&&bgClass==='ENSINOS')||(tc==='ENSINOS'&&bgClass==='REAB')) bgClass='REABENS';
      else if(tc==='REAB'&&bgClass!=='REAB'&&!['HEMO','PREV','RECOBRO','EXTRA','MEDCIR'].includes(bgClass)) bgClass='REAB'; }
    best.cells.get(key).push({s:t.s,x:t.x,bg:bgClass,fg:classFg(fgc),rawbg:bgc,rawfg:fgc,rawtop:topc});
  }
  if(lost) warn.push(`${lost} códigos não foram associados a nenhuma pessoa.`);
  return {month,year,dates:cols.map(c=>c.t),people:people.map(p=>({num:p.num,name:p.name,group:p.group,groupLabel:p.groupLabel,cells:p.cells,saldo:p.saldo,antes:p.antes})),warn};
}

/* ======================= Modelo ======================= */
function homeArea(p){
  if(UCIC_GROUPS.has(p.group)) return 'UCIC';
  if(p.group==='ENFER_INT') return 'INT'; // turnos sem cor dos especialistas de reabilitação do internamento = internamento
  if(p.group==='CITT') return /\(UCIC\)/i.test(p.name)?'UCIC':'INT';
  if(p.group==='Enf'||p.group==='ENFESC_INT') return 'INT';
  if(/UCIC/i.test(p.groupLabel)) return 'UCIC';
  return 'INT';
}
function cellToItems(tokens, person){
  tokens = tokens.slice().sort((a,b)=>a.x-b.x);
  const out={items:[],blocked:false,fi:false,off:[],raw:tokens.map(t=>t.s).join(' '),
    vis:tokens.map(t=>({s:t.s,bg:t.rawbg,top:t.rawtop||null,fg:t.rawfg}))}; // tal como aparece no PDF
  for(let i=0;i<tokens.length;i++){
    const t=tokens[i]; let s=t.s;
    if(s==='Med'||s==='Cir'||s==='Med Cir'||s==='MedCir'){ const last=out.items[out.items.length-1]; if(last){last.area='MEDCIR'; last.medcir=true} continue; }
    let medcir=false; const mc=s.match(/^(.*?)(Med ?Cir)$/); if(mc){s=mc[1];medcir=true}
    const fim=s.match(/^(.*?)(Fi|\d+h)$/); if(fim && fim[1]!==s){ out.fi=true; s=fim[1]; if(!s) continue; }
    if(s==='Fi'||/^\d+h$/.test(s)||t.bg==='FI'&&!TIMES[s]){ out.fi=true; continue; }
    if(BLOCK.has(s)){ out.blocked=true; out.off.push(s); continue; }
    if(INFO.has(s)){ out.off.push(s); continue; }
    if(OFF.has(s)){ out.off.push(s); continue; }
    let area, prev=false, extra=false;
    if(t.bg==='EXTRA'){extra=true}
    if(t.bg==='PREV'){ area='PREV'; prev=true; }
    else if(t.bg==='HEMO') area='HEMO';
    else if(t.bg==='CIC') area='CIC';
    else if(t.bg==='REAB') area='REAB';
    else if(t.bg==='REABENS') area='REABENS';
    else if(t.bg==='ECO') area='ECO';
    else if(t.bg==='ENSINOS') area='ENSINOS';
    else if(t.bg==='RECOBRO') area='RECOBRO';
    else if(t.fg==='green') area='PACES';
    else area=person.home;
    if(medcir) area='MEDCIR';
    const tm = TIMES[s];
    out.items.push({code:s,area,prev,extra,fixed:!tm,s:tm?tm[0]:480,e:tm?tm[1]:1200,medcir,green:t.fg==='green'});
  }
  // TN1 de paces ou Med Cir = T nesse posto + N na UCIC: cada parte pode ser trocada à parte
  const split=[];
  for(const it of out.items){
    // MT verde com "Med Cir" = manhã na Médico-Cirúrgica e tarde nos Paces
    if(it.medcir && it.green && it.s<840 && it.e>=1140){
      split.push({...it,code:'M4',label:'M4',sub:it.code,s:480,e:840});
      split.push({...it,code:'T4',label:'T4',sub:it.code,area:'PACES',medcir:false,s:840,e:1200});
    } else if(it.code==='TN1' && (it.area==='PACES'||it.area==='MEDCIR')){
      split.push({...it,code:'T',label:'T',sub:'TN1',s:840,e:1200});
      split.push({...it,code:'N1',label:'N1',sub:'TN1',area:'UCIC',medcir:false,s:1200,e:1950});
    } else split.push(it);
  }
  out.items=split;
  return out;
}

