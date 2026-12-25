/* ======================= Postos, rácios e regras (do documento de regras) ======================= */
const AREA={UCIC:'UCIC',INT:'Internamento',HEMO:'Hemodinâmica',PREV:'Prevenção',RECOBRO:'Recobro',MEDCIR:'Med Cir',CIC:'CIC',REAB:'Reabilitação',ENSINOS:'Ensinos',PACES:'Paces',REABENS:'Reabilitação + ensinos',ECO:'Ecostress'};
const POSTS=['UCIC','INT','HEMO','PREV','RECOBRO','MEDCIR','CIC','REAB','ENSINOS','PACES'];
// necessidades [manhã, tarde, noite] em dia útil e em fim de semana/feriado
const NEED0={UCIC:[[2,2,2],[2,2,2]],INT:[[3,2,2],[3,2,2]],HEMO:[[2,2,0],[0,0,0]],PREV:[[0,0,2],[2,2,2]],RECOBRO:[[1,1,0],[0,0,0]],MEDCIR:[[1,1,0],[0,0,0]],CIC:[[1,0,0],[0,0,0]],REAB:[[1,0,0],[1,0,0]],ENSINOS:[[0,0,0],[0,0,0]],PACES:[[0,1,0],[0,0,0]]};
const PARTN=['manhã','tarde','noite'];
const CODES={UCIC:['MT1','M2','T1','N1'],INT:['MT1','M2','T1','N1','MT25'],HEMO:['MT9'],PREV:['TN11','MTN','Prv','TN3','N4'],RECOBRO:['M4','T4','MT5'],MEDCIR:['MT5','M4','T4'],CIC:['MT5','MT13','M9','MT43','MT372'],REAB:['M1','M4'],ENSINOS:['T26','T27','T52'],REABENS:['MT35','MT20'],PACES:['T4','MT44','T17'],ECO:['M4','T4']};
const set=s=>new Set(s.split(' '));
const RULES={noM:'Não faz manhãs',noN:'Não faz noites',noMT:'Nunca faz manhã + tarde',noMTw:'Sem manhã + tarde ao fim de semana',noW:'Só trabalha em dias úteis',hab:'Só faz o padrão semanal (fora dele é último recurso)',maxH:'Nunca pode passar das horas',fs:'Fora do saldo de horas',pN:'Prefere noites'};
const ABS={L:'Férias',LP:'Licença parental',A:'Ausência médica',Cgs:'Comissão gratuita',No:'Nojo',G:'Greve'};
const EXATO=set('UCIC INT HEMO PREV RECOBRO MEDCIR'); // postos com dotação exata: nem a menos nem a mais
const UCIC_GROUPS=new Set(['ENFER_UCIC','ENFEMC_UCI','ENF_UCIC','ENFESC_UCI']);
// As regras de cada pessoa não estão na app: vêm do ficheiro de regras da equipa (S.prof)
function applyProfile(p,group){
  const f=S.prof?.pessoas?.[p.id];
  if(f){p.posts={...f.postos};p.r=Object.fromEntries((f.regras||[]).map(k=>[k,1]));p.week=f.semana||35;p.pat=f.padrao||[];p.rot=f.roulement||0;p.anchor=f.inicio?Date.parse(f.inicio)/dayMs:null;return}
  if(p.posts)return;
  p.posts={[p.home]:1};if(group==='ENFEMC_UCI')p.posts.MEDCIR=1;if(group==='ENFER_UCIC'||group==='ENFER_INT')p.posts.REAB=p.posts.ENSINOS=1;
  p.r={};p.week=35;p.pat=[];p.rot=1;p.anchor=null;
}

/* ======================= Estado ======================= */
const $=s=>document.querySelector(s), KEY='simhorario.v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const D=(y,m,d)=>Date.UTC(y,m,d)/dayMs, T=d=>d*dayMs;
let S, tab='hor', undo=[], redo=[], IDX=null;
const fresh=()=>{const n=new Date();return{v:2,y:n.getFullYear()+(n.getMonth()===11?1:0),m:(n.getMonth()+1)%12,people:[],sc:[{n:'Cenário A',cells:{}}],cur:0,need:JSON.parse(JSON.stringify(NEED0)),needDay:{},req:{},seq:'MT, N, D, F, F',hdAuto:0,prof:null,hol:{},hdx:{},hdb:{}}};
const cells=()=>S.sc[S.cur].cells;
const cell=(id,d)=>cells()[id]?.[d];
const its=(id,d)=>cells()[id]?.[d]?.i||[];
const days=()=>{const a=D(S.y,S.m,1),b=D(S.y,S.m+1,1);return Array.from({length:b-a},(_,i)=>a+i)};
const isWE=d=>{const w=wday(T(d));return w===0||w===6||isHoliday(T(d))};
const person=id=>S.people.find(p=>p.id===id);
let saveOk=true;
function save(){if(web()&&EQ?.so)return;try{localStorage.setItem(KEY,JSON.stringify(S));saveOk=true}catch(e){saveOk=false}pushSoon()}
const snap=()=>JSON.stringify([S.sc,S.cur,S.needDay,S.req,S.hol,S.hdx,S.hdb]);
function change(fn){undo.push(snap());if(undo.length>40)undo.shift();redo=[];fn();relabel();S.touched=1;save();render()}
function travel(a,b){if(!a.length)return;b.push(snap());[S.sc,S.cur,S.needDay,S.req,S.hol,S.hdx,S.hdb]=JSON.parse(a.pop());save();render()}
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,4500)}
const short=p=>{const w=p.name.replace(/\(UCIC\)|\*/g,'').trim().split(/\s+/),c=x=>x.charAt(0).toUpperCase()+x.slice(1).toLowerCase();return w.length>1?c(w[0])+' '+c(w[w.length-1]):c(w[0])};
const dl=d=>fmtDate(T(d));
const mk=(c,a,auto)=>({c,a,s:TIMES[c][0],e:TIMES[c][1],...(auto?{au:1}:{})});
function setCell(id,d,v){const o=cells()[id]??={};if(v&&(v.i?.length||v.off||v.fi))o[d]=v;else delete o[d]}
function addIt(id,d,it){const c=cell(id,d);setCell(id,d,{...(c?.fi?{fi:1}:{}),i:[...its(id,d),it].sort((a,b)=>a.s-b.s)})}
function rmIt(id,d,it){const c=cell(id,d);setCell(id,d,{...c,i:its(id,d).filter(x=>x!==it)})}

/* ---------- pedidos, roulement e siglas de folga ---------- */
const req=(id,d)=>S.req[id]?.[d];
function setReq(id,d,q){const o=S.req[id]??={};if(q&&(q.no||q.pr||q.n))o[d]=q;else delete o[d]}
const reqTxt=q=>[q.no==='MTN'?'pediu folga':q.no?'não pode '+[...q.no].map(k=>PARTN['MTN'.indexOf(k)]).join(' nem '):'',q.pr?'prefere '+({M:'manhã',T:'tarde',N:'noite',MT:'manhã + tarde'})[q.pr]:'',q.n||''].filter(Boolean).join(', ');
const seqOf=()=>{const l=S.seq.toUpperCase().split(/[\s,;–-]+/).filter(x=>/^(MT|M|T|N|D|F)$/.test(x));return l.length?l:['MT','N','D','F','F']};
let OFFS={}; // dia da primeira posição do roulement de cada pessoa, nesta proposta
const phase=(p,d)=>{const o=p.anchor??OFFS[p.id];if(!p.rot||o==null)return null;const s=seqOf(),n=s.length;return s[(((d-o)%n)+n)%n]};
const kind=i=>isN(i)?'N':covers(i,0)&&covers(i,1)?'MT':covers(i,0)?'M':'T';
const fits=(ph,i)=>ph==='N'?isN(i):(ph==='D'||ph==='F')?false:!isN(i);
// 1 ou 2: que folga do roulement é este dia (0 se não for folga)
const folga=(p,d)=>phase(p,d)!=='F'?0:phase(p,d-1)!=='F'?1:2;
const compOk=(p,d,i)=>{const f=folga(p,d);return(f===1?/^[NT]$/:f===2?/^M$/:/^$/).test(kind(i))};
// depois de preencher: D a seguir a cada noite; por semana um DC e um DS; feriado Fe; o resto F
function relabel(){const ds=days();for(const p of S.people){const o=cells()[p.id];if(!o||!ds.some(d=>o[d]?.ao))continue;let wk=null,k=0;
  for(const d of ds){const w=Math.floor((d+3)/7);if(w!==wk){wk=w;k=0}const c=o[d];if(c&&!c.ao){if(c.off==='DC'||c.off==='DS')k++;continue}
    const night=its(p.id,d-1).some(isN);const h=isHoliday(T(d));o[d]={off:night?'D':h?'Fe':k===0?(k++,'DC'):k===1?(k++,'DS'):'F',ao:1}}}}

/* ======================= Verificação das regras ======================= */
const isP=i=>i.a==='PREV', isN=i=>!isP(i)&&i.s>=840&&(i.s>=1140||i.e>1440);
const PW=[[480,840,180],[840,1200,180],[1200,1920,360]];
const covers=(i,k)=>Math.min(i.e,PW[k][1])-Math.max(i.s,PW[k][0])>=PW[k][2];
const inPost=(i,a)=>i.a===a||(i.a==='REABENS'&&(a==='REAB'||a==='ENSINOS'));
let FI={};
function blocked(id,d){const c=cell(id,d);return !!c&&(c.off in ABS||(!!c.fi&&!c.i?.length&&(FI[d]||0)<5))}
function countFi(){FI={};for(const p of S.people)for(const d in cells()[p.id]||{}){const c=cells()[p.id][d];if(c.fi&&!c.i?.length)FI[d]=(FI[d]||0)+1}}
const lab=(i,d)=>`${i.c}${isP(i)?' (prev.)':''} ${dl(d)}`;
// devolve [nível, texto]: 3 = não permitido, 2 = excecional ou com autorização da chefia, 1 = a evitar, 0 = pormenor
// regras gerais: [nome, nível de origem]. O nível muda-se em Definições (S.reg)
const GR={dn:['Turno logo a seguir a uma noite',3],tn:['Tarde no dia em que sai da noite',2],h11:['Menos de 11 horas entre turnos',2],lg:['Dois turnos de 10 horas ou mais em dias seguidos',3],TN:['Tarde seguida de noite no mesmo dia',1],MN:['Manhã e noite no mesmo dia',2],pm:['Manhã a seguir a prevenção',2],pn:['Noite no dia em que sai de prevenção',0],np:['Prevenção de manhã a seguir a noite',2],n2:['Duas noites seguidas',1],n3:['Três noites seguidas',2],ff:['Fim de semana colado às férias',1],par:['Pares a evitar no mesmo turno',1]};
const NIV=['Permitido','A evitar','Excecional','Não permitido'],LIM={dias:['Dias de trabalho seguidos aceites',5,3,8]};
const niv=k=>S.reg?.[k]??GR[k][1],lim=k=>S.reg?.[k]??LIM[k][1];
const emPar=(x,y)=>Math.min(x.e,y.e)-Math.max(x.s,y.s)>60; // a passagem de turno (30 min) não conta
// Par a evitar: como a chefe faz, dois do grupo podem coincidir se, em cada parte do dia em que estão juntos,
// houver no posto um colega de fora do grupo (um todo o dia, ou um de manhã e outro de tarde). Nunca três.
function parMal(a,g,p,d,it,o,x){const s=Math.max(it.s,x.s),e=Math.min(it.e,x.e);let r='';
  [[480,840],[840,1200],[1200,1950]].forEach(([ps,pe],k)=>{const s1=Math.max(s,ps),e1=Math.min(e,pe);if(r||e1-s1<=60)return;let v=0,t=2;
    for(const q of S.people)if(q.id!==p.id&&q.id!==o)for(const y of its(q.id,d))if(y.a===a&&!fic(y)){const h=Math.min(y.e,e1)-Math.max(y.s,s1);if(g.includes(q.id)?h>60:h>=(e1-s1)/2){g.includes(q.id)?t++:v++;break}}
    r=t>2?'três ou mais do grupo juntos':v?'':`${['de manhã','de tarde','de noite'][k]} sem colega mais experiente`});return r}
function probe(p,d,it,back){
  const out=[],id=p.id,add=(l,m)=>out.push([l,m]),ad=(k,m)=>{if(niv(k))out.push([niv(k),m])},r=p.r||{},prev=isP(it),night=isN(it),A=d*1440+it.s,B=d*1440+it.e;
  const last=Math.floor((B-1)/1440);
  for(let x=d;x<=last;x++) if(blocked(id,x)){add(x>d&&!(cell(id,x).off in ABS)?2:3,x===d?'Está ausente nesse dia':cell(id,x).off in ABS?`Acaba já dentro da ausência de ${dl(x)}`:`Acaba no dia da formação (${dl(x)})`);break}
  if(it.em)add(0,`Emprestado: ${AREA[it.a]}`);else if(!it.x){const el=it.a==='REABENS'?p.posts.REAB:it.a==='ECO'?1:p.posts[it.a];if(!el)add(back?2:3,`${back?'Fora do':'Não pertence ao'} grupo de ${AREA[it.a]}`);else if(el===4)add(2,`Só faz ${AREA[it.a]} em último recurso`)}
  const q=req(id,d);if(q?.no&&!prev){const hit=[0,1,2].filter(k=>q.no.includes('MTN'[k])&&covers(it,k));if(hit.length)add(2,`Contra o pedido: ${reqTxt(q)}`)}
  if(r.hab&&!prev&&!p.pat?.some(x=>x.d===wday(T(d))&&(x.c===it.c||x.ou?.c===it.c)))add(2,'Fora do padrão semanal desta pessoa');
  if(p.rot===2&&p.anchor!=null&&!prev&&!fits(phase(p,d),it)&&!compOk(p,d,it))add(2,`Fora do roulement combinado (seria ${phase(p,d)})`);
  const near=[];for(let x=d-2;x<=d+2;x++)for(const o of its(id,x))if(o!==it)near.push([o,x,x*1440+o.s,x*1440+o.e]);
  if(!prev){
    if((r.noM||0)&&it.s<720)add(3,RULES.noM);
    if(r.noN&&night)add(3,RULES.noN);
    const w=wday(T(d)),we=w===0||w===6;if(r.noW&&(we||isWE(d)))add(3,RULES.noW);
    if(r.noMT||(r.noMTw&&we)){const day=[it,...its(id,d).filter(o=>o!==it&&!isP(o)&&!isN(o))];if(!night&&day.some(o=>o.s<720)&&day.some(o=>o.e>=1140))add(3,r.noMT?RULES.noMT:RULES.noMTw)}
  }
  let a=null,b=null;
  for(const n of near){const ov=Math.min(B,n[3])-Math.max(A,n[2]);
    if(ov>30)add(3,`Sobrepõe-se a ${lab(n[0],n[1])}`);
    else if(ov>0&&(prev||isP(n[0])))add(2,`Sobrepõe-se ${ov} min a ${lab(n[0],n[1])}`);
    if(n[2]<A&&(!a||n[3]>a[3]))a=n; if(n[2]>A&&(!b||n[2]<b[2]))b=n}
  const pair=(x,y)=>{const[X,xd,,xe]=x,[Y,yd,ys]=y,gap=ys-xe,t=`${lab(X,xd)} → ${lab(Y,yd)}`;
    if(gap<-30)return;
    if(isP(X)){if(!isP(Y)&&gap<300&&xe%1440<=600)ad('pm',`Precisa de autorização: ${Y.a==='HEMO'?'MT9':'manhã'} a seguir a prevenção (${t})`);else if(isN(Y)&&xe%1440<=600&&Math.floor(xe/1440)===yd)ad('pn',`Noite no dia em que sai de prevenção: último recurso (${t})`)}
    else if(isN(X)){if(isP(Y)){if(gap<660&&Y.s<720)ad('np',`Precisa de autorização: prevenção de manhã a seguir a noite (${t})`)}
      else if(gap<300)ad('dn',`Turno logo a seguir a uma noite (${t})`);else if(gap<660)ad('tn',`Tarde no descanso da noite (${t})`)}
    else if(!isP(Y)&&gap<660){if(xd===yd&&!isN(Y)&&gap<=60)return;
      if(isN(Y)&&xd===yd)ad(X.s>=840?'TN':'MN',X.s>=840?`Tarde seguida de noite (${t})`:`Manhã e noite no mesmo dia (${t})`);
      else ad('h11',`Menos de 11 h de descanso (${t})`)}};
  const me=[it,d,A,B];if(a)pair(a,me);if(b&&!back)pair(me,b);
  if(!prev){
    const worked=x=>x===d||its(id,x).some(o=>!isP(o)),nn=x=>(x===d&&night)||its(id,x).some(isN);
    let lo=d,hi=d;while(d-lo<10&&worked(lo-1))lo--;while(!back&&hi-d<10&&worked(hi+1))hi++;
    if(hi-lo+1>lim('dias'))add(hi-lo>lim('dias')?2:1,`${hi-lo+1} dias de trabalho seguidos (${dl(lo)} a ${dl(hi)})`);
    if(night){lo=hi=d;while(d-lo<5&&nn(lo-1))lo--;while(!back&&hi-d<5&&nn(hi+1))hi++;const k=hi-lo+1;
      if(k>3)add(3,`${k} noites seguidas`);else if(k===3)ad('n3','Três noites seguidas');else if(k===2)ad('n2','Duas noites seguidas (aceite em trocas, não na proposta)')}
    else{const lg=(x,l)=>l.filter(o=>!isP(o)&&!isN(o)).reduce((s,o)=>s+o.e-o.s,0)>=600,mine=its(id,d).includes(it)?its(id,d):[...its(id,d),it];
      if(lg(d,mine))for(const x of back?[d-1]:[d-1,d+1])if(lg(x,its(id,x)))ad('lg',`Dois turnos longos em dias seguidos (${dl(Math.min(x,d))} e ${dl(Math.max(x,d))})`)}
    const w=wday(T(d)),leave=x=>cell(id,x)?.off in ABS;
    if((w===6&&(leave(d-1)||leave(d+2)))||(w===0&&(leave(d-2)||leave(d+1))))ad('ff','Fim de semana colado às férias');
  }
  for(const[a2,g]of S.prof?.pares||[])if(it.a===a2&&!prev&&g.includes(id))for(const o of g)if(o!==id&&(!back||o>id)&&!fic(it)){const x=its(o,d).find(x=>x.a===a2&&!fic(x)&&emPar(x,it)),q=x&&person(o),r=q&&parMal(a2,g,p,d,it,o,x);if(r)ad('par',`Par a evitar com ${short(q)}: ${r}`)}
  return out;
}
const worst=l=>l.reduce((m,x)=>Math.max(m,x[0]),-1);
function audit(){ // [{id,d,l,m}]
  countFi();const out=[];for(const p of S.people)for(const d of days()){const seen=new Set();for(const i of its(p.id,d))for(const[l,m]of probe(p,d,i,true))if(l>0&&!seen.has(m)){seen.add(m);out.push({id:p.id,d,l,m,f:!i.au})}}
  for(const p of S.people)if(p.r?.maxH){const s=stats(p);if(s.bm>0)out.push({id:p.id,d:days()[0],l:2,m:`Passa ${hh(s.bm)} das horas e não pode`})}
  for(const d of days()){const u=surOf(d),L=u.length?ajudas(d):[];for(const g of u){const x=L.find(x=>x.from===g.a&&x.k===g.k),n=g.n-(x?.n||0);if(x)out.push({id:null,d,l:2,m:`${AREA[x.from]} ajuda ${x.to==='INT'?'o Internamento':'a UCIC'}, ${PARTN[g.k]}: falta escolher quem vai`});if(n>0)out.push({id:null,d,l:2,m:`${n} a mais em ${AREA[g.a]}, ${PARTN[g.k]}`})}}
  return out.sort((a,b)=>b.l-a.l||a.d-b.d)}

/* ======================= Cobertura e horas ======================= */
const need=(d,a)=>S.needDay[d]?.[a]||S.need[a][isWE(d)?1:0];
function have(d,a,k){let n=0;for(const p of S.people)for(const i of its(p.id,d))if(inPost(i,a)&&covers(i,k)&&!fic(i)){n++;break}return n}
// M1 sem cor na UCIC ou no Internamento: conta horas (ex.: trabalhador-estudante), mas não conta para a dotação
function fic(i){return i.c==='M1'&&(i.a==='UCIC'||i.a==='INT')}
function gapsOf(d){const o=[];for(const a of POSTS){const nd=need(d,a);for(let k=0;k<3;k++){if(!nd[k])continue;const m=nd[k]-have(d,a,k);if(m>0)o.push({d,a,k,n:m})}}return o}
const refs=(d,a)=>S.people.filter(p=>its(p.id,d).some(i=>i.a===a&&fic(i)));
// máximo por turno: nos postos exatos é o previsto; nos outros (CIC, Reabilitação, Ensinos, Paces) uma pessoa pode ter o turno mais comprido, por isso só a segunda é "a mais"
// na CIC os critérios dizem "1 elemento, às vezes 2"
const topo=(d,a,k)=>EXATO.has(a)?need(d,a)[k]:Math.max(a==='CIC'&&!isWE(d)?2:1,need(d,a)[k]);
function surOf(d){const o=[];for(const a of POSTS){for(let k=0;k<3;k++){const m=have(d,a,k)-topo(d,a,k);if(m>0)o.push({d,a,k,n:m})}}return o}
const mins=i=>isP(i)?0:i.e-i.s;
function stats(p){let h=0,n=0,w=0,pv=0,ab=0,wd=0;const ws=new Set();
  for(const d of days()){const we=isWE(d);if(!we)wd++;const c=cell(p.id,d);if(!we&&c&&(c.off in ABS||(c.fi&&!c.i?.length)))ab++;
    for(const i of its(p.id,d)){h+=mins(i);if(isP(i))pv+=i.e-i.s;if(isN(i))n++;if(!isP(i)&&we)ws.add(d)}}
  const t=Math.round((wd-ab)*(p.week/5)*60);const pr=prevSal(p);return{h,n,w:ws.size,pv,t,bm:h-t,pr,b:h-t+pr}}
// saldo com que a pessoa entra no mês: o "saldo final" do último PDF mais o saldo dos meses feitos entretanto na app
let SALC=new Map();
function prevSal(p){const k=S.y*12+S.m,q=S.sal?.[p.id];if(p.sa!=null&&p.sa!==''&&p.sak===k)return p.sa*60;if(!q||q.k>=k)return q&&q.k===k?q.a:0;if(SALC.has(p.id+k))return SALC.get(p.id+k);
  let v=q.v;const y=S.y,m=S.m;for(let j=q.k+1;j<k;j++){S.y=j/12|0;S.m=j%12;if(days().some(d=>cell(p.id,d))){let h=0,ab=0,wd=0;for(const d of days()){const we=isWE(d),c=cell(p.id,d);if(!we){wd++;if(c&&(c.off in ABS||(c.fi&&!c.i?.length)))ab++}for(const i of its(p.id,d))h+=mins(i)}if(!p.r?.fs)v+=h-Math.round((wd-ab)*(p.week/5)*60)}}S.y=y;S.m=m;SALC.set(p.id+k,v);return v}
const hh=m=>{const a=Math.abs(m);return Math.floor(a/60)+'h'+(a%60?String(a%60).padStart(2,'0'):'')}, sg=m=>(m<0?'−':m>0?'+':'')+hh(m);

/* ======================= Quem pode cobrir ======================= */
// turnos habituais de cada posto nesse dia
function dayCodes(d,a){const w=wday(T(d));
  if(a==='PREV')return isWE(d)?[['MTN',a]]:[['TN11',a]];
  if(a==='PACES')return[[w===1||w===3?'MT44':'T4',a]];
  if(a==='CIC')return[['MT5',a],['M9',a]];
  if(a==='REAB')return !isWE(d)&&[1,3,4].includes(w)&&!have(d,'ENSINOS',0)&&!have(d,'ENSINOS',1)?[['MT20','REABENS'],['M1',a]]:[['M1',a]];
  if(a==='INT')return['MT1','M2','T1','N1'].map(c=>[c,a]);
  return CODES[a].map(c=>[c,a])}
const okParts=(d,a,i)=>!EXATO.has(a)||[0,1,2].every(k=>!covers(i,k)||need(d,a)[k]>have(d,a,k));
function codesFor(d,a,k){const l=dayCodes(d,a).map(([c,r])=>mk(c,r)).filter(i=>covers(i,k)),f=l.filter(i=>okParts(d,a,i));return f.length?f:l}
function candidates(d,a,k){countFi();const ok=[],no=[];
  for(const p of S.people){if(!p.posts[a])continue;if(its(p.id,d).some(i=>inPost(i,a)&&covers(i,k)))continue;
    const st=stats(p);let best=null;
    for(const it of codesFor(d,a,k)){const is=probe(p,d,it),bal=st.b+mins(it);if(p.r?.maxH&&st.bm+mins(it)>0)is.push([2,RULES.maxH]);const l=worst(is),s=l*1000+is.reduce((x,y)=>x+y[0]*60,0)+bal/12+(isWE(d)?st.w*15:0)+(isN(it)?st.n*10:0);if(!best||s<best.s)best={p,it,is,l,bal,s}}
    (best.l>=3?no:ok).push(best)}
  ok.sort((x,y)=>x.s-y.s);return{ok,no}}

/* ======================= Preenchimento automático ======================= */
const wait=()=>new Promise(r=>setTimeout(r));
const SPEC=set('MEDCIR PACES');
async function autofill(ms,onp,soft){
  SALC.clear();
  HOL=S.hol??={};
  for(const p of longAbs())if(!S.back?.[days()[0]+'|'+p.id]){const o=cell(p.id,days()[0]-1).off;for(const d of days())if(livreA(cell(p.id,d)))setCell(p.id,d,{off:o})}
  const ds=days(),d0=ds[0],ppl=S.people.filter(p=>Object.keys(p.posts).length);countFi();
  for(const p of S.people)for(const d of ds){const c=cell(p.id,d);if(c?.ao)setCell(p.id,d,null);else if(!soft&&c?.i?.some(i=>i.au))setCell(p.id,d,{...c,i:c.i.filter(i=>!i.au)})}
  const base=JSON.stringify(cells());let best=null;const t0=performance.now();let runs=0;
  const seq=seqOf(),st={};
  const com=ppl.filter(p=>S.sal?.[p.id]&&!p.r?.fs),med=com.reduce((x,p)=>x+prevSal(p),0)/(com.length||1);
  const init=()=>{for(const p of ppl){const s=stats(p);st[p.id]={x:S.sal?.[p.id]?Math.max(-900,Math.min(900,(s.pr-med)*XF)):0,h:s.h,t:s.t,n:s.n,w:s.w,pv:s.pv,sp:{},mm:0};for(const d of ds)for(const i of its(p.id,d))if(SPEC.has(i.a))st[p.id].sp[i.a]=(st[p.id].sp[i.a]||0)+1}};
  const mm=(p,d,i)=>{const f=phase(p,d);return f&&!isP(i)&&!fits(f,i)?compOk(p,d,i)?.4:1:0};
  const acc=(p,d,i,g)=>{const s=st[p.id];s.h+=g*mins(i);if(isN(i))s.n+=g;if(!isP(i)&&isWE(d))s.w+=g;if(isP(i))s.pv+=g*(i.e-i.s);if(SPEC.has(i.a))s.sp[i.a]=(s.sp[i.a]||0)+g;s.mm+=g*mm(p,d,i)};
  const put=(p,d,i)=>{addIt(p.id,d,i);acc(p,d,i,1)},cut=(p,d,i)=>{rmIt(p.id,d,i);acc(p,d,i,-1)};
  const[W1,W2,W3,W4,W5,PEVI,WH,XF]=globalThis.__W||[90,20,250,60,300,600,3,.5]; // peso do roulement base, do que é a evitar, das horas do mês e do saldo que cada um traz
  let emComp=false;const postOf=i=>i.a==='REABENS'?'REAB':i.a;
  const costOf=(p,d,i,low,pat)=>{const post=p.posts[postOf(i)];if(!post||(post===4&&!low&&!pat&&st[p.id].h>st[p.id].t*.75))return 1/0;
    if(fic(i))return 1/0; // M1 de estatuto (trabalhador-estudante): só a chefe o põe
    const c=cell(p.id,d);if(c?.off)return 1/0; // folgas e ausências marcadas à mão são respeitadas
    if(c?.i?.some(x=>!x.au&&!isP(x)))return 1/0; // turno posto à mão: a app não mexe nem acrescenta nada nesse dia
    if(p.rot===2&&!isP(i)&&!fits(phase(p,d),i)&&!(emComp&&compOk(p,d,i)))return 1/0; // fora do roulement, só a compensar
    const s=st[p.id],over=s.h+mins(i)-s.t,q=req(p.id,d);if(!isP(i)&&!pat&&(over>600||(p.r?.maxH&&over>0)))return 1/0;
    let w=(post===2?90:0)+(AVOID.has(p.id+'|'+d)?160:0);for(const[l,m]of probe(p,d,i)){if(l>2||m.startsWith('Duas noites seguidas')||(l===2&&!(post===4&&m.startsWith('Só faz'))))return 1/0;w+=l===2?200:l===1?90:0}
    const f=phase(p,d);if(f&&!isP(i))w+=fits(f,i)?-W1:compOk(p,d,i)?W2:f==='D'||f==='F'||isN(i)?W3:W4;
    if(q?.pr&&(q.pr===kind(i)))w-=300;if(p.r?.pN)w+=isN(i)?-35:20;
    if(p.posts.HEMO&&!isP(i)){if(isWE(d))w+=30;if(i.a==='UCIC')w+=isN(i)?0:15;if(kind(i)==='T'&&its(p.id,d-1).some(isP))w-=45}
    return w+100*(s.h+s.x+mins(i))/Math.max(s.t,600)+(over>0?over/8:0)+(isWE(d)&&!isP(i)?s.w*s.w*5:0)+(isN(i)?s.n*8:0)+(isP(i)?s.pv/90:0)+(SPEC.has(i.a)?(s.sp[i.a]||0)*22:0)+Math.random()*9};
  const bundle=(low,list,who=ppl)=>{let bp=null,bc=1/0;for(const p of who){if(!p.posts[postOf(list[0][1])])continue;let c=0;const done=[];
      for(const[d,i]of list){const x=costOf(p,d,i,low);if(x===1/0){c=x;break}c+=x;put(p,d,i);done.push([d,i])}
      for(const[d,i]of done)cut(p,d,i);if(c<bc){bc=c;bp=p}}
    if(bp)for(const[d,i]of list)put(bp,d,i);return !!bp};
  const A=(c,a)=>mk(c,a,1),miss=(d,a,k)=>need(d,a)[k]-have(d,a,k);
  const opts=(d,a)=>dayCodes(d,a).map(([c,r])=>A(c,r)).filter(i=>[0,1,2].some(k=>covers(i,k)&&miss(d,a,k)>0)&&okParts(d,a,i));
  const one=(d,a,low,who)=>{for(let g=0;g<14;g++){let hit=false;for(const i of opts(d,a))if(bundle(low,[[d,i]],who)){hit=true;break}if(!hit)return}};
  const mix=l=>l.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]),hd=p=>!!p.posts.HEMO;
  const wd=ds.filter(d=>!isWE(d));
  // roulement: quem vem do mês anterior continua a sua sequência; os outros repartem-se pelas posições
  const offsets=()=>{OFFS={};const km=S.y*12+S.m,ant=S.of?.[Object.keys(S.of).map(Number).filter(k=>k<km).sort((x,y)=>y-x)[0]]||{}; // posições da última proposta: o padrão continua de um mês para o outro
    const n=seq.length;for(const h of['UCIC','INT']){const cnt=Array(n).fill(0),rest=[],prs=(S.prof?.pares||[]).filter(x=>x[0]===h);
      for(const p of mix(ppl.filter(p=>p.home===h&&p.rot))){if(p.anchor!=null){cnt[(((p.anchor-d0)%n)+n)%n]++;continue}
        let bo=-1,bs=1;for(let o=0;o<n;o++){let m=ant[p.id]!=null&&(((ant[p.id]-d0-o)%n)+n)%n===0?4:0;for(let d=d0-10;d<d0;d++)for(const i of its(p.id,d))if(!isP(i))m+=fits(seq[(((d-d0-o)%n)+n)%n],i)?1:-1;if(m>bs){bs=m;bo=o}}
        if(bo>=0){OFFS[p.id]=d0+bo;cnt[bo]++}else rest.push(p)}
      for(const p of rest){let bo=0,bs=1/0;for(let o=0;o<n;o++){const pr=ppl.filter(x=>x!==p&&OFFS[x.id]===d0+o&&prs.some(g=>g[1].includes(p.id)&&g[1].includes(x.id))).length;const s=cnt[o]*10+pr*7+Math.random();if(s<bs){bs=s;bo=o}}OFFS[p.id]=d0+bo;cnt[bo]++}}};
  // turno de dia de quem está em roulement: UCIC/Internamento, Médico-Cirúrgica ou Paces
  const dayTurn=(p,d,low)=>{let b=null,bc=1/0;for(const a of mix(['MEDCIR','PACES',p.home]))if(p.posts[a])for(const i of opts(d,a)){if(isN(i))continue;const f=phase(p,d);const c=costOf(p,d,i,low)+(f==='MT'&&kind(i)!=='MT'&&i.a!=='PACES'?55:0)-(SPEC.has(a)?18:0);if(c<bc){bc=c;b=i}}if(b)put(p,d,b);return !!b};
  const rot=who=>{for(const d of ds){for(const p of mix(who).sort((x,y)=>st[x.id].h/st[x.id].t-st[y.id].h/st[y.id].t)){const f=phase(p,d);
      if(f==='N'){const i=A('N1',p.home);if(miss(d,p.home,2)>0&&costOf(p,d,i)<1/0)put(p,d,i)}else if(f&&f!=='D'&&f!=='F')dayTurn(p,d)}}};
  const fillHD=()=>{
    if(S.hdAuto){for(const d of ds)if(wday(T(d))===5&&!isWE(d)&&ds.includes(d+2))for(let g=0;g<2;g++)if(miss(d,'HEMO',0)>0&&miss(d,'PREV',2)>0&&miss(d+1,'PREV',0)>0&&miss(d+2,'PREV',0)>0)bundle(false,[[d,A('MT9','HEMO')],[d,A('TN11','PREV')],[d+1,A('MTN','PREV')],[d+2,A('MTN','PREV')]]);
      for(const d of ds)while(miss(d,'HEMO',0)>0&&miss(d,'PREV',2)>0&&bundle(false,[[d,A('MT9','HEMO')],[d,A('TN11','PREV')]]));
      for(const d of mix(ds))one(d,'PREV',false)}
    for(const d of wd)if(S.hdAuto)one(d,'HEMO',false)};
  // turnos do roulement perdidos por folga (pedida ou marcada à mão), menos os que já foram repostos
  const compFalta=p=>ds.reduce((n,d)=>{const c=cell(p.id,d),f=phase(p,d);if(p.rot===2&&folga(p,d)===1&&its(p.id,d).some(i=>compOk(p,d,i)))n--;return n+((f==='MT'||f==='N')&&!c?.i?.length&&!c?.fi&&(req(p.id,d)?.no||(c?.off&&!c.ao&&!(c.off in ABS)))?1:0)},0);
  // quem tem roulement combinado e perdeu turnos (folga pedida, por exemplo) repõe as horas nas folgas: N + descanso, ou T e no dia seguinte M
  // tira=true: o mês já está cheio, por isso o turno passa de um colega, de preferência com mais horas
  // num ajuste, quem pediu recupera o que perdeu e mais nada: pedir folga não pode dar vantagem nem prejuízo
  let H0=null;const def=p=>st[p.id].t-st[p.id].h-st[p.id].x,
    perdeuH=p=>{if(H0)return Math.min(st[p.id].t-st[p.id].h,H0[p.id]-st[p.id].h);const l=ppl.filter(o=>o!==p&&o.rot&&!o.r?.fs&&st[o.id].t>0);return def(p)-l.reduce((n,o)=>n+def(o),0)/(l.length||1)},minimo=p=>p.rot===2?390:300,cabe=(p,m,it)=>p.rot===2||m<=mins(it)+120;
  const pior=q=>ppl.reduce((m,o)=>o===q||!o.rot||o.r?.fs?m:Math.max(m,st[o.id].t-st[o.id].h),0);
  const compensa=(who,tira)=>{emComp=true;for(const p of who){if(!p.rot||phase(p,d0)==null)continue;const so=p.rot===2,s=st[p.id],falta=()=>perdeuH(p),quer=(d,i)=>{const n=req(p.id,d)?.no;return n&&[0,1,2].some(k=>n.includes('MTN'[k])&&covers(i,k))};
    for(let g=0,m=so?12:compFalta(p);g<m&&compFalta(p)>0&&falta()>minimo(p);g++){let best=null;
      for(const d of mix(ds)){if(cell(p.id,d)||(so?folga(p,d)!==1||folga(p,d+1)!==2||!ds.includes(d+1)||cell(p.id,d+1):!folga(p,d)))continue;
        // cada hipótese é [dia, turno, colega que o cede]
        const quem=(x,k)=>{const o=[];for(const a of['MEDCIR','PACES',p.home])if(p.posts[a])for(const i of(k==='N'?(a===p.home&&miss(x,a,2)>0?[A('N1',a)]:[]):opts(x,a)))if(kind(i)===k)o.push([x,i,null]);
          if(tira&&!o.length)for(const q of ppl)if(q!==p&&q.rot!==2)for(const i of its(q.id,x))if(i.au&&!fixo(q,x,i)&&kind(i)===k&&p.posts[postOf(i)]&&st[q.id].t-st[q.id].h+mins(i)<=Math.max(780,falta(),pior(q)))o.push([x,i,q]);
          return o.filter(([x,i])=>!quer(x,i))};
        const L=[];if(!req(p.id,d+1)?.no?.includes('M'))for(const n of quem(d,'N'))L.push([n]);
        if(!so)for(const k of['MT','T','M'])for(const n of quem(d,k))L.push([n]);else{const M=quem(d+1,'M');for(const t of quem(d,'T'))for(const m of M)L.push([t,m])}
        for(const l of L){const h=l.reduce((v,[,i])=>v+mins(i),0),r=Math.abs(falta()-h);if(r>=falta())continue;let c=r/6+(so&&l.length>1?1e5:0),ok=true;const feito=[];
          for(const[x,i,q]of l){if(q)cut(q,x,i);feito.push([x,i,q]);const w=costOf(p,x,i);if(w===1/0){ok=false;put(p,x,i);break}c+=w;if(q)c+=Math.max(0,st[q.id].t-st[q.id].h)/3;put(p,x,i)}
          for(const[x,i,q]of feito.reverse()){cut(p,x,i);if(q)put(q,x,i)}
          if(ok&&(!best||c<best.c))best={c,l}}}
      if(!best)break;for(const[x,i,q]of best.l){if(q)cut(q,x,i);put(p,x,i)}}}
    emComp=false};
  // último recurso, sem noite possível: T na 1.ª folga e M na 2.ª; cada parte vem de quem tem só esse turno, ou de quem faz MT e fica com a outra metade
  const tardeManha=p=>{let best=null;emComp=true;const parte=(x,k)=>{if(!ds.includes(x)||its(p.id,x).length||req(p.id,x)?.no?.includes(k))return null;let b=null;
      for(const q of ppl){if(q===p||q.rot===2)continue;for(const i of its(q.id,x)){if(!i.au||isP(i)||fixo(q,x,i)||!p.posts[postOf(i)])continue;const kd=kind(i),meio=i.c==='MT1'&&i.a===p.home;if(kd!==k&&!meio)continue;
        const m=kd===k?i:A(k==='T'?'T1':'M2',i.a),r=kd===k?null:A(k==='T'?'M2':'T1',i.a);cut(q,x,i);if(r)put(q,x,r);const c=costOf(p,x,m)+(st[q.id].t-st[q.id].h)/6+(r?1e4:0);if(r)cut(q,x,r);put(q,x,i);if(c<1/0&&(!b||c<b.c))b={c,x,q,i,m,r}}}return b};
    for(const d of ds)if(folga(p,d)===1){const t=parte(d,'T');if(!t)continue;const m=parte(d+1,'M');if(m&&(!best||t.c+m.c<best[0].c+best[1].c))best=[t,m]}
    if(best)for(const{x,q,i,m,r}of best){cut(q,x,i);if(r)put(q,x,r);put(p,x,m)}emComp=false;return !!best};
  // troca direta: o colega fica com o turno que a pessoa larga (dia L) e dá-lhe em troca a noite da 1.ª folga (quem não tem roulement obrigatório pode receber outro turno)
  const permuta=(p,L,it)=>{const so=p.rot===2;if(!p.rot||phase(p,d0)==null||!compFalta(p)||(!so&&perdeuH(p)<=300))return false;const vaga=d=>so?folga(p,d)===1&&!its(p.id,d).length&&!its(p.id,d+1).length:folga(p,d)>0&&!its(p.id,d).length,amanha=d=>!req(p.id,d+1)?.no?.includes('M');emComp=true;let best=null;const nao=(x,i)=>{const n=req(p.id,x)?.no;return n&&[0,1,2].some(k=>n.includes('MTN'[k])&&covers(i,k))};
    for(const q of mix(ppl)){if(q===p||q.rot===2||!q.posts[postOf(it)]||req(q.id,L)?.no||its(q.id,L).some(i=>!isP(i)))continue;
      for(const d of ds){if(!vaga(d))continue;const de=(x,k)=>ds.includes(x)?its(q.id,x).filter(i=>i.au&&!fixo(q,x,i)&&kind(i)===k&&p.posts[postOf(i)]&&!nao(x,i)).map(i=>[x,i]):[];
        const ops=[];if(amanha(d))for(const n of de(d,'N'))ops.push([n]);if(!so)for(const k of['MT','T','M'])for(const n of de(d,k))ops.push([n]);
        for(let z=ops.length;z--;)if(!cabe(p,ops[z].reduce((v,[,i])=>v+mins(i),0),it))ops.splice(z,1);
        for(const l of ops){const j0=pc(p)+pc(q);for(const[x,i]of l)cut(q,x,i);let c=costOf(q,L,it);if(c<1/0){put(q,L,it);const f=[];for(const[x,i]of l){const w=costOf(p,x,i);c+=w;if(w===1/0)break;put(p,x,i);f.push([x,i])}c+=pc(p)+pc(q)-j0;for(const[x,i]of f)cut(p,x,i);cut(q,L,it)}
          for(const[x,i]of l)put(q,x,i);if(c<1/0&&(!best||c<best.c))best={c,l,q}}}}
    // a três: r fica com o turno largado, q com um turno de dia de r, e a pessoa com a noite de q
    if(!best){let b3=null;const livre=(o,x)=>!req(o.id,x)?.no&&!its(o.id,x).some(i=>!isP(i)),R3=ppl.filter(r=>r!==p&&r.rot!==2&&r.posts[postOf(it)]&&livre(r,L));
      for(const d of ds)if(vaga(d))for(const q of ppl){if(q===p||q.rot===2)continue;
        for(const n of its(q.id,d).filter(i=>i.au&&(isN(i)?amanha(d):!so)&&cabe(p,mins(i),it)&&!isP(i)&&!fixo(q,d,i)&&p.posts[postOf(i)]&&!nao(d,i))){const j0q=pc(q),jr=new Map(R3.map(r=>[r.id,pc(r)]));cut(q,d,n);const cp=costOf(p,d,n);
          if(cp<1/0)for(const r of R3)if(r!==q)for(const y of ds)if(y!==L&&livre(q,y))for(const j of its(r.id,y).filter(j=>j.au&&!isP(j)&&!isN(j)&&!fixo(r,y,j)&&q.posts[postOf(j)])){
            cut(r,y,j);let c=cp+costOf(r,L,it)+costOf(q,y,j);if(c<1/0){put(r,L,it);put(q,y,j);c+=pc(q)+pc(r)-j0q-jr.get(r.id);cut(q,y,j);cut(r,L,it)}put(r,y,j);if(c<1/0&&(!b3||c<b3.c))b3={c,d,n,q,r,y,j}}
          put(q,d,n)}}
      if(b3){const{d,n,q,r,y,j}=b3;cut(q,d,n);cut(r,y,j);put(r,L,it);put(q,y,j);put(p,d,n);emComp=false;return true}}
    emComp=false;if(!best)return false;for(const[x,i]of best.l){cut(best.q,x,i);put(p,x,i)}put(best.q,L,it);return true};
  const pats=()=>{for(const d of wd)for(const p of ppl)for(const x of p.pat||[]){if(x.d!==wday(T(d))||(x.alt!=null&&Math.floor((d+3)/7)%2!==x.alt))continue;
      if(its(p.id,d).length)continue;const l=[x];if(x.ou)l[Math.random()<x.ou.q?'unshift':'push'](x.ou); // "ou": alternativa que a chefe também usa, com a sua frequência
      for(const y of l){const i=A(y.c,y.a);if((y.a==='CIC'&&miss(d,'CIC',0)<1)||!okParts(d,y.a,i))continue;if(costOf(p,d,i,true,true)<1/0){put(p,d,i);break}}}};
  const wishes=()=>{for(const p of ppl)for(const d of ds){const q=req(p.id,d);if(!q?.pr||its(p.id,d).length)continue;let b=null,bc=1/0;
      for(const a in p.posts)if(!isP({a})&&a!=='HEMO')for(const i of opts(d,a))if(kind(i)===q.pr){const c=costOf(p,d,i);if(c<bc){bc=c;b=i}}if(b)put(p,d,b)}};
  const fill=low=>{
    for(const a of['CIC','REAB'])for(const d of mix(wd.concat(a==='REAB'?ds.filter(isWE):[])))one(d,a,low);
    for(const d of mix(wd))one(d,'RECOBRO',low);
    if(!low)rot(ppl.filter(p=>p.rot===1));
    for(const a of['MEDCIR','PACES'])for(const d of mix(wd))one(d,a,low);
    const o=mix(ds).sort((x,y)=>isWE(y)-isWE(x));
    for(const d of o)for(const a of mix(['UCIC','INT']))while(miss(d,a,2)>0&&bundle(low,[[d,A('N1',a)]]));
    for(const d of o)for(const a of mix(['UCIC','INT']))one(d,a,low)};
  const pc=p=>{const s=st[p.id];if(p.r?.fs)return 0;return WH*((s.h+s.x-s.t)/60)**2+(14*s.w**2+(p.posts.HEMO?2:1)*10*s.n**2)+(s.sp.MEDCIR||0)**2*2+(s.sp.PACES||0)**2*2+s.mm*W5};
  // custo do que é "a evitar" neste turno (pares, tarde + noite, fim de semana colado às férias...) e do posto de apoio
  const pairs=(p,d,i)=>probe(p,d,i).reduce((n,[l])=>n+(l===1?PEVI:0),0)+(p.posts[postOf(i)]===2?40:0);
  const evit=()=>{let n=0;for(const p of ppl)for(const d of ds)for(const i of its(p.id,d))if(i.au)for(const[l]of probe(p,d,i,true))if(l===1)n++;return n};
  // ajuste: mexe só no que um pedido ou uma ausência obriga, e tapa os buracos com o menor número de trocas
  const adjust=()=>{
    OFFS=S.of?.[S.y*12+S.m]||OFFS;if(!Object.keys(OFFS).length)offsets();init();H0=Object.fromEntries(ppl.map(p=>[p.id,st[p.id].h]));
    const tl=()=>performance.now()-t0>ms,hole=l=>[...new Set(l)].reduce((x,d)=>x+(ds.includes(d)?gapsOf(d).reduce((y,g)=>y+(g.a==='HEMO'||g.a==='PREV'?0:g.n),0):0),0);
    const keep=()=>[JSON.stringify(cells()),JSON.stringify(st)],back=s=>{S.sc[S.cur].cells=JSON.parse(s[0]);Object.assign(st,JSON.parse(s[1]))};
    const fix=(d,a,deep)=>{one(d,a,false);one(d,a,true);if(!deep||tl()||!opts(d,a).length)return;
      for(const p of mix(ppl.filter(p=>p.posts[a]&&p.posts[a]!==4))){for(const x of[d,d-1,d+1])for(const j of its(p.id,x).filter(j=>ds.includes(x)&&j.au&&!fixo(p,x,j))){if(tl())return;
        const s=keep(),n=hole([d,x]);cut(p,x,j);let ok=false;for(const i of opts(d,a))if(costOf(p,d,i,true)<1/0){put(p,d,i);ok=true;break}
        if(ok){fix(x,postOf(j),deep-1);if(hole([d,x])<n)return}back(s)}}};
    const repair=()=>{for(const deep of[0,1,2])for(const d of ds)for(const g of gapsOf(d))if(g.a!=='HEMO'&&g.a!=='PREV'&&!tl())fix(d,g.a,deep)};
    const no=[];
    for(const p of ppl)for(const d of ds){const q=req(p.id,d);if(!q?.no)continue;for(const i of its(p.id,d))if(!isP(i)&&[0,1,2].some(k=>q.no.includes('MTN'[k])&&covers(i,k))){if(i.au){cut(p,d,i);permuta(p,d,i)}else if(soft.has(p.id+'|'+d))no.push([p.id,d,'o turno foi posto à mão ou veio do PDF'])}}
    repair();
    for(const p of ppl)for(const d of ds){const q=req(p.id,d),l=its(p.id,d);if(!q?.pr||!soft.has(p.id+'|'+d)||l.some(i=>kind(i)===q.pr))continue;if(l.some(i=>!i.au)||cell(p.id,d)?.off){no.push([p.id,d,'já tem um turno ou folga marcados à mão']);continue}
      const s=keep(),n=hole(ds);let done=false;
      for(const near of[[],[d+1],[d-1],[d-1,d+1]]){if(done||tl())break;const own=near.flatMap(x=>ds.includes(x)?its(p.id,x).filter(j=>j.au&&!fixo(p,x,j)).map(j=>[x,j]):[]);if(near.length&&!own.length)continue;
        for(const i of its(p.id,d).slice())cut(p,d,i);for(const[x,j]of own)cut(p,x,j);let ok=false;
        for(const a in p.posts)if(!ok&&!isP({a})&&a!=='HEMO')for(const i of opts(d,a))if(kind(i)===q.pr&&costOf(p,d,i)<1/0){put(p,d,i);ok=true;break}
        if(!ok)for(const o of mix(ppl)){if(o===p)continue;for(const i of its(o.id,d).filter(i=>i.au&&kind(i)===q.pr&&!fixo(o,d,i))){cut(o,d,i);if(costOf(p,d,i)<1/0){put(p,d,i);ok=true;break}put(o,d,i)}if(ok)break}
        if(ok)repair();if(ok&&hole(ds)<=n)done=true;else back(s)}
      if(!done)no.push([p.id,d,'não encontrei troca sem quebrar regras'])}
    const quem=ppl.filter(p=>ds.some(d=>soft.has(p.id+'|'+d)));compensa(quem,true);
    for(const p of quem)if(p.rot===2&&phase(p,d0)!=null&&compFalta(p)>0&&perdeuH(p)>390)tardeManha(p);
    for(const p of S.people)for(const d of ds)if(!cell(p.id,d))setCell(p.id,d,{off:'F',ao:1});relabel();return no};
  const nGaps=()=>ds.reduce((x,d)=>x+gapsOf(d).reduce((y,g)=>y+(g.a==='HEMO'||g.a==='PREV'?0:g.n),0),0);
  const score=()=>nGaps()*5000+evit()*PEVI+ppl.reduce((v,p)=>v+pc(p),0);
  const fixo=(p,d,i)=>isP(i)||i.a==='HEMO'||(soft&&p.rot===2)||(p.pat||[]).some(x=>x.d===wday(T(d))&&(x.c===i.c||x.ou?.c===i.c))||req(p.id,d)?.pr===kind(i);
  if(soft)return adjust();
  while(!runs||performance.now()-t0<ms*.5){S.sc[S.cur].cells=JSON.parse(base);offsets();init();
    fillHD();pats();rot(ppl.filter(p=>p.rot===2));wishes();fill(false);fill(true);
    const s=score();if(!best||s<best.s)best={s,c:JSON.stringify(cells()),o:{...OFFS}};runs++;onp(Math.min(.5,(performance.now()-t0)/ms));await wait()}
  // melhorar: passar turnos de quem tem horas a mais para quem tem a menos, sem estragar roulement, padrões e pedidos
  S.sc[S.cur].cells=JSON.parse(best.c);OFFS=best.o;init();
  while(performance.now()-t0<ms){
    for(let q=0;q<250;q++){const p=ppl[Math.random()*ppl.length|0],d=ds[Math.random()*ds.length|0],i=its(p.id,d).find(x=>x.au&&!fixo(p,d,x));if(!i)continue;
      const o=ppl[Math.random()*ppl.length|0];if(o===p)continue;const b=pc(p)+pc(o)+pairs(p,d,i);cut(p,d,i);
      if(costOf(o,d,i)<1/0){put(o,d,i);if(pc(p)+pc(o)+pairs(o,d,i)<b)continue;cut(o,d,i)}put(p,d,i)}
    for(const d of ds)for(const g of gapsOf(d))if(g.a!=='HEMO'&&g.a!=='PREV')one(d,g.a,true);
    const mau=[];for(const p of ppl)for(const d of ds)for(const i of its(p.id,d))if(i.au&&!fixo(p,d,i)&&probe(p,d,i).some(([l])=>l===1))mau.push([p,d,i]);
    for(const[p,d,i]of mix(mau).slice(0,12)){if(!its(p.id,d).includes(i)||!probe(p,d,i).some(([l])=>l===1))continue;let ok=false;
      for(const o of mix(ppl)){if(ok||performance.now()-t0>ms)break;if(o===p||!o.posts[postOf(i)])continue;const b0=pc(p)+pc(o)+pairs(p,d,i);cut(p,d,i);
        for(const d2 of mix(ds)){for(const j of its(o.id,d2).filter(j=>j.au&&!fixo(o,d2,j)&&p.posts[postOf(j)])){const b=b0+pairs(o,d2,j);cut(o,d2,j);
            if(costOf(o,d,i)<1/0){put(o,d,i);if(costOf(p,d2,j)<1/0){put(p,d2,j);if(pc(p)+pc(o)+pairs(o,d,i)+pairs(p,d2,j)<b){ok=true;break}cut(p,d2,j)}cut(o,d,i)}put(o,d2,j)}if(ok)break}
        if(!ok)put(p,d,i)}
      await 0}
    onp((performance.now()-t0)/ms);await wait()}
  if(score()>best.s){S.sc[S.cur].cells=JSON.parse(best.c);init()}
  compensa(ppl.filter(p=>p.rot===2),true); // só se, por folgas pedidas, ficou com menos horas do que a média da equipa
  for(const p of S.people)for(const d of ds)if(!cell(p.id,d))setCell(p.id,d,{off:'F',ao:1});relabel();(S.of??={})[S.y*12+S.m]={...OFFS};
}

/* ======================= Ecrãs ======================= */
const chip=i=>`<span class="c k-${i.x?'EXTRA':i.a}${i.au?' au':''}" title="${esc(AREA[i.a])}">${esc(i.c)}</span>`;
const offChip=c=>c.off?`<span class="c ${c.off in ABS?'k-ABS':'k-OFF'}">${esc(c.off)}</span>`:'';
const cellHtml=c=>c?offChip(c)+(c.i||[]).map(chip).join('')+(c.fi?'<span class="c k-CIC">Fi</span>':''):'';
const groups=()=>{const g=new Map();for(const p of S.people){const k=p.label||'Equipa';g.has(k)||g.set(k,[]);g.get(k).push(p)}return g};
function render(){
  if(web()&&EQ)return rEq();
  if(web())mesGuarda();
  SALC.clear();
  HOL=S.hol??={};S.hdx??={};S.hdb??={};
  const pos=$('.gw'),sx=pos?.scrollLeft,sy=pos?.scrollTop;
  $('#mlabel').textContent=MONTHS[S.m][0].toUpperCase()+MONTHS[S.m].slice(1)+' '+S.y;
  document.querySelectorAll('header [data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===tab));
  const au=audit(),gp=days().map(gapsOf);IDX={au,gp};
  document.body.classList.toggle('sim',!!simples());if(simples())tab='hor';
  $('#main').innerHTML=simples()?vSim():({hor:vHor,ped:vPed,hem:vHem,avi:vAvi,equ:vEqu,def:vDef})[tab]();
  const n=$('.gw');if(n&&pos){n.scrollLeft=sx;n.scrollTop=sy}
  if(web())sino();
}
const loadBtn=()=>`<label class="file ${S.demo||!S.people.length||!S.prof?'pri':''}"><input type="file" id="pdf" accept=".pdf,.json,application/pdf,application/json" multiple>${tem()?'Carregar PDF do SISQUAL':'Carregar PDF do SISQUAL e regras'}</label>`;
const onAsk=()=>!on&&DB&&remote&&!S.demo&&S.people.length?`<div class="demo row sp"><p><b>O trabalho está só neste aparelho.</b> Guarde-o online para a chefe o abrir já preenchido e continuar.</p><button class="pri" data-t="def">Ver como</button></div>`:'';
// dia em que o turno que sobra calha a quem já lá está: fica com cor própria até haver troca
const dupl=(id,d)=>S.hdx?.[d]===id&&onHD(id,d)&&xOpen(d);
const duplAsk=()=>{if(!dono())return'';const l=xRuns().map((x,n)=>({x,n})).filter(({x})=>!x.c&&x.ds.some(d=>days().includes(d)&&dupl(x.id,d)));return l.map(({x,n})=>`<div class="demo dxa row sp"><p><b>${esc(short(person(x.id)))} em duplicado: ${rng(x.ds)}.</b> Falta um colega na sala e na prevenção.</p><button class="pri" data-x="${n}">Trocar com quem?</button></div>`).join('')};
const carnAsk=()=>{const d=carn(S.y);return days().includes(d)&&!S.carn?.[d]?`<div class="demo row sp"><p><b>O Carnaval (${dl(d)}) conta como feriado este ano?</b> Por agora está como feriado.</p><div class="row"><button class="pri" data-carn="${d}|1">Sim, feriado</button><button data-carn="${d}|0">Não, dia útil</button></div></div>`:''};
// ajuda entre UCIC e Internamento: gente a mais num e a menos no outro, no mesmo turno. Está coberto, só falta dizer quem vai
function ajudas(d){const g=gapsOf(d),u=surOf(d);return loans(d).map(x=>({...x,n:Math.min(g.find(y=>y.a===x.to&&y.k===x.k)?.n||0,u.find(y=>y.a===x.from&&y.k===x.k)?.n||0,x.l.length)})).filter(x=>x.n>0)}
const soma=l=>l.reduce((s,x)=>s+x.n,0),faltam=()=>IDX.gp.reduce((s,g,i)=>s+soma(g)-(g.length?soma(ajudas(days()[i])):0),0);
const vaz=()=>`<section><h2>Ainda não há equipa</h2><p>Carregue a equipa uma vez, em Definições. Depois fica guardada e a app abre sempre com ela.</p><div class="row"><button class="pri" data-t="def">Abrir Definições</button></div></section>`;
function vPed(){if(!S.people.length)return vaz();const ds=days(),lp=longAbs(),rq=[];for(const id in S.req)for(const d in S.req[id])if(+d>=ds[0]&&+d<=ds.at(-1)&&person(id))rq.push([+d,id,S.req[id][d]]);rq.sort((x,y)=>x[0]-y[0]);
  return `${carnAsk()}<section><h2>Pedidos, férias e ausências</h2><p class="mut">Se o mês já estiver preenchido, a app propõe só as trocas necessárias.</p>${lp.length?`<p>Ausentes no fim do mês anterior. A proposta mantém a ausência todo o mês, a não ser que toque em "Já voltou".</p><ul class="li">${lp.map(p=>`<li><span><b>${esc(short(p))}</b><br><span class="mut">${ABS[cell(p.id,ds[0]-1).off]}</span></span>${S.back?.[ds[0]+'|'+p.id]?`<button data-bk="${esc(p.id)}|0">Afinal continua ausente</button>`:`<button data-bk="${esc(p.id)}|1">Já voltou</button>`}</li>`).join('')}</ul>`:''}
  <div class="row"><select id="rp" aria-label="Pessoa">${S.people.map(p=>`<option value="${esc(p.id)}">${esc(short(p))}</option>`).join('')}</select><button id="rqgo">Marcar pedido, férias ou turno</button></div>
  <ul class="li">${rq.map(([d,id,q])=>`<li><button class="w" data-c="${esc(id)}|${d}"><b>${esc(short(person(id)))}</b>, ${dl(d)}<br><span class="mut">${esc(reqTxt(q))}</span></button><button data-rqd="${esc(id)}|${d}">Retirar</button></li>`).join('')||'<li class="mut">Sem pedidos neste mês.</li>'}</ul></section>`}
// equipas da roda, pela ordem em que lhes toca; dentro de cada uma, pela ordem do lugar que sobra
function gruposHD(tm,R=S.prof?.roda){if(!R)return tm.length?[['',tm]]:[];const v=id=>{const i=R.vez.indexOf(id);return i<0?99:i},o=R.equipas.map((e,n)=>[`Grupo ${n+1}${e.length<2?' (o 2.º lugar roda por todos)':''}`,tm.filter(p=>e.includes(p.id)).sort((a,b)=>v(a.id)-v(b.id))]),r=tm.filter(p=>!R.equipas.flat().includes(p.id));if(r.length)o.push(['Outros',r]);return o.filter(x=>x[1].length)}
function vHem(){if(!S.people.length)return vaz();const ds=days(),tm=S.people.filter(p=>p.posts.HEMO),{gp}=IDX,hd=ds.filter((d,i)=>gp[i].some(g=>g.a==='HEMO'||g.a==='PREV')).length;
  return `<section><h2>Hemodinâmica e prevenções</h2><p>${hd?`<b class="bad">${hd} ${hd===1?'dia incompleto':'dias incompletos'}.</b> `:'<b>Escala completa.</b> '}Escolha o que quer pôr e toque nos dias.</p>${!dono()?'':(()=>{const l=xRuns().map((x,n)=>({x,n})),li=({x,n})=>`<li><span><b>${rng(x.ds)}</b><br><span class="mut">${esc(short(person(x.id)))} ${x.c?'fica com dias seguidos':'está em duplicado (x)'}</span></span><button data-x="${n}">Trocar com quem?</button></li>`,m=({x})=>x.ds.some(d=>d>=ds[0]&&d<=ds.at(-1)),a=l.filter(m),b=l.filter(o=>!m(o));return(a.length?`<h3>A trocar neste mês (${a.length})</h3><ul class="li">${a.map(li).join('')}</ul>`:'')+(b.length?`<details><summary>A trocar noutros meses (${b.length})</summary><ul class="li">${b.map(li).join('')}</ul></details>`:'')})()}
  ${web()?eqHem():''}${dono()&&S.prof?.roda?`<div class="row"><button id="rod">Criar escala de ${rodaProx()}</button></div>`:''}
  <div class="row seg">${Object.entries(HM).map(([k,t])=>`<button data-hm="${k}" aria-pressed="${k===hm_}">${t}</button>`).join('')}</div>
  <div class="gw" style="max-height:none"><table class="g"><thead><tr><th class="n">Dia</th>${ds.map(d=>`<th class="${isWE(d)?'we':''}"><b>${d-ds[0]+1}</b><br>${isHoliday(T(d))?'fer.':WD[wday(T(d))]}</th>`).join('')}</tr></thead><tbody>
  ${gruposHD(tm).map(([t,l])=>(t?`<tr class="grp"><td colspan="${ds.length+1}"><span>${t}</span></td></tr>`:'')+l.map(p=>`<tr><th class="n"><button data-p="${esc(p.id)}">${esc(short(p))}</button></th>${ds.map(d=>`<td class="${isWE(d)?'we':''}${dupl(p.id,d)?' dx':''}"><button data-hc="${esc(p.id)}|${d}" aria-label="${esc(short(p))}, ${dl(d)}">${cellHtml(cell(p.id,d))}</button></td>`).join('')}</tr>`).join('')).join('')||'<tr><td>Ninguém tem o posto Hemodinâmica. Defina-o em Equipa.</td></tr>'}
  <tr><th class="n">&nbsp;Na sala / prev.</th>${ds.map((d,i)=>{const b=gp[i].some(g=>g.a==='HEMO'||g.a==='PREV');return`<td class="${b?'gap':''}">${isWE(d)?'':have(d,'HEMO',0)+'/'}${have(d,'PREV',2)}</td>`}).join('')}</tr></tbody></table></div>
  </section>`}
function vDef(){return `<section><h2>Importar</h2><p>${tem()?`A equipa já está guardada (${S.people.length} pessoas). Só precisa de importar quando houver um horário do SISQUAL ou uma escala anual novos.`:'Carregue o ficheiro de regras da equipa e o PDF do SISQUAL. Pode escolher os dois ao mesmo tempo.'}</p><div class="row">${loadBtn()}<label class="file"><input type="file" id="xhd" accept=".xlsx">Carregar escala anual da Hemodinâmica (Excel)</label></div></section>
  ${dono()?vReg():''}
  <section><h2>Cenários</h2><p>Um cenário é uma versão do horário para experimentar sem estragar a outra.</p><div class="row"><button id="dup">Duplicar cenário</button>${S.sc.length>1?`<button id="dels">Apagar ${esc(S.sc[S.cur].n)}</button>`:''}</div></section>
  ${vGua()}`}
let regO=false;
// a chefia usa a versão simples: só o horário. O dono pode vê-la em Definições
const simples=()=>web()&&(simp||verCh);
const dono=()=>!web()||(!!donos&&!verCh); // regras, dotações e cópias só aparecem a quem gere a app
function vReg(){return`<section><h2>Regras</h2><p>Só quem gere a app vê esta parte. Carregue aqui o ficheiro com as alterações combinadas. Antes de gravar, a app mostra o que vai mudar.</p><div class="row"><label class="file"><input type="file" id="rgf" accept=".json,application/json">Importar regras</label><button id="rgx">Exportar regras atuais</button></div>
  <details ${regO?'open':''} id="regd"><summary>Ver as regras gerais</summary><ul class="li">${Object.keys(GR).map(k=>`<li><span>${GR[k][0]}</span><span class="mut">${NIV[niv(k)]}</span></li>`).join('')}${Object.keys(LIM).map(k=>`<li><span>${LIM[k][0]}</span><span class="mut">${lim(k)}</span></li>`).join('')}</ul></details>
  <details ${racO?'open':''} id="rac"><summary>Enfermeiros necessários por turno</summary>${vRac()}</details>
  <label for="seq">Roulement da UCIC e do Internamento</label><div class="row"><input type="text" id="seq" value="${esc(S.seq)}"></div><p class="sm mut">Use MT, M, T, N, D e F. Quem tem um combinado próprio muda-se em Equipa.</p>
  <label class="ck"><input type="checkbox" id="hda" ${S.hdAuto?'checked':''}>Se faltar, a app propõe a escala da Hemodinâmica</label></section>`}
// ficheiro "ajuste-regras": só traz o que muda. Mostra antes e depois e só grava com confirmação
const PT=(o)=>Object.entries(o||{}).map(([a,v])=>AREA[a]+(v===2?' (apoio)':v===4?' (último recurso)':'')).join(', ')||'nenhum',RT=l=>l.map(r=>RULES[r]).join(', ')||'nenhuma',
  PAT=l=>(l||[]).map(x=>`${WD[x.d]} ${x.c} ${AREA[x.a]}${x.ou?` ou ${x.ou.c} ${AREA[x.ou.a]}`:''}`).join(', ')||'nenhum',ROT=['não segue','segue, se der','combinado'];
const rl=p=>Object.keys(RULES).filter(r=>p.r?.[r]);
function adjRules(o){const L=[],F=[],add=(t,a,b,f)=>{if(!same(a,b)){L.push([t,a,b]);F.push(f)}};
  for(const k in o.gerais||{})if(GR[k]){const v=+o.gerais[k];if([0,1,2,3].includes(v))add(GR[k][0],NIV[niv(k)],NIV[v],()=>(S.reg??={})[k]=v)}else if(LIM[k]){const v=Math.min(LIM[k][3],Math.max(LIM[k][2],+o.gerais[k]||LIM[k][1]));add(LIM[k][0],lim(k),v,()=>(S.reg??={})[k]=v)}
  if(o.seq)add('Roulement',S.seq,String(o.seq),()=>{S.seq=String(o.seq);S.seq=seqOf().join(', ')});
  for(const a in o.dotacao||{})if(S.need[a]){const v=o.dotacao[a];if(Array.isArray(v)&&v.length===2&&v.every(x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite)))add('Dotação '+AREA[a],S.need[a].map(x=>x.join('/')).join(' e '),v.map(x=>x.join('/')).join(' e '),()=>S.need[a]=v)}
  if(Array.isArray(o.pares))add('Pares a evitar',S.prof?.pares?.length||0,o.pares.length,()=>(S.prof??={pessoas:{}}).pares=o.pares);
  if(o.roda){const v=o.roda,ids=[...(v.equipas||[]).flat(),...(v.vez||[]).filter(Boolean)];if(/^\d{4}-\d\d-\d\d$/.test(v.dia)&&v.equipas?.length&&v.vez?.length&&ids.every(person)){const tx=r=>r?r.equipas.map(e=>e.map(i=>short(person(i))).join(' + ')).join(' → ')+'; com o lugar que sobra: '+r.vez.map(i=>i?short(person(i)):'duplicado').join(', '):'nenhuma';add('Roda da Hemodinâmica',tx(S.prof?.roda),tx(v),()=>(S.prof??={pessoas:{}}).roda=v)}else return toast('A roda da Hemodinâmica tem números que não estão na equipa.')}
  const nao=[];for(const id in o.pessoas||{}){const p=person(id),q=o.pessoas[id];if(!p){nao.push(id);continue}const n=short(p)+': ';
    if(q.postos){const v=Object.fromEntries(Object.entries(q.postos).filter(([a,x])=>POSTS.includes(a)&&[1,2,4].includes(x)));add(n+'postos',PT(p.posts),PT(v),()=>p.posts=v)}
    if(Array.isArray(q.regras)){const v=q.regras.filter(r=>RULES[r]);add(n+'restrições',RT(rl(p)),RT(Object.keys(RULES).filter(r=>v.includes(r))),()=>p.r=Object.fromEntries(v.map(r=>[r,1])))}
    if(q.semana)add(n+'horas por semana',p.week,+q.semana,()=>p.week=+q.semana);
    if(Array.isArray(q.padrao)){const v=q.padrao.filter(x=>TIMES[x.c]&&AREA[x.a]);add(n+'padrão semanal',PAT(p.pat),PAT(v),()=>p.pat=v)}
    if(q.roulement!=null&&ROT[q.roulement])add(n+'roulement',ROT[p.rot||0],ROT[q.roulement],()=>p.rot=q.roulement);
    if(q.inicio!=null)add(n+'início do roulement',p.anchor!=null?dkey(T(p.anchor)):'nenhum',q.inicio||'nenhum',()=>p.anchor=q.inicio?Date.parse(q.inicio)/dayMs:null)}
  if(!L.length)return toast('Estas regras já estão todas na app.');
  open(()=>head(L.length>1?`${L.length} regras vão mudar`:'Uma regra vai mudar',esc(o.nota||''))+`<ul class="li">${L.map(([t,x,y])=>`<li><span><b>${esc(t)}</b><br><span class="mut">${esc(x)} → ${esc(y)}</span></span></li>`).join('')}</ul>${nao.length?`<p class="warn">Não estão na equipa: ${esc(nao.join(', '))}.</p>`:''}<p class="mut">Os horários já feitos não mudam. As regras novas contam nos avisos e na próxima proposta.</p><div class="row"><button class="pri" id="yes">Gravar as regras</button></div>`);
  $('#yes').onclick=()=>{F.forEach(f=>f());dlg.close();undo=[];redo=[];save();render();toast('Regras gravadas.')}}
const expRules=()=>saveFile('regras-atuais.json',JSON.stringify({tipo:'ajuste-regras',gerais:Object.fromEntries([...Object.keys(GR).map(k=>[k,niv(k)]),...Object.keys(LIM).map(k=>[k,lim(k)])]),seq:S.seq,dotacao:S.need,pares:S.prof?.pares||[],...(S.prof?.roda?{roda:S.prof.roda}:{}),pessoas:Object.fromEntries(S.people.map(p=>[p.id,{nome:p.name,postos:p.posts,regras:rl(p),semana:p.week,padrao:p.pat||[],roulement:p.rot||0,inicio:p.anchor!=null?dkey(T(p.anchor)):''}]))},null,1),'application/json');
let racO=false;document.addEventListener('toggle',e=>{if(e.target.id==='rac')racO=e.target.open;if(e.target.id==='regd')regO=e.target.open;if(e.target.dataset?.ab)ed[e.target.dataset.ab]=e.target.open},true);
const HM={sp:'Sala + prevenção',s:'Só sala',p:'Só prevenção',m:'Prevenção manhã',tn:'Prevenção tarde e noite',x:'Limpar'};let hm_='sp';
function hdTap(id,d){const we=isWE(d),P=c=>mk(c,'PREV'),H=mk('MT9','HEMO'),l={sp:we?[P('MTN')]:[H,P('TN11')],s:we?[]:[H],p:[P(we?'MTN':'TN11')],m:[P('Prv')],tn:[P('TN3')],x:[]}[hm_];
  const old=its(id,d),same=l.length&&old.length===l.length&&old.every((o,i)=>o.c===l[i].c);const rest=old.filter(o=>!o.au&&o.a!=='HEMO'&&!isP(o));setCell(id,d,{i:[...rest,...(same?[]:l)].sort((a,b)=>a.s-b.s)})}
const longAbs=()=>{const d=days()[0];return S.people.filter(p=>['LP','A'].includes(cell(p.id,d-1)?.off)&&days().some(x=>{const c=cell(p.id,x);return livreA(c)||['LP','A'].includes(c?.off)})&&!days().some(x=>its(p.id,x).some(i=>!i.au)&&!S.back?.[d+'|'+p.id]))};
function livreA(c){return !c||c.ao||(c.i?.length&&c.i.every(i=>i.au))}
// resumo por posto, no topo do quadro: quantos estão de manhã, tarde e noite. Verde certo, vermelho a menos, laranja a mais
let rp=localStorage.getItem('simhorario.postos')!=='0';
function resumo(){const ds=days(),cab=`<tr class="grp"><td colspan="${ds.length+4}"><button class="rpb" data-rp="1" aria-expanded="${rp}">${rp?'▾':'▸'} Postos: manhã, tarde, noite</button></td></tr>`;if(!rp)return cab;
  return cab+POSTS.map(a=>`<tr class="rp"><th class="n"><span>${AREA[a]}</span></th>${ds.map(d=>{const nd=need(d,a),L=a==='UCIC'||a==='INT'?ajudas(d):[],c=[0,1,2].map(k=>{const h=have(d,a,k),n=nd[k],x=L.find(x=>x.k===k&&(x.from===a||x.to===a)),q=x?x.from===a?-x.n:x.n:0;return!n&&!h?['–','']:[h,h+q<n?'r':h+q>topo(d,a,k)?'o':x?'a':'v',n]});
    return`<td class="${isWE(d)?'we':''}"><button data-day="${d}" aria-label="${AREA[a]}, ${dl(d)}: ${c.map((x,k)=>x[1]?`${PARTN[k]} ${x[0]} de ${x[2]}`:'').filter(Boolean).join(', ')||'não é preciso'}">${c.some(x=>x[1])?c.map(x=>`<i class="q ${x[1]}">${x[0]}</i>`).join(''):''}</button></td>`}).join('')}<td class="h"></td><td class="h"></td><td class="h"></td></tr>`).join('')}
function grelha(lv){const ds=days(),{gp}=IDX;return`<div class="gw"><table class="g"><thead><tr><th class="n">Dia</th>${ds.map(d=>`<th class="${isWE(d)?'we':''}"><button data-day="${d}" aria-label="Ver ${dl(d)}"><b>${d-ds[0]+1}</b>${isHoliday(T(d))?'fer.':WD[wday(T(d))]}</button></th>`).join('')}<th class="h">Horas</th><th class="h">Saldo mês</th><th class="h">Saldo final</th></tr>
  <tr><th class="n">Por cobrir</th>${ds.map((d,i)=>{const aj=soma(ajudas(d)),n=soma(gp[i])-aj,u=soma(surOf(d))-aj,t=[n?`falta${n>1?'m':''} ${n}`:'',u?`${u} a mais`:'',aj?`${aj>1?aj+' ajudas':'ajuda'}`:''].filter(Boolean);return`<th class="${n?'gap':isWE(d)?'we':''}"><button data-day="${d}" aria-label="${dl(d)}: ${t.join(', ')||'tudo coberto'}">${t.map((x,k)=>`<span class="${x.includes('ajuda')?'aj':x.includes('mais')?'warn':''}">${x}</span>`).join('')||'✓'}</button></th>`}).join('')}<th></th><th></th><th></th></tr></thead><tbody>
  ${resumo()}${[...groups()].map(([g,ps])=>`<tr class="grp"><td colspan="${ds.length+4}"><span>${esc(g)}</span></td></tr>`+ps.map(p=>{const s=stats(p);return`<tr><th class="n"><button data-p="${esc(p.id)}">${esc(short(p))}</button></th>${ds.map(d=>{const l=lv[p.id+'|'+d];return`<td class="${isWE(d)?'we ':''}${l>1?'l'+l:''}${dupl(p.id,d)?' dx':''}"><button data-c="${esc(p.id)}|${d}" aria-label="${esc(short(p))}, ${dl(d)}${dupl(p.id,d)?', em duplicado':''}">${cellHtml(cell(p.id,d))}${req(p.id,d)?'<i class="rq"></i>':''}</button></td>`}).join('')}<td class="h">${hh(s.h)}</td><td class="h ${p.r?.fs?'mut':Math.abs(s.bm)>1200?'bad':Math.abs(s.bm)>720?'warn':''}">${p.r?.fs?'fixo':s.bm?sg(s.bm):'0h'}</td><td class="h">${p.r?.fs?'':s.b?sg(s.b):'0h'}</td></tr>`}).join('')).join('')}
  </tbody></table></div>`}
function vSim(){const{au,gp}=IDX,ds=days(),lv={};for(const x of au){const k=x.id+'|'+x.d;lv[k]=Math.max(lv[k]||0,x.l)}
  const ng=faltam(),nr=au.filter(x=>x.l>1).length,sair='<div class="row" style="margin-top:22px"><button data-g="out">Sair</button></div>';
  const volta=verCh?'<div class="demo row sp"><p><b>Está a ver como a chefe.</b> O que mudar aqui muda mesmo o horário.</p><button class="pri" data-sv="0">Voltar</button></div>':'';
  if(!S.people.length)return volta+'<h2>O horário ainda não está pronto</h2><p>Volte daqui a pouco ou fale com quem gere a app.</p>'+sair;
  return`${volta}<div class="row" id="tools"><button class="pri" id="auto">Preencher automaticamente</button><button id="un" ${undo.length?'':'disabled'}>Anular</button>${hasAu()?'<button id="clm">Limpar</button>':''}<button id="pd">PDF</button></div>
  <div class="kpi"><button data-go="gaps"><b class="${ng?'bad':''}">${ng}</b>por cobrir</button><button data-go="rev"><b class="${nr?'warn':''}">${nr}</b>a rever</button></div>
  <p class="mut">Toque no dia de uma pessoa para mudar o turno, marcar um pedido ou férias.</p>${grelha(lv)}
  <details><summary>O que querem dizer as cores</summary><div class="leg">${[...POSTS,'REABENS'].map(x=>`<span><span class="c k-${x}">${CODES[x][0]}</span> ${AREA[x]}</span>`).join('')}<span><i class="q v">2</i> certo</span><span><i class="q r">1</i> a menos</span><span><i class="q o">3</i> a mais</span><span><i class="q a">3</i> ajuda entre UCIC e Internamento</span>${ds.some(d=>S.hdx?.[d]&&dupl(S.hdx[d],d))?'<span class="dx"><span class="c">MT9</span> falta um colega</span>':''}</div></details>${verCh?'':sair}`}
function edRev(){open(()=>{const l=IDX.au.filter(x=>x.l>1).sort((x,y)=>y.l-x.l||x.d-y.d);return head('A rever',l.length?'Toque para abrir o dia.':'')+`<ul class="li">${l.map(x=>`<li><button class="w" ${x.id?`data-c="${esc(x.id)}|${x.d}"`:`data-day="${x.d}"`}><b>${x.id?esc(short(person(x.id))):'Equipa'}</b>, ${dl(x.d)}<br><span class="${x.l===3?'bad':'mut'}">${esc(x.m)}</span></button></li>`).join('')||'<li class="mut">Nada a rever.</li>'}</ul>`})}
function vHor(){
  const ds=days(),{au,gp}=IDX,ng=faltam(),lv={};for(const a of au){const k=a.id+'|'+a.d;lv[k]=Math.max(lv[k]||0,a.l)}
  const n3=au.filter(a=>a.l===3).length,n2=au.filter(a=>a.l===2).length;
  
  if(!S.people.length)return vaz();
  return `${S.demo?`<div class="demo row sp"><p>Está a ver um exemplo com nomes inventados. Para a equipa real, carregue os ficheiros em Definições.</p><button class="pri" data-t="def">Abrir Definições</button></div>`:''}
  ${onAsk()}${carnAsk()}${duplAsk()}<div class="row" id="tools"><button class="pri" id="auto">Preencher automaticamente</button><button id="un" ${undo.length?'':'disabled'}>Anular</button><button id="re" ${redo.length?'':'disabled'}>Refazer</button>
   ${hasAu()||S.people.some(p=>days().some(d=>req(p.id,d)))?'<button id="clm">Limpar</button>':''}<button id="exp">Descarregar</button>${S.sc.length>1?`<select id="sc" aria-label="Cenário">${S.sc.map((s,i)=>`<option value="${i}" ${i===S.cur?'selected':''}>${esc(s.n)}</option>`).join('')}</select>`:''}</div>
  <div class="kpi"><button data-go="gaps"><b class="${ng?'bad':''}">${ng}</b>turnos por cobrir</button><button data-go="avi"><b class="${n3?'bad':''}">${n3}</b>não permitidos</button><button data-go="avi"><b class="${n2?'warn':''}">${n2}</b>excecionais ou com autorização</button></div>
  ${grelha(lv)}
  <div class="leg">${[...POSTS,'REABENS'].map(a=>`<span><span class="c k-${a}">${CODES[a][0]}</span> ${AREA[a]}</span>`).join('')}<span><i class="q v">2</i> certo</span><span><i class="q r">1</i> a menos</span><span><i class="q o">3</i> a mais</span><span><i class="q a">3</i> ajuda entre UCIC e Internamento</span><span><span class="c au">M2</span> preenchido pela app</span><span><i class="rq" style="position:static;display:inline-block"></i> tem um pedido</span>${ds.some(d=>S.hdx?.[d]&&dupl(S.hdx[d],d))?'<span class="dx"><span class="c">MT9</span> em duplicado, falta um colega</span>':''}</div>
  <p class="sm mut">Toque num dia para ver as faltas e quem pode cobrir. Toque numa célula para mudar o turno. Contorno vermelho: não permitido. Contorno laranja: excecional ou com autorização. Os turnos sem pontos por baixo foram postos à mão ou vieram do PDF: a app nunca lhes mexe.</p>`}
function vAvi(){const{au}=IDX,b=(l,t,c)=>{const x=au.filter(a=>a.l===l);return`<section><h2 class="${c}">${t} (${x.length})</h2><ul class="li">${x.map(a=>`<li><button class="w" ${a.id?`data-c="${esc(a.id)}|${a.d}"`:`data-day="${a.d}"`}><b>${a.id?esc(short(person(a.id))):'Dotação'}</b>, ${dl(a.d)}<br><span class="mut">${esc(a.m)}${a.f?'<br>Turno posto à mão, do PDF ou da escala anual: a app não lhe mexe.':''}</span></button></li>`).join('')||'<li class="mut">Nada a assinalar.</li>'}</ul></section>`};
  return b(3,'Não permitidos','bad')+b(2,'Excecionais ou com autorização','warn')+b(1,'A evitar','')}
function vEqu(){return`<div class="row sp"><h2>Equipa (${S.people.length})</h2><button id="addp">Adicionar pessoa</button></div><p class="mut">Toque num nome para mudar os postos, o horário semanal e as restrições.</p>${[...groups()].map(([g,ps])=>`<section><h3>${esc(g)}</h3><ul class="li">${ps.map(p=>{const s=stats(p);return`<li><button class="w" data-p="${esc(p.id)}"><b>${esc(short(p))}</b> <span class="mut">${String(p.week).replace('.',',')}h/semana</span><br><span class="sm mut">${Object.keys(p.posts).map(a=>AREA[a]+(p.posts[a]===4?' (último recurso)':'')).join(', ')||'Sem postos'}</span></button><span class="sm" style="text-align:right">${s.n} noites<br>${s.w} dias de fim de semana</span></li>`}).join('')}</ul></section>`).join('')}`}
function vRac(){return`<h2>Enfermeiros necessários por turno</h2><p class="mut">Dotação exata do documento de critérios. Para mudar só um dia, toque nesse dia no horário.</p><div style="overflow-x:auto"><table class="r"><thead><tr><th rowspan="2">Posto</th><th colspan="3">Dia útil</th><th colspan="3">Fim de semana e feriado</th></tr><tr>${'<th>M</th><th>T</th><th>N</th>'.repeat(2)}</tr></thead><tbody>${POSTS.map(a=>`<tr><th>${AREA[a]}</th>${[0,1].map(w=>[0,1,2].map(k=>`<td><input type="number" min="0" max="20" inputmode="numeric" data-need="${a}|${w}|${k}" aria-label="${AREA[a]}, ${w?'fim de semana':'dia útil'}, ${PARTN[k]}" value="${S.need[a][w][k]}"></td>`).join('')).join('')}</tr>`).join('')}</tbody></table></div><div><button id="nreset">Repor valores iniciais</button></div>`}
let DL=null;const inClaude=()=>!!window.claude?.use;const canDl=()=>DL||!inClaude();
const web=()=>typeof gate==='function';
function vGua(){return`${web()?vAcc():`<section><h2>Guardar</h2>${on?'<p><b>O horário está guardado online.</b> Abre igual em qualquer aparelho com a sua conta Claude.</p>':DB&&remote&&!S.demo?'<p><b>Por agora, o trabalho está só neste aparelho.</b> Se o guardar online, vão os nomes, turnos, ausências e regras da equipa, e só o dono da app e quem for Editor os vê.</p><div class="row"><button class="pri" id="gon">Guardar online</button></div>':`<p>${saveOk?'O trabalho fica guardado neste aparelho e neste navegador.':'<b class="bad">Este navegador não deixa guardar.</b> Copie a cópia de segurança antes de sair.'}</p>`}</section>`}
 ${dono()?`<section><h2>Cópia de segurança</h2><p>Contém os dados da equipa: partilhe-a só com quem os deve ver.</p><div class="row">${canDl()?'<button id="bk">Descarregar cópia</button>':''}<button id="cpb">Copiar como texto</button><label class="file"><input type="file" id="rst" accept=".json,application/json">Abrir uma cópia</label></div>
 <details><summary>Colar uma cópia em texto</summary><textarea id="rtx" rows="3" aria-label="Texto da cópia de segurança"></textarea><div class="row"><button id="rgo">Abrir texto colado</button></div></details></section>`:''}
 <section><h2>Recomeçar</h2><div class="row"><button id="clt">Apagar também os postos à mão</button>${web()?'':'<button id="wipe">Apagar tudo neste aparelho</button>'}</div></section>`}
const expDlg=()=>open(()=>head('Descarregar',$('#mlabel').textContent)+`<div class="row">${canDl()?'<button class="pri" id="pd">PDF</button><button id="xl">Excel com cores</button>':''}<button id="cpt">Copiar tabela</button>${inClaude()?'':'<button id="prt">Imprimir</button>'}</div>`);

/* ---------- janelas ---------- */
const dlg=$('#dlg');let redraw=null;
function open(fn){redraw=fn;$('#sh').innerHTML=fn();if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
const again=()=>{if(dlg.open&&redraw)$('#sh').innerHTML=redraw()};
const head=(t,s='')=>`<div class="row sp"><div><h2>${t}</h2>${s?`<p class="mut">${s}</p>`:''}</div><button id="cl">Fechar</button></div>`;
let ed={};
function edCell(id,d){ed={id,d,a:null,to:d};const p=person(id);if(!p)return;ed.a=Object.keys(p.posts)[0]||'INT';open(()=>{const c=cell(id,d),l=its(id,d),iss=IDX.au.filter(a=>a.id===id&&a.d===d),s=stats(p),e=days();
  return head(esc(short(p)),`${dl(d)}. ${hh(s.h)} de ${hh(s.t)} no mês`)+
  (l.length?`<ul class="li">${l.map((i,n)=>`<li><span>${chip(i)} ${AREA[i.a]}, ${hm(i.s)}–${hm(i.e)}</span><span class="row">${outro[i.a]&&!fic(i)&&!simples()?`<button data-em="${esc(id)}|${d}|${n}">${i.a==='UCIC'?'Emprestar ao Internamento':'Passar para a UCIC'}</button>`:''}${i.au&&!simples()?`<button data-fx="${n}">Fixar</button>`:''}<button data-rm="${n}">Retirar</button></span></li>`).join('')}</ul>`:`<p>${c?.off==='D'?'Descanso':c?.off?esc(ABS[c.off]||'Folga ('+c.off+')'):c?.fi?'Formação':'Sem turno neste dia.'}</p>`)+
  (dupl(id,d)?'<p class="dxt"><b>Em duplicado.</b> O turno que sobra calhou a quem já está nesse dia. Falta um colega na sala e na prevenção.</p>':'')+
  iss.filter(a=>!simples()||a.l>1).map(a=>`<p class="${a.l===3?'bad':a.l===2?'warn':'mut'}">${esc(a.m)}</p>`).join('')+
  `<h3>Pôr um turno</h3><div class="row seg">${[...POSTS,'REABENS','ECO'].filter(a=>p.posts[a]||(a==='REABENS'&&p.posts.REAB)||ed.all).map(a=>`<button data-ea="${a}" aria-pressed="${a===ed.a}">${AREA[a]}</button>`).join('')}${ed.all||simples()?'':'<button data-ea="+">Outros postos</button>'}</div>
  <div class="row seg">${(ed.more?Object.keys(TIMES):outro[ed.a]?[...CODES[ed.a],'M1']:CODES[ed.a]).map(x=>{const i=mk(x,ed.a),w=worst(probe(p,d,i));return`<button data-ec="${x}"><b class="${w===3?'bad':w===2?'warn':''}">${x}</b><small>${fic(i)?'Estatuto estudante':`${hm(i.s)}–${hm(i.e)}`}</small></button>`}).join('')}${ed.more?'':`<button data-more="1">${simples()?'Mais opções':'Outros códigos'}</button>`}</div>
  ${abre('qo','Pedido',!!req(id,d))}<p class="mut sm">Consulta, aniversário ou outra preferência. Se o mês já estiver preenchido, a app ajusta só o necessário quando fechar esta janela.</p><div class="row seg">${[['MTN','Pede folga'],['M','Não pode de manhã'],['T','Não pode de tarde'],['N','Não pode de noite']].map(([k,t])=>`<button data-qn="${k}" aria-pressed="${k==='MTN'?req(id,d)?.no==='MTN':req(id,d)?.no!=='MTN'&&!!req(id,d)?.no?.includes(k)}">${t}</button>`).join('')}${[['M','manhã'],['T','tarde'],['MT','manhã + tarde'],['N','noite']].map(([k,t])=>`<button data-qp="${k}" aria-pressed="${req(id,d)?.pr===k}">Prefere ${t}</button>`).join('')}</div><input type="text" id="qt" maxlength="80" placeholder="Motivo (opcional)" aria-label="Motivo do pedido" value="${esc(req(id,d)?.n||'')}">${simples()?'</details>':''}
  ${abre('fo','Férias, folga ou ausência',!!(c?.off in ABS||c?.fi))}<div class="row"><label for="eto">Até</label><select id="eto">${e.filter(x=>x>=d).map(x=>`<option value="${x}" ${x===ed.to?'selected':''}>${dl(x)}</option>`).join('')}</select></div>
  <div class="row seg">${(simples()&&!ed.more?['L','F','DC','DS','A','Fi']:['F','Fe','DC','DS','D',...Object.keys(ABS),'Fi']).map(o=>`<button data-off="${o}" aria-pressed="${o==='Fi'?!!c?.fi:c?.off===o}">${o}<small>${{F:'Folga',D:'Descanso',Fe:'Feriado',DC:'Compl.',DS:'Semanal',Fi:'Formação',L:'Férias',LP:'Lic. prol.',A:'Ausência',Cgs:'Comissão',No:'Nojo',G:'Greve'}[o]}</small></button>`).join('')}<button data-off="">Limpar</button></div>${simples()?'</details>':''}`})}
// na versão simples, as partes menos usadas abrem só quando se toca
const abre=(k,t,on)=>simples()?`<details data-ab="${k}" ${ed[k]??on?'open':''}><summary>${t}</summary>`:`<h3>${t}</h3>`;
const outro={UCIC:'INT',INT:'UCIC'};
function loans(d){const o=[],f=(a,k)=>have(d,a,k)-need(d,a)[k];for(const from of['UCIC','INT'])for(const k of[0,1,2]){const to=outro[from];if(f(from,k)<=0||f(to,k)>=0)continue;
  const l=[];for(const p of S.people)its(p.id,d).forEach((i,n)=>{if(i.a===from&&!fic(i)&&covers(i,k)&&[0,1,2].every(q=>!covers(i,q)||(f(from,q)>0&&f(to,q)<0)))l.push([p,n])});if(l.length&&!o.some(x=>x.from===from&&x.l.every(([p])=>l.some(y=>y[0]===p))))o.push({from,to,k,l})}return o}
function edDay(d){open(()=>{const L=ajudas(d),tira=(l,c)=>l.map(x=>({...x,n:x.n-(L.find(y=>y[c]===x.a&&y.k===x.k)?.n||0)})).filter(x=>x.n>0),g=tira(gapsOf(d),'to');
  return head(dl(d)[0].toUpperCase()+dl(d).slice(1),isHoliday(T(d))?'Feriado':'')+(!simples()&&![0,6].includes(wday(T(d)))?`<div><button data-hol="${d}">${isHoliday(T(d))?'Contar como dia útil':'Contar como feriado'}</button></div>`:'')+
  L.map(x=>`<h3>${x.from==='UCIC'?'A UCIC ajuda o Internamento':'O Internamento ajuda a UCIC'} (${PARTN[x.k]})</h3><p>${AREA[x.from]} tem ${have(d,x.from,x.k)} e precisa de ${need(d,x.from)[x.k]}. ${AREA[x.to]} tem ${have(d,x.to,x.k)} e precisa de ${need(d,x.to)[x.k]}. Quem vai?</p><div class="row seg">${x.l.map(([p,n])=>`<button data-em="${esc(p.id)}|${d}|${n}">${esc(short(p))}</button>`).join('')}</div>`).join('')+
  `<h3>${g.length?'Por cobrir':L.length?'O resto está coberto':'Todos os postos estão cobertos'}</h3>${g.length?`<ul class="li">${g.map(x=>`<li><span><b class="bad">${x.n}</b> em ${AREA[x.a]}, ${PARTN[x.k]}</span><button class="pri" data-who="${d}|${x.a}|${x.k}">Quem pode?</button></li>`).join('')}</ul>`:''}${(u=>u.length?`<h3>Gente a mais</h3><ul class="li">${u.map(x=>`<li><span><b class="warn">${x.n}</b> em ${AREA[x.a]}, ${PARTN[x.k]}: estão ${have(d,x.a,x.k)} e o habitual é ${need(d,x.a)[x.k]}<br><span class="sm mut">${S.people.filter(p=>its(p.id,d).some(i=>inPost(i,x.a)&&covers(i,x.k)&&!fic(i))).map(p=>esc(short(p))).join(', ')}</span></span><button data-okd="${d}|${x.a}|${x.k}">Está certo</button></li>`).join('')}</ul>`:'')(tira(surOf(d),'from'))}${['UCIC','INT'].map(a=>[a,refs(d,a)]).filter(x=>x[1].length).map(([a,l])=>`<p class="mut"><b>${l.map(p=>esc(short(p))).join(', ')}</b>: M1 na ${a==='INT'?'equipa do Internamento':'UCIC'} só para as horas (por exemplo, estatuto de estudante). Não conta como presente no serviço.</p>`).join('')}
  <h3>Quem está</h3><ul class="li">${POSTS.map(a=>{const l=[];for(const p of S.people)for(const i of its(p.id,d))if(inPost(i,a))l.push([i,p]);l.sort((x,y)=>x[0].s-y[0].s);return`<li><span><b>${AREA[a]}</b><br>${l.map(([i,p])=>`${chip(i)} ${esc(short(p))}${fic(i)?' <span class="sm mut">(só horas)</span>':''}`).join('<br>')||'<span class="mut">Ninguém</span>'}</span></li>`}).join('')}</ul>${simples()?'':`<details data-nec="1" ${ed?.nec===d?'open':''}><summary>Mudar quantos são precisos neste dia</summary><p class="sm mut">Só para este dia. M manhã, T tarde, N noite.</p><ul class="li">${POSTS.map(a=>`<li style="flex-wrap:wrap"><b>${AREA[a]}</b><span class="row" style="justify-content:flex-end">${[0,1,2].map(k=>`<span class="st"><button data-nd="${d}|${a}|${k}|-1" aria-label="Menos">−</button><b>${need(d,a)[k]} ${'MTN'[k]}</b><button data-nd="${d}|${a}|${k}|1" aria-label="Mais">+</button></span>`).join('')}</span></li>`).join('')}</ul></details>`}`})}
function edWho(d,a,k){const q=()=>{const r=candidates(d,a,k);ed.c=r.ok;return head('Quem pode?',`${AREA[a]}, ${PARTN[k]} de ${dl(d)}`)+`<ul class="li">${r.ok.map((x,n)=>`<li><span>${chip(x.it)} <b>${esc(short(x.p))}</b><br><span class="sm ${x.l===2?'warn':'mut'}">${x.is.map(y=>esc(y[1])).join('; ')||'Sem problemas'}. Saldo fica em ${sg(x.bal)||'0h'}.</span></span><button class="${x.l<2?'pri':''}" data-pick="${n}|${d}">Pôr</button></li>`).join('')||'<li>Ninguém do grupo pode fazer este turno sem quebrar uma regra.</li>'}</ul>${r.no.length?`<details><summary>Não podem (${r.no.length})</summary><ul class="li">${r.no.map(x=>`<li><span><b>${esc(short(x.p))}</b><br><span class="sm mut">${esc(x.is.filter(y=>y[0]===3)[0][1])}</span></span></li>`).join('')}</ul></details>`:''}<div><button data-day="${d}">Voltar ao dia</button></div>`};open(q)}
function edPerson(id){ed={id};const p=person(id);if(!p)return;open(()=>{const s=stats(p);return head(esc(p.name),`${s.n} noites, ${s.w} dias de fim de semana ou feriado, ${hh(s.pv)} de prevenção. Saldo ${sg(s.b)||'0h'}`)+
  `<div class="row"><label for="pn">Nome</label><input type="text" id="pn" value="${esc(p.name)}"><label for="pw">Horas por semana</label><input type="number" id="pw" step="0.5" min="0" max="60" value="${p.week}" style="width:90px"><label for="ps">Saldo anterior (horas)</label><input type="number" id="ps" step="0.5" value="${Math.round(prevSal(p)/30)/2}" style="width:90px"></div>
  <h3>Roulement</h3><div class="row"><select id="pr" aria-label="Roulement">${[[0,'Não segue'],[1,'Segue, se der'],[2,'Combinado (obrigatório)']].map(([v,t])=>`<option value="${v}" ${(p.rot||0)===v?'selected':''}>${t}</option>`).join('')}</select>${p.rot?`<label for="pa">Um dia em que a sequência começa</label><input type="date" id="pa" value="${p.anchor!=null?dkey(T(p.anchor)):''}">`:''}</div>
  <h3>Padrão semanal</h3><ul class="li">${[1,2,3,4,5].map(w=>{const x=(p.pat||[]).find(q=>q.d===w),o=[...POSTS,'REABENS'].filter(a=>a!=='PREV'&&a!=='HEMO'&&(p.posts[a]||(a==='REABENS'&&p.posts.REAB))).flatMap(a=>CODES[a].map(c=>c+'|'+a));if(x&&!o.includes(x.c+'|'+x.a))o.push(x.c+'|'+x.a);return`<li><span>${WD[w]}</span><span class="row"><select data-pt="${w}" aria-label="Turno de ${WD[w]}"><option value="">Livre</option>${o.map(v=>`<option value="${v}" ${x&&v===x.c+'|'+x.a?'selected':''}>${v.split('|')[0]} ${AREA[v.split('|')[1]]}</option>`).join('')}</select>${x?`<select data-pl="${w}" aria-label="Semanas"><option value="">Todas as semanas</option><option value="0" ${x.alt===0?'selected':''}>Alternadas (A)</option><option value="1" ${x.alt===1?'selected':''}>Alternadas (B)</option></select>`:''}</span></li>`}).join('')}</ul>
  <h3>Postos</h3><ul class="li">${POSTS.map(a=>`<li><span>${AREA[a]}</span><span class="row seg">${[[0,'Não'],[1,'Sim'],[2,'Apoio'],[4,'Último recurso']].map(([v,t])=>`<button data-po="${a}|${v}" aria-pressed="${(p.posts[a]||0)===v}">${t}</button>`).join('')}</span></li>`).join('')}</ul>
  <h3>Restrições</h3><div>${Object.keys(RULES).map(r=>`<label class="ck"><input type="checkbox" id="r-${r}" data-ru="${r}" ${p.r?.[r]?'checked':''}>${RULES[r]}</label>`).join('')}</div><div><button data-delp="1" class="bad">Retirar da equipa</button></div>`})}
function ask(t,m,yes,fn){open(()=>head(t)+`<p>${m}</p><div class="row"><button class="pri" id="yes">${yes}</button></div>`);$('#yes').onclick=()=>{dlg.close();fn()}}

function pickDay(id){const ds=days(),l=(wday(T(ds[0]))+6)%7;open(()=>head(esc(short(person(id))),'Escolha o dia')+`<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px">${[1,2,3,4,5,6,0].map(w=>`<span class="sm mut" style="text-align:center">${WD[w]}</span>`).join('')}${'<span></span>'.repeat(l)}${ds.map((d,n)=>`<button style="padding:4px" data-c="${esc(id)}|${d}"><b>${n+1}</b><br>${cellHtml(cell(id,d))||'&nbsp;'}</button>`).join('')}</div>`)}

/* ======================= Escala anual da Hemodinâmica (Excel) ======================= */
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z ]/g,' ').trim().split(/\s+/);
function paint(c){const f=c.fill;if(!f||f.type!=='pattern'||f.pattern!=='solid')return'';const g=f.fgColor||{};
  if(g.theme!=null)return g.theme>=4?'B':'';const h=(g.argb||'').slice(-6);if(!/^[0-9a-f]{6}$/i.test(h))return'';const[r,v,b]=[0,2,4].map(k=>parseInt(h.substr(k,2),16));
  if(r>200&&v>200&&b<150)return'Y';if(b>150&&r<140)return'B';if(r>190&&v<90&&b<90)return'R';return''}
// devolve {rows:[nome], on:[{d,row,x}], red:Set, wk:Set}. Amarelo ou azul = sala e prevenção; ao fim de semana só prevenção
function parseHD(ws,year){const rows=[],on=[],red=new Set(),seen=new Set();let hdr=null;
  ws.eachRow({includeEmpty:false},row=>{const name=String(row.getCell(2).text||'').trim(),m=MONTHS.indexOf(name.toLowerCase().replace('marco','março'));
    if(m>=0){hdr=[];let mm=m,last=0;for(let c=3;c<=36;c++){const n=parseInt(row.getCell(c).text,10);if(!n)continue;if(n<last)mm++;last=n;const d=D(year,mm,n);hdr.push([c,d]);seen.add(d);if(paint(row.getCell(c))==='R')red.add(d)}return}
    if(!hdr||!name)return;if(!rows.includes(name))rows.push(name);
    for(const[c,d]of hdr){const x=row.getCell(c),q=paint(x);if(q==='Y'||q==='B')on.push({d,row:name,b:q==='B',t:String(x.text||'').trim().toUpperCase()})}});
  return{rows,on,red,seen}}
function guess(name,l){const w=norm(name),ini=w.length>1&&w[1].length===1?w[1]:'';let b=null,bs=0;
  for(const p of l){const t=norm(p.name);let s=t[0]===w[0]?3:t.includes(w[0])?(t.at(-1)===w[0]?4:2):0;if(s&&ini)s+=t.at(-1)[0]===ini?4:-2;if(s>bs){bs=s;b=p}}return b}
let HDF=null;
async function importHD(f,base){try{toast('A ler a escala da Hemodinâmica…');if(!window.ExcelJS)await lib(window.__XL||'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js');
  const wb=new ExcelJS.Workbook();await wb.xlsx.load(await f.arrayBuffer());let r=null;
  for(const ws of wb.worksheets){const y=+(ws.name.match(/20\d\d/)||f.name.match(/20\d\d/)||[S.y])[0],q=parseHD(ws,y);if(q.on.length&&(!r||q.on.length>r.on.length))r={...q,y}}
  if(!r)throw new Error('não encontrei os meses e as células a amarelo ou azul');
  const l=S.people.filter(p=>p.posts.HEMO);if(!l.length||S.demo){toast('Carregue primeiro o PDF do SISQUAL e as regras da equipa, para eu saber quem é quem.');return}
  HDF=r;if(base){r.base=1;return dlgBase(l)}open(()=>head('Escala da Hemodinâmica de '+r.y,`${r.on.length} turnos encontrados. Confirme quem é quem.`)+`<ul class="li">${r.rows.map((n,i)=>{const g=guess(n,l);return`<li><b>${esc(n)}</b><select id="hm${i}" aria-label="${esc(n)}"><option value="">Ignorar</option>${l.map(p=>`<option value="${esc(p.id)}" ${g===p?'selected':''}>${esc(p.name)}</option>`).join('')}</select></li>`}).join('')}</ul><p class="sm mut">Substitui a Hemodinâmica e as prevenções de ${r.y} neste cenário, incluindo trocas já feitas na app.${web()?' As trocas aceites pela equipa voltam a entrar sozinhas.':''} Pode anular.</p><div class="row"><button class="pri" id="hdgo">Pôr no horário</button></div>`)
  }catch(e){console.error(e);toast('Não consegui ler esta escala: '+e.message)}}
const isHD=i=>i.a==='HEMO'||isP(i);
// limpar o mês: sai o que a app pôs; com tudo=1 saem também os turnos postos à mão. Hemodinâmica, ausências e pedidos ficam sempre
function limpaMes(tudo,pd=[]){let n=pd.length;change(()=>{for(const[id,d]of pd)setReq(id,d,null);for(const p of S.people)for(const d of days()){const c=cell(p.id,d);if(!c)continue;const fica=(c.i||[]).filter(i=>tudo?isHD(i)&&!i.au:!i.au),off=c.off&&!c.ao&&(!tudo||c.off in ABS);if(fica.length===(c.i||[]).length&&!!off===!!c.off)continue;n++;
  const x={...c};delete x.ao;if(!off)delete x.off;if(fica.length)x.i=fica;else delete x.i;setCell(p.id,d,x.off||x.i||x.fi?x:null)}});return n}
function setHD(id,d,l){const rest=its(id,d).filter(o=>!o.au&&!isHD(o)),c=cell(id,d);if(c?.off&&!c.ao&&!l.length)return;setCell(id,d,{...(c?.fi?{fi:1}:{}),i:[...rest,...l].sort((a,b)=>a.s-b.s)})}
// roda da Hemodinâmica: 4 equipas à vez, um lugar por dia útil e sexta a domingo juntos. Na equipa incompleta, o 2.º lugar roda por "vez" (null = duplicado)
function rodaAno(y){const R=S.prof?.roda;if(!R)return[];let d=Date.parse(R.dia)/dayMs,s=0,r=0;const o=[],a=D(y,0,1),z=D(y,11,31);
  while(d<=z){const n=wday(T(d))===5?3:1,e=R.equipas[s],q=e.length<2?R.vez[r++%R.vez.length]:0;for(let k=0;k<n;k++,d++)if(d>=a&&d<=z)o.push({d,ids:q?[...e,q]:e,...(q?{b:q}:q===null?{x:e[0]}:{})});s=(s+1)%R.equipas.length}return o}
// ano a seguir ao último já feito (os primeiros dias de janeiro, que vêm no fim do Excel, não contam)
const rodaProx=()=>{const c={};for(const o of Object.values(cells()))for(const d in o)if(o[d].i?.some(isHD)){const y=ym(d).slice(0,4);(c[y]??=new Set()).add(d)}const l=Object.keys(c).filter(y=>c[y].size>60).sort();return l.length?+l.at(-1)+1:S.y};
function rodaPoe(){const y=rodaProx(),l=rodaAno(y);if(!l.length)return;const nx=l.filter(x=>x.x).length;ask(`Criar a escala de ${y}?`,`A app continua a roda da Hemodinâmica: ${l.length} dias, ${nx} deles em duplicado, assinalados a roxo. Os outros anos não mudam. Pode anular.`,`Criar ${y}`,()=>{change(()=>{for(const x of l){for(const id of x.ids)if(person(id))setHD(id,x.d,hdDay(x.d));if(x.b)S.hdb[x.d]=x.b;if(x.x)S.hdx[x.d]=x.x}baseGuarda(y,l.flatMap(x=>x.ids.map(id=>({d:x.d,id}))));S.y=y;S.m=0});toast(`Escala de ${y} criada.`)})}
const carn=y=>easter(y)/dayMs-47;
// muda um dia entre feriado e dia útil e ajusta a Hemodinâmica desse dia (sala + prevenção ou só prevenção de 24 h)
function setHol(d,v){const on=S.people.filter(p=>{const c=its(p.id,d).filter(isHD).map(i=>i.c).join('+');return c==='MTN'||c==='MT9+TN11'});S.hol[d]=v;HOL=S.hol;for(const p of on)setHD(p.id,d,hdDay(d))}
const hdDay=d=>isWE(d)?[mk('MTN','PREV')]:[mk('MT9','HEMO'),mk('TN11','PREV')];
// escala base de cada ano, tal como saiu do Excel ou da roda, antes das trocas: 3 letras por dia, cada uma aponta para um nome
function baseGuarda(y,l){const i=[],s=[];const a=D(y,0,1),n=D(y+1,0,1)-a;for(let k=0;k<n;k++)s.push('');for(const{d,id}of l){const k=d-a;if(k<0||k>=n)continue;let x=i.indexOf(id);if(x<0)x=i.push(id)-1;const c=x.toString(36);if(s[k].length<3&&!s[k].includes(c))s[k]+=c}(S.hb??={})[y]={i,s:s.map(x=>x.padEnd(3,'-')).join('')}}
const baseDia=(hb,d)=>{const y=ym(d).slice(0,4),o=hb?.[y];if(!o)return null;const k=(d-D(+y,0,1))*3,l=[...o.s.slice(k,k+3)].filter(c=>c!=='-').map(c=>o.i[parseInt(c,36)]);return l.length?l:null};
function applyHD(){if(HDF.base)return poeBase();const r=HDF,map=r.rows.map((_,i)=>$('#hm'+i).value),ids=map.filter(Boolean);if(new Set(ids).size!==ids.length){toast('A mesma pessoa está escolhida duas vezes.');return}
  const on=r.on.map(o=>({...o,id:map[r.rows.indexOf(o.row)]})).filter(o=>o.id);
  tab='hem';change(()=>{for(const d of r.seen){const w=wday(T(d));if(w&&w!==6&&d!==carn(r.y)){const h=r.red.has(d);if(holidays(new Date(T(d)).getUTCFullYear()).has(dkey(T(d)))!==h)S.hol[d]=h?1:0;else delete S.hol[d]}delete S.hdx[d];delete S.hdb[d]}HOL=S.hol;
    for(const id of ids)for(const d of r.seen)if(its(id,d).some(isHD))setHD(id,d,[]);
    for(const o of on){setHD(o.id,o.d,o.t==='M'?[mk('Prv','PREV')]:o.t==='TN'?[mk('TN3','PREV')]:hdDay(o.d));if(o.t==='X')S.hdx[o.d]=o.id;if(o.b)S.hdb[o.d]=o.id}if(on.some(o=>ym(o.d).startsWith(r.y+'')))baseGuarda(r.y,on)});
  if(web())reapl(r.y);
  dlg.close();const x=xRuns(),c=x.filter(r=>r.c).length;toast(`Escala de ${r.y} no horário.${x.length&&dono()?` A trocar: ${x.length-c} dias ou fins de semana com "x" e ${c} colados a outro dia da mesma pessoa.`:''}`)}
// dias com "x": a pessoa está duplicada e tem de trocar um dos lugares com um colega
const xOpen=d=>have(d,'PREV',2)<need(d,'PREV')[2];
function xRuns(){const l=Object.keys(S.hdx||{}).map(Number).filter(d=>xOpen(d)&&person(S.hdx[d])).sort((a,b)=>a-b),o=[];for(const d of l){const q=o.at(-1);if(q&&q.ds.at(-1)===d-1&&q.id===S.hdx[d])q.ds.push(d);else o.push({id:S.hdx[d],ds:[d]})}
  // dias azuis colados a outro dia da mesma pessoa: daria sala logo a seguir a uma prevenção
  const bl=[];for(const d of Object.keys(S.hdb||{}).map(Number).sort((a,b)=>a-b)){const id=S.hdb[d];if(!person(id)||!onHD(id,d))continue;const q=bl.at(-1);if(q&&q.ds.at(-1)===d-1&&q.id===id)q.ds.push(d);else bl.push({id,ds:[d],c:1})}
  const sala=(id,d)=>its(id,d).some(i=>i.a==='HEMO');
  for(const r of bl){const a=r.ds[0],z=r.ds.at(-1);if((onHD(r.id,a-1)&&sala(r.id,a))||sala(r.id,z+1))o.push(r)}
  return o.sort((x,y)=>x.ds[0]-y.ds[0])}
const onHD=(id,d)=>its(id,d).some(i=>isHD(i));
function runsOf(id,a,b){const o=[];for(let d=a;d<=b;d++)if(onHD(id,d)){const q=o.at(-1);if(q&&q.at(-1)===d-1)q.push(d);else o.push([d])}return o}
const livre=(id,ds,sem=[])=>ds.every(d=>!onHD(id,d)&&!(cell(id,d)?.off in ABS))&&[ds[0]-1,ds.at(-1)+1].every(d=>sem.includes(d)||!onHD(id,d));
function swaps(run){const sig=ds=>ds.map(d=>+isWE(d)).join(''),o=[],hoje=D(...(n=>[n.getFullYear(),n.getMonth(),n.getDate()])(new Date())),min=Math.max(hoje,Math.min(days()[0],run.ds[0])); // nunca por meses anteriores ao que está aberto
  for(const q of S.people)if(q.posts.HEMO&&q.id!==run.id){const l=runsOf(q.id,run.ds[0]-150,run.ds[0]+150).filter(y=>y[0]>=min&&sig(y)===sig(run.ds)&&!y.some(d=>S.hdx[d])&&y.every(d=>its(q.id,d).filter(isHD).map(i=>i.c).join()===hdDay(d).map(i=>i.c).join())&&livre(q.id,run.ds,y)&&livre(run.id,y,run.c?run.ds:[])).sort((a,b)=>Math.abs(a[0]-run.ds[0])-Math.abs(b[0]-run.ds[0])).slice(0,6);if(l.length)o.push({q,l})}
  return o.sort((a,b)=>Math.abs(a.l[0][0]-run.ds[0])-Math.abs(b.l[0][0]-run.ds[0]))}
const rng=ds=>ds.length>1?`${dl(ds[0])} a ${dl(ds.at(-1))}`:dl(ds[0]);
function edX(k){const run=xRuns()[k];if(!run)return dlg.close();const me=short(person(run.id)),l=swaps(run);ed={run,l};open(()=>head('Trocar com quem?',`${esc(me)}, ${rng(run.ds)}${run.c?', colado a outro dia seu':', em duplicado'}`)+`<p>O colega fica com ${run.c?'esse lugar':'o segundo lugar'}, com sala e prevenção, e ${esc(me)} faz um dia dele em troca.</p><ul class="li">${l.map((x,n)=>`<li style="flex-wrap:wrap"><b>${esc(short(x.q))}</b><span class="row"><select id="xs${n}" aria-label="Dia que ${esc(me)} faz em troca">${x.l.map((y,m)=>`<option value="${m}">por ${rng(y)}</option>`).join('')}</select><button class="pri" data-xs="${n}">Trocar</button></span></li>`).join('')||'<li>Não encontrei uma troca simples de um dia por outro. Veja com a equipa e ponha os turnos na grelha.</li>'}</ul>`)}

/* ======================= PDF, Excel e cópias ======================= */
// postos que a chefe já deu a cada pessoa num horário carregado: ficam como "apoio" (usados depois de quem é do grupo)
const LEARN=set('RECOBRO MEDCIR PACES CIC');
function learn(p){for(const id in p.ap||{})if(!p.posts[id])p.posts[id]=2}
function useProfile(o){S.prof=o;S.people=S.people.filter(p=>!(o.gestao||[]).includes(p.id));for(const p of S.people){applyProfile(p);learn(p)}save();render()}
async function importFiles(files){const xs=files.filter(f=>/\.xlsx$/i.test(f.name));files=files.filter(f=>!xs.includes(f));const js=files.filter(f=>/\.json$/i.test(f.name)),pd=files.filter(f=>!/\.json$/i.test(f.name));
  for(const f of js){let o;try{o=JSON.parse(await f.text())}catch(e){}
    if(o?.tipo==='regras-equipa'&&o.pessoas&&tem()&&S.prof&&S.people.length&&!pd.length)return adjRules(o);else if(o?.tipo==='regras-equipa'&&o.pessoas){if(S.demo){S=fresh();undo=[];redo=[]}useProfile(o);toast(`Regras de ${Object.keys(o.pessoas).length} pessoas carregadas.${S.people.length||pd.length?'':' Falta o PDF do horário.'}`)}else if(o?.tipo==='ajuste-regras')return adjRules(o);else if(o?.sc)return rst(JSON.stringify(o));else toast('Este ficheiro não tem as regras da equipa.')}
  if(pd.length)await importPdf(pd);if(xs.length)await importHD(xs[0])}
async function importPdf(files){
  toast('A ler o horário…');
  try{const ps=[];for(const f of files)ps.push(await readPdf(new Uint8Array(await f.arrayBuffer())));ps.sort((a,b)=>a.year*12+a.month-b.year*12-b.month);
    if(S.demo){S=fresh();undo=[];redo=[]}
    const unk=new Set(),ap=new Set(),go=()=>{for(const P of ps){for(const q of P.people){if(S.prof?.gestao?.includes(q.num))continue;q.home=homeArea(q);let p=person(q.num);
        if(!p){p={id:q.num,name:q.name,label:q.groupLabel||q.group,home:q.home};applyProfile(p,q.group);S.people.push(p)}else{p.name=q.name;p.label=q.groupLabel||q.group}
        if(q.saldo!=null){const k=P.year*12+P.month;(S.sal??={})[p.id]={k,v:q.saldo,a:q.antes}}
        for(const t of P.dates){const own=new Date(t).getUTCMonth()===P.month,d=t/dayMs;if(!own&&cell(p.id,d))continue;const tk=q.cells.get(t);if(!tk){if(own)setCell(p.id,d,null);continue}
          const c=cellToItems(tk,q);for(const i of c.items)if(!TIMES[i.code]&&i.code!=='T')unk.add(i.code);const off=c.off.find(o=>BLOCK.has(o))||c.off.find(o=>OFF.has(o));
          setCell(p.id,d,{i:c.items.filter(i=>TIMES[i.code]||i.code==='T').map(i=>({c:i.code,a:i.area,s:i.s,e:i.e,...(i.extra?{x:1}:{})})),...(off&&(!c.items.length||BLOCK.has(off))?{off}:{}),...(c.fi?{fi:1}:{})})}}
        for(const p of S.people)for(const t of P.dates)if(new Date(t).getUTCMonth()===P.month)for(const i of its(p.id,t/dayMs))if(LEARN.has(i.a)&&!i.x&&!p.posts[i.a]){(p.ap??={})[i.a]=1;learn(p);ap.add(short(p)+' ('+AREA[i.a]+')')}
        S.y=P.year;S.m=P.month}};
    change(go);const w=ps.flatMap(p=>p.warn);if(unk.size)w.unshift('códigos sem horário conhecido, que ficaram de fora: '+[...unk].join(', ')+'.');toast(`Lido: ${ps.map(p=>MONTHS[p.month]+' '+p.year).join(' e ')}, ${S.people.length} pessoas.${w.length?' Atenção: '+w[0]:''} ${S.prof?'':'Falta o ficheiro de regras da equipa. '}${ap.size?'Passam a dar apoio, como neste horário: '+[...ap].join(', ')+'. ':''}Para o mês novo, toque em ›.`)
  }catch(e){console.error(e);toast('Não consegui ler este PDF. '+(e.message||e))}}
async function saveFile(name,data,type){const b=new Blob([data],{type});
  if(DL){try{await DL.save({filename:name,data:b})}catch(e){toast('O ficheiro não foi guardado.')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}
const fn=()=>`horario-${S.y}-${String(S.m+1).padStart(2,'0')}`;
const plain=c=>c?[c.off,...(c.i||[]).map(i=>i.c+(i.a==='MEDCIR'?' Med Cir':'')),c.fi?'Fi':''].filter(Boolean).join(' '):'';
const DXC='6A1B9A',XC={HEMO:'D1802E',PREV:'FF8000',CIC:'3D9BFF',REAB:'9A9AFF',REABENS:'C8C8B0',ENSINOS:'FFFF80',RECOBRO:'FF4A4A',MEDCIR:'FF80FF',ECO:'FF8040'};
async function excel(){try{
  if(!window.ExcelJS)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=window.__XL||'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';s.onload=ok;s.onerror=()=>no(new Error('sem ligação à internet'));document.head.append(s)});
  const wb=new ExcelJS.Workbook(),ws=wb.addWorksheet(MONTHS[S.m]+' '+S.y,{views:[{state:'frozen',xSplit:2,ySplit:1}],pageSetup:{orientation:'landscape',paperSize:8,fitToPage:true,fitToHeight:0}}),ds=days();
  ws.addRow(['N.º','Nome',...ds.map((d,i)=>`${i+1} ${WD[wday(T(d))]}`),'Horas','Saldo mês','Saldo final']).font={bold:true};
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:'FF'+c}});
  for(const[g,ps]of groups()){ws.addRow([g]).font={bold:true};for(const p of ps){const s=stats(p),r=ws.addRow([p.id,p.name,...ds.map(d=>plain(cell(p.id,d))),s.h/60,p.r?.fs?'':s.bm/60,p.r?.fs?'':s.b/60]);
    ds.forEach((d,i)=>{const x=r.getCell(i+3),l=its(p.id,d),col=l.map(y=>XC[y.a]).find(Boolean);x.alignment={horizontal:'center'};if(dupl(p.id,d)){x.fill=fill(DXC);x.font={color:{argb:'FFFFFFFF'},bold:true}}else if(col)x.fill=fill(col);else if(isWE(d))x.fill=fill('E6EDEB');if(l.some(y=>y.a==='PACES'))x.font={color:{argb:'FF00760A'},bold:true}})}}
  ws.getColumn(1).width=10;ws.getColumn(2).width=34;ds.forEach((_,i)=>ws.getColumn(i+3).width=9);ws.eachRow(r=>r.eachCell(c=>c.border={bottom:{style:'thin',color:{argb:'FFD5DFDB'}},right:{style:'thin',color:{argb:'FFD5DFDB'}}}));
  await saveFile(fn()+'.xlsx',await wb.xlsx.writeBuffer(),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')}catch(e){toast('Não consegui criar o Excel: '+e.message)}}
const lib=(src)=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('sem ligação à internet'));document.head.append(s)});
async function pdfOut(){try{const B=window.__LIB||'https://cdn.jsdelivr.net/npm/';
  if(!window.jspdf)await lib(B+'jspdf@2.5.1/dist/jspdf.umd.min.js');if(!window.jspdf.jsPDF.API.autoTable)await lib(B+'jspdf-autotable@3.5.31/dist/jspdf.plugin.autotable.min.js');
  const doc=new window.jspdf.jsPDF({orientation:'landscape',format:'a3'}),ds=days(),body=[],rgb=h=>[0,2,4].map(k=>parseInt(h.substr(k,2),16));let dx=0;
  for(const[g,ps]of groups()){body.push([{content:g,colSpan:ds.length+3,styles:{fontStyle:'bold',halign:'left',fillColor:[230,237,235]}}]);
    for(const p of ps){const s=stats(p);body.push([{content:short(p),styles:{halign:'left'}},...ds.map(d=>{const l=its(p.id,d),c=l.map(y=>XC[y.a]).find(Boolean),st={};if(c)st.fillColor=rgb(c);else if(isWE(d))st.fillColor=[238,242,240];if(l.some(y=>y.a==='PACES')){st.textColor=[0,118,10];st.fontStyle='bold'}if(cell(p.id,d)?.off in ABS)st.textColor=[173,30,58];if(dupl(p.id,d)){dx=1;st.fillColor=rgb(DXC);st.textColor=[255,255,255];st.fontStyle='bold'}return{content:(cell(p.id,d)?.off?[cell(p.id,d).off]:[]).concat(l.map(i=>i.c+(i.a==='MEDCIR'?' MC':'')),cell(p.id,d)?.fi?['Fi']:[]).join('\n'),styles:st}}),hh(s.h),p.r?.fs?'fixo':(sg(s.bm)||'0h').replace('−','-'),p.r?.fs?'':(sg(s.b)||'0h').replace('−','-')])}}
  doc.setFontSize(15);doc.text('Horário de '+MONTHS[S.m]+' de '+S.y+' (simulação)',10,11);
  doc.autoTable({startY:15,margin:{left:8,right:8,top:12,bottom:10},head:[['Nome',...ds.map((d,i)=>`${i+1}\n${isHoliday(T(d))?'fer':WD[wday(T(d))]}`),'Horas','Saldo\nmês','Saldo\nfinal']],body,theme:'grid',styles:{fontSize:6.5,cellPadding:.8,halign:'center',valign:'middle',textColor:[0,0,0],lineColor:[190,200,196],lineWidth:.1},headStyles:{fillColor:[11,79,73],textColor:[255,255,255]},columnStyles:{0:{cellWidth:32}},rowPageBreak:'avoid'});
  doc.setFontSize(8);doc.text('Cores: castanho Hemodinâmica, laranja prevenção, vermelho Recobro, rosa Médico-Cirúrgica (MC), azul CIC, lilás Reabilitação, amarelo Ensinos, letra verde Paces, sem cor UCIC ou Internamento.'+(dx?' Roxo: em duplicado, falta um colega.':''),8,doc.internal.pageSize.height-5);
  await saveFile(fn()+'.pdf',doc.output('arraybuffer'),'application/pdf')}catch(e){console.error(e);toast('Não consegui criar o PDF: '+e.message)}}
const copy=(t,m)=>navigator.clipboard.writeText(t).then(()=>toast(m),()=>toast('O navegador não deixou copiar.'));
function migrate(o){if(o.v===1){const n=fresh();o.v=2;Object.assign(o,{req:{},seq:n.seq,hdAuto:0,prof:null});for(const k of['PACES','ENSINOS'])o.need[k]=n.need[k];for(const p of o.people){p.pat=[];p.rot=p.posts.HEMO?0:1;p.anchor=null}
    for(const s of o.sc)for(const id in s.cells)for(const d in s.cells[id])for(const i of s.cells[id][d].i||[])if(TIMES[i.c]&&i.c!=='TN1')[i.s,i.e]=TIMES[i.c]}return o}
function restore(t){try{const o=migrate(JSON.parse(t));if(o.v!==2||!Array.isArray(o.people)||!Array.isArray(o.sc)||!o.sc[o.cur]||!o.need)throw 0;S=o;undo=[];redo=[];save();tab='hor';render();toast('Cópia de segurança aberta.')}catch(e){toast('Este texto não é uma cópia de segurança válida.')}}
const rst=t=>ask('Abrir a cópia de segurança?',web()?'O que está guardado online é substituído, para todos.':'O que está neste aparelho é substituído.','Abrir',()=>restore(t));

/* ======================= Exemplo ======================= */
async function demo(){
  S=fresh();S.demo=1;const N='Alda Brito|Bento Couto|Célia Dinis|Dário Esteves|Elsa Faria|Fábio Guerra|Gilda Horta|Hugo Ivo|Inês Jardim|Jaime Lobo|Lara Maia|Mário Nave|Nélia Orta|Olga Paiva|Paulo Quintas|Rosa Sá|Saul Tomé|Teresa Uva|Ulisses Vaz|Vera Xavier|Zita Abreu|Abel Barros|Branca Cruz|César Dias|Dina Elias|Eva Freire|Filipe Gama|Graça Henriques|Ilda Jorge|Joel Lima|Laura Moura|Miguel Neto|Noémia Pires|Óscar Ramos|Palmira Seixas|Rui Teles|Sara Vale|Tito Alves|Útia Borges|Xana Campos'.replace('Útia','Úrsula').split('|').slice(0,36);
  N.forEach((name,i)=>{const po=i<7?{HEMO:1,PREV:1,RECOBRO:1,UCIC:1,...(i<3?{MEDCIR:1}:{})}:i<13?{MEDCIR:1,UCIC:1,PACES:1}:i<20?{UCIC:1}:i<23?{REAB:1,ENSINOS:1,UCIC:4,CIC:1}:{INT:1};
    S.people.push({id:'ex'+i,name,home:i<23?'UCIC':'INT',label:i<7?'Hemodinâmica':i<20?'UCIC':i<23?'Reabilitação e CIC':'Internamento',week:35,posts:po,pat:[],anchor:i===8?days()[3]:null,rot:i<7||(i>19&&i<23)?0:i===8?2:1,r:i===24?{noN:1}:i===30?{noM:1}:{}})});S.hdAuto=1;
  const d=days();[[9,4,10],[19,11,17],[27,2,9],[34,18,28],[14,20,24]].forEach(([p,a,b])=>{for(let x=a;x<=b;x++)setCell('ex'+p,d[x],{off:'L'})});
  await autofill(900,()=>{});for(let x=12;x<15;x++)setCell('ex28',d[x],{off:'A'});setReq('ex12',d[21],{no:'MTN',n:'Aniversário'});relabel();
}

/* ======================= Eventos ======================= */
let busy=false,dirty=false,touched=new Set();
const hasAu=()=>S.people.some(p=>days().some(d=>its(p.id,d).some(i=>i.au)));
let AVOID=new Set(),PR=null; // PR: pedido em análise e as propostas já vistas
const shifts=()=>new Map(S.people.flatMap(p=>days().map(d=>[p.id+'|'+d,its(p.id,d).map(i=>i.c+' '+AREA[i.a]).join(' + ')])));
const putBack=u=>{[S.sc,S.cur,S.needDay,S.req,S.hol,S.hdx,S.hdb]=JSON.parse(u)};
async function tryOne(){putBack(PR.u);const no=await autofill(2500,()=>{},PR.tc),ch=[...shifts()].filter(([k,v])=>PR.a.get(k)!==v).map(([k,v])=>{const[id,d]=k.split('|');return{id,d:+d,a:PR.a.get(k),b:v}}).sort((x,y)=>x.d-y.d);
  return{no,ch,g:days().flatMap(gapsOf).filter(g=>g.a!=='HEMO'&&g.a!=='PREV'),c:JSON.stringify(cells()),k:ch.map(x=>x.id+x.d+x.b).sort().join()}}
function showProp(k){PR.k=k;const x=PR.l[k];S.sc[S.cur].cells=JSON.parse(x.c);save();render();
  open(()=>{const n=x.ch.length;return head(n?`${PR.l.length>1?`Proposta ${k+1}: `:''}${n} ${n>1?'turnos ajustados':'turno ajustado'}`:'Não mudei turnos','O resto do mês ficou igual.')+(n?`<ul class="li">${x.ch.map(c=>`<li><span><b>${esc(short(person(c.id)))}</b>, ${dl(c.d)}<br><span class="mut">${c.a||'folga'} → ${c.b||'folga'}</span></span></li>`).join('')}</ul>`:'')+
    x.no.map(([id,d,m])=>`<p class="warn">Pedido de ${esc(short(person(id)))}, ${dl(d)}: não foi cumprido, ${m}.</p>`).join('')+(x.g.length?`<p class="bad">Ficam por cobrir: ${x.g.map(x=>`${AREA[x.a]}, ${PARTN[x.k]} de ${dl(x.d)}`).join('; ')}.</p>`:'')+(n?`<div class="row"><button class="pri" id="cl2">Aceitar</button>${k?'<button id="pprev">Proposta anterior</button>':''}<button id="pnext" ${PR.fim&&k===PR.l.length-1?'disabled':''}>${PR.fim&&k===PR.l.length-1?'Não há mais propostas':k<PR.l.length-1?'Proposta seguinte':'Outra proposta'}</button><button id="sundo">Deixar como estava</button></div>`:'')})}
async function otherProp(){if(!PR)return;if(PR.k<PR.l.length-1)return showProp(PR.k+1);busy=true;const b=$('#pnext');if(b){b.disabled=true;b.textContent='À procura…'}await wait();
  const f=PR.l[0],seen=new Set(PR.l.map(x=>x.k));let r=null;AVOID=new Set();for(const x of PR.l)for(const c of x.ch)if(c.b&&!PR.tc.has(c.id+'|'+c.d))AVOID.add(c.id+'|'+c.d);
  try{for(let n=0,t=performance.now();n<12&&!r&&performance.now()-t<4000;n++){const x=await tryOne();if(!seen.has(x.k)&&x.g.length<=f.g.length&&x.no.length<=f.no.length)r=x}}catch(e){console.error(e)}
  AVOID=new Set();busy=false;if(r)PR.l.push(r);else{PR.fim=1;toast('Não há outra troca sem quebrar regras ou deixar turnos por cobrir.')}showProp(PR.l.length-1)}
async function softRun(){dirty=false;const tc=touched;touched=new Set();if(busy||!hasAu())return;busy=true;const u=snap();PR={u,tc,a:shifts(),l:[],k:0};toast('A ajustar o horário…');await wait();
  let x;try{x=await tryOne()}catch(e){console.error(e);putBack(u);busy=false;render();toast('Não consegui ajustar: '+e.message);return}
  busy=false;if(x.ch.length){undo.push(u);redo=[]}if(!x.ch.length&&!x.no.length&&!x.g.length){save();render();toast('Guardado. O horário já o respeita, não foi preciso mudar nada.');return}
  PR.l=[x];showProp(0)}
$('#dlg').addEventListener('close',()=>{if(dirty)softRun()});
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b){if(e.target===dlg)dlg.close();return}const v=b.dataset,i=b.id;
  if(busy)return;
  if(v.t){tab=v.t;render();scrollTo(0,0)}
  else if(v.rp){rp=!rp;try{localStorage.setItem('simhorario.postos',rp?'1':'0')}catch(e){}render()}
  else if(v.hm){hm_=v.hm;render()}
  else if(v.hc){const[p,d]=v.hc.split('|');change(()=>hdTap(p,+d))}
  else if(v.x)edX(+v.x);
  else if(v.xs){const x=ed.l[v.xs],y=x.l[+$('#xs'+v.xs).value],run=ed.run;if(web()&&on&&trOk&&eqOk){dlg.close();return trDireta({de:run.id,para:x.q.id,da:run.ds,por:y})}change(()=>{if(run.c)for(const d of run.ds){setHD(run.id,d,[]);delete S.hdb[d]}for(const d of y){setHD(x.q.id,d,[]);setHD(run.id,d,hdDay(d));if(S.hdb[d]===x.q.id)delete S.hdb[d]}for(const d of run.ds)setHD(x.q.id,d,hdDay(d))});dlg.close();toast(`${short(x.q)} faz ${rng(run.ds)}; ${short(person(run.id))} faz ${rng(y)}.`)}
  else if(i==='hdgo')applyHD();
  else if(v.carn){const[d,x]=v.carn.split('|');change(()=>{setHol(+d,+x);(S.carn??={})[d]=1});toast(+x?'Fica como feriado.':'Fica como dia útil. Preencha de novo para cobrir os postos desse dia.')}
  else if(v.em){const[id,d,n]=v.em.split('|'),p=person(id),c=cell(id,+d);change(()=>setCell(id,+d,{...c,i:c.i.map((x,k)=>{if(k!==+n)return x;const{au,em,...y}=x,to=outro[x.a];return{...y,a:to,...(p.posts[to]?{}:{em:1})}})}));again();toast(`${short(p)} fica em ${AREA[its(id,+d)[+n].a]} neste dia.`)}
  else if(v.hol){const d=+v.hol;change(()=>{setHol(d,isHoliday(T(d))?0:1);(S.carn??={})[d]=1});again()}
  else if(v.rqd){const[p,d]=v.rqd.split('|');change(()=>setReq(p,+d,null))}
  else if(i==='rqgo'){const id=$('#rp').value;pickDay(id)}
  else if(v.bk){const[id,x]=v.bk.split('|'),o=cell(id,days()[0]-1).off;change(()=>{(S.back??={})[days()[0]+'|'+id]=+x;if(+x)for(const d of days())if(cell(id,d)?.off===o)setCell(id,d,null)})}
  else if(v.fx){change(()=>{delete its(ed.id,ed.d)[v.fx].au});again()}
  else if(i==='sundo'){dlg.close();if(PR){travel(undo,redo);PR=null;toast('O horário voltou ao que estava. O pedido continua marcado.')}}
  else if(i==='pnext')await otherProp();else if(i==='pprev'){if(PR)showProp(PR.k-1)}
  else if(v.qn||v.qp){dirty=true;touched.add(ed.id+'|'+ed.d);const q={...req(ed.id,ed.d)};if(v.qp){q.pr=q.pr===v.qp?undefined:v.qp;if(q.no==='MTN')q.no=undefined}else if(v.qn==='MTN'){q.no=q.no==='MTN'?undefined:'MTN';q.pr=undefined}else{const s=new Set(q.no==='MTN'?'':q.no||'');s.has(v.qn)?s.delete(v.qn):s.add(v.qn);q.no=[...'MTN'].filter(k=>s.has(k)).join('')||undefined}
    change(()=>setReq(ed.id,ed.d,q));again()}
  else if(i==='pd'){dlg.close();pdfOut()}
  else if(i==='rod')rodaPoe();
  else if(i==='pm'||i==='nm'){const x=S.y*12+S.m+(i==='nm'?1:-1);S.y=Math.floor(x/12);S.m=x%12;save();render()}
  else if(i==='cl'||i==='cl2')dlg.close();
  else if(v.go==='rev')edRev();
  else if(v.go==='avi'){tab='avi';render()}
  else if(v.go==='gaps'){const x=IDX.gp.find((g,i)=>g.length&&soma(g)>soma(ajudas(days()[i])))||IDX.gp.find(g=>g.length);x?edDay(x[0].d):toast('Não há turnos por cobrir.')}
  else if(v.day)edDay(+v.day);
  else if(v.c){const[p,d]=v.c.split('|');edCell(p,+d)}
  else if(v.p)simples()?pickDay(v.p):edPerson(v.p);
  else if(v.who){const[d,a,k]=v.who.split('|');edWho(+d,a,+k)}
  else if(v.pick){const[n,d]=v.pick.split('|'),x=ed.c[n];change(()=>addIt(x.p.id,+d,x.it));toast(`${short(x.p)} fica com ${x.it.c} em ${dl(+d)}.`);edDay(+d)}
  else if(v.okd){const[d,a,k]=v.okd.split('|');change(()=>{const n=[...need(+d,a)];n[k]=have(+d,a,+k);(S.needDay[d]??={})[a]=n});again();toast('Fica assim neste dia. Pode anular.')}
  else if(v.nd){const[d,a,k,s]=v.nd.split('|');ed.nec=+d;change(()=>{const n=[...need(+d,a)];n[k]=Math.max(0,n[k]+ +s);(S.needDay[d]??={})[a]=n});again()}
  else if(v.rm){const it=its(ed.id,ed.d)[v.rm];change(()=>rmIt(ed.id,ed.d,it));again()}
  else if(v.ea){if(v.ea==='+')ed.all=1;else{ed.a=v.ea;ed.more=0}again()}
  else if(v.more){ed.more=1;again()}
  else if(v.ec){change(()=>addIt(ed.id,ed.d,mk(v.ec,ed.a)));again()}
  else if('off'in v){dirty=dirty||!!v.off;let n=0;const o=v.off;change(()=>{for(let d=ed.d;d<=ed.to;d++){n+=its(ed.id,d).length;setCell(ed.id,d,!o?null:o==='Fi'?{fi:1,i:its(ed.id,d)}:{off:o})}});again();if(n&&o!=='Fi')toast(`${n} ${n>1?'turnos retirados':'turno retirado'}. Veja a linha "Por cobrir".`)}
  else if(v.po){const[a,x]=v.po.split('|'),p=person(ed.id);if(+x)p.posts[a]=+x;else delete p.posts[a];save();render();again()}
  else if(v.delp){const id=ed.id,p=person(id);ask(`Retirar ${esc(short(p))}?`,'Os turnos desta pessoa ficam por cobrir em todos os cenários.','Retirar',()=>{S.people=S.people.filter(x=>x!==p);S.sc.forEach(s=>delete s.cells[id]);undo=[];redo=[];save();render()})}
  else if(i==='addp'){const id='n'+Date.now();S.people.push({id,name:'Nova pessoa',label:'Adicionados',home:'INT',week:35,posts:{INT:1},r:{},pat:[],rot:1,anchor:null});save();render();edPerson(id)}
  else if(i==='un')travel(undo,redo);else if(i==='re')travel(redo,undo);
  else if(i==='dup')change(()=>{let k=0;const nm=()=>'Cenário '+String.fromCharCode(65+k);while(S.sc.some(s=>s.n===nm()))k++;S.sc.push({n:nm(),cells:JSON.parse(JSON.stringify(cells()))});S.cur=S.sc.length-1;toast(nm()+' criado. As mudanças não afetam o outro.')});
  else if(i==='dels')change(()=>{S.sc.splice(S.cur,1);S.cur=Math.max(0,S.cur-1)});
  else if(i==='nreset'){S.need=JSON.parse(JSON.stringify(NEED0));save();render()}
  else if(i==='auto'&&!S.demo&&!v.go&&hasAu())ask('Refazer o mês todo?','Os turnos postos à mão ou vindos do PDF não mudam. Os que a app pôs vão mudar quase todos. Para cumprir só um pedido ou uma ausência, basta marcá-lo no dia da pessoa: a app ajusta sozinha.','Refazer tudo',()=>{const x=$('#auto');x.dataset.go=1;x.click()});
  else if(i==='auto'){busy=true;const u=snap();b.disabled=true;b.textContent='A preencher… 0%';tab='hor';
    try{await autofill(8000,p=>b.textContent=`A preencher… ${Math.round(p*100)}%`);undo.push(u);redo=[];S.touched=1;save()}catch(x){console.error(x);[S.sc,S.cur,S.needDay,S.req,S.hol,S.hdx,S.hdb]=JSON.parse(u);toast('Não consegui preencher: '+x.message)}
    busy=false;render();const l=IDX.gp.flat(),q=f=>l.filter(f).reduce((s,g)=>s+g.n,0),h=q(g=>g.a==='HEMO'||g.a==='PREV'),n=q(()=>1)-h;toast((n?`Preenchido. Por cobrir para não quebrar regras: ${n}.`:'Preenchido. Os postos estão cobertos.')+(h?` Na escala da Hemodinâmica e prevenções ainda faltam ${h}: ${simples()?'os colegas resolvem nas trocas':'complete no separador Hemodinâmica'}.`:''))}
  else if(i==='rgx')expRules();
  else if(i==='gon')goOnline();
  else if(i==='xl'){dlg.close();excel()}else if(i==='bk')saveFile(fn()+'-copia.json',JSON.stringify(S),'application/json');
  else if(i==='cpb')copy(JSON.stringify(S),'Cópia de segurança copiada.');
  else if(i==='cpt'){dlg.close();const ds=days();copy([['Nome',...ds.map((_,k)=>k+1),'Horas'],...S.people.map(p=>[p.name,...ds.map(d=>plain(cell(p.id,d))),hh(stats(p).h)])].map(r=>r.join('\t')).join('\n'),'Tabela copiada. Cole no Excel.')}
  else if(i==='rgo')rst($('#rtx').value);
  else if(i==='exp')expDlg();
  else if(i==='prt'){dlg.close();tab='hor';render();setTimeout(()=>print(),50)}
  else if(i==='clm'){const pd=S.people.flatMap(p=>days().filter(d=>req(p.id,d)).map(d=>[p.id,d])),vai=t=>{dlg.close();const n=limpaMes(0,t?pd:[]);toast(n?'Mês limpo. Pode anular.':'Não havia nada posto pela app.')};
    open(()=>head('Limpar este mês?')+`<p>Sai tudo o que a app pôs. Ficam a Hemodinâmica, os turnos postos à mão e as férias. Pode anular.</p><div class="row"><button class="pri" id="lm0">Limpar e manter pedidos${pd.length?` (${pd.length})`:''}</button>${pd.length?'<button id="lm1">Limpar também os pedidos</button>':''}</div>`);$('#lm0').onclick=()=>vai(0);if(pd.length)$('#lm1').onclick=()=>vai(1)}
  else if(i==='clt')ask('Apagar também os turnos postos à mão?','Retira todos os turnos e folgas do mês, incluindo os postos à mão e os do PDF. Ficam a Hemodinâmica, as férias e ausências e os pedidos. Pode anular.','Apagar',()=>limpaMes(1));
  else if(i==='wipe')ask('Apagar tudo?','Apaga a equipa e todos os horários guardados neste aparelho. Não se pode anular.','Apagar tudo',async()=>{undo=[];redo=[];await demo();save();tab='hor';render()});
});
document.addEventListener('change',async e=>{const t=e.target,v=t.dataset;
  if(t.id==='pdf'){const f=[...t.files];t.value='';if(f.length)await importFiles(f)}
  else if(t.id==='xhb'){const f=t.files[0];t.value='';if(f)await importHD(f,1)}
  else if(t.id==='xhd'){const f=t.files[0];t.value='';if(f)await importHD(f)}
  else if(t.id==='rgf'){const f=[...t.files];t.value='';if(f.length)await importFiles(f)}
  else if(t.id==='sc'){S.cur=+t.value;save();render()}
  else if(t.id==='eto')ed.to=+t.value;
  else if(t.id==='rst'&&t.files[0])rst(await t.files[0].text());
  else if(v.need){const[a,w,k]=v.need.split('|');S.need[a][w][k]=Math.max(0,Math.min(20,+t.value||0));save();render()}
  else if(v.ru){const p=person(ed.id);(p.r??={})[v.ru]=t.checked?1:0;save();render()}
  else if(t.id==='pn'&&t.value.trim()){person(ed.id).name=t.value.trim();save();render()}
  else if(t.id==='hda'){S.hdAuto=t.checked?1:0;save()}
  else if(t.id==='seq'){S.seq=t.value;S.seq=seqOf().join(', ');save();render()}
  else if(t.id==='qt')change(()=>setReq(ed.id,ed.d,{...req(ed.id,ed.d),n:t.value.trim()}));
  else if(t.id==='ps'){const p=person(ed.id);p.sa=+t.value||0;p.sak=S.y*12+S.m;save();render()}
  else if(t.id==='pr'){person(ed.id).rot=+t.value;save();render();again()}
  else if(t.id==='pa'){person(ed.id).anchor=t.value?Date.parse(t.value)/dayMs:null;save();render()}
  else if(v.pt){const p=person(ed.id);p.pat=(p.pat||[]).filter(x=>x.d!==+v.pt);if(t.value){const[c,a]=t.value.split('|');p.pat.push({d:+v.pt,c,a})}save();render();again()}
  else if(v.pl){const x=person(ed.id).pat.find(x=>x.d===+v.pl);if(t.value==='')delete x.alt;else x.alt=+t.value;save();render()}
  else if(t.id==='pw'){person(ed.id).week=Math.max(0,+t.value||0);save();render()}
});

/* ======================= Guardado online: a mesma informação em todos os aparelhos ======================= */
// um documento "base" (equipa, regras, pedidos) e um por cenário e mês. Só o dono e quem é Editor lhes chega.
const SKEY='simhorario.sync',COL='horario';
let DB=null,remote=null,on=false,sy='',pushing=false,ptm=null,first=null;
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h+'.'+s.length};
const seen=()=>{try{return JSON.parse(localStorage.getItem(SKEY))||{}}catch(e){return{}}},mark=(k,s)=>{const o=seen();o[k]=hash(s);try{localStorage.setItem(SKEY,JSON.stringify(o))}catch(e){}};
const ym=d=>new Date(T(+d)).toISOString().slice(0,7);
const srt=o=>Object.fromEntries(Object.entries(o).sort(([x],[y])=>x<y?-1:1));
function split(){const{sc,y,m,cur,touched,demo,...b}=S,o={base:JSON.stringify({...srt(b),nomes:sc.map(x=>x.n)})};
  sc.forEach((x,n)=>{const t={};for(const id of Object.keys(x.cells).sort())for(const d in x.cells[id])((t[ym(d)]??={})[id]??={})[d]=x.cells[id][d];for(const k in t)o['c'+n+'-'+k]=JSON.stringify(t[k])});
  for(const k of remote?.keys()||[])if(!(k in o))o[k]='{}';return o}
function patch(k,s){const o=JSON.parse(s);if(k==='base'){const{nomes,...b}=o,{sc,y,m,cur}=S;S={...b,y,m,sc:nomes.map((n,i)=>({n,cells:sc[i]?.cells||{}})),cur:Math.min(cur||0,nomes.length-1),touched:1};return}
  const[,n,mo]=k.match(/^c(\d+)-(.+)$/)||[];const c=S.sc[+n]?.cells;if(!c)return;for(const id in c)for(const d in c[id])if(ym(d)===mo)delete c[id][d];for(const id in o)Object.assign(c[id]??={},o[id])}
function say(t){sy=t;const e=$('#sy');if(e)e.textContent=t}
const tem=()=>!S.demo&&(S.people.length||S.prof);
function pushSoon(){if(!on||!tem())return;say('A guardar…');clearTimeout(ptm);ptm=setTimeout(push,900)}
async function push(){if(!on||!tem())return;if(busy||pushing){clearTimeout(ptm);ptm=setTimeout(push,700);return}pushing=true;
  try{const o=split();for(const k in o)if(remote.get(k)!==o[k]){if(DB.tx){const b=remote.get(k)||'{}',r=await DB.tx(COL+'/'+k,c=>c===undefined||c===b?o[k]:JSON.stringify(m3(JSON.parse(b),JSON.parse(o[k]),JSON.parse(c),2)));
      eco(k,r);remote.set(k,r);mark(k,r);if(r!==o[k]){patch(k,JSON.stringify(m3(JSON.parse(o[k]),JSON.parse(split()[k]||'{}'),JSON.parse(r),2)));undo=[];redo=[];PR=null;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}render()}}
    else{await DB.doc(COL+'/'+k).set({j:o[k]});remote.set(k,o[k]);mark(k,o[k])}}say('Guardado online '+new Date().toLocaleTimeString('pt-PT',{hour:'2-digit',minute:'2-digit'}))}
  catch(e){console.error(e);if(['invalid_argument','permission-denied'].includes(e?.code)){on=false;say('Sem permissão para guardar online')}else{say('Sem ligação. Guardado neste aparelho');clearTimeout(ptm);ptm=setTimeout(push,15e3)}}
  pushing=false;merge();if(web())eqSync()}
// junta as alterações de duas pessoas: cada célula fica com quem a mudou
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y),ob=x=>x&&typeof x==='object'&&!Array.isArray(x);
function m3(b,m,t,n){const o={...t};for(const k of new Set([...Object.keys(m),...Object.keys(t),...Object.keys(b)])){if(same(m[k],t[k])||same(m[k],b[k]))continue;if(n&&!same(t[k],b[k])&&ob(m[k])&&ob(t[k]))o[k]=m3(ob(b[k])?b[k]:{},m[k],t[k],n-1);else if(k in m)o[k]=m[k];else delete o[k]}return o}
let last=null;
// a resposta da base de dados pode chegar atrasada, ainda com o valor de antes da nossa gravação: não é uma alteração de outra pessoa
const ecos={};let ecoT=null;
function eco(k,r){const v=remote.get(k);if(v!==undefined&&v!==r)(ecos[k]??=[]).push([v,Date.now()])}
function atraso(k,s){const l=(ecos[k]||[]).filter(x=>Date.now()-x[1]<8e3);ecos[k]=l;if(!l.some(x=>x[0]===s))return false;clearTimeout(ecoT);ecoT=setTimeout(merge,8200);return true}
function merge(){if(!on||!last||pushing)return;if(busy){setTimeout(merge,800);return}const l=[...last].filter(([k,s])=>remote.get(k)!==s&&!atraso(k,s)).sort(([x])=>x==='base'?-1:1);if(!l.length)return;
  const mine=split(),vazio=!S.people.length;let n=0,p=0;for(const[k,s]of l){const a=mine[k]||'{}';if(a!==s){const r=JSON.stringify(m3(JSON.parse(remote.get(k)||'{}'),JSON.parse(a),JSON.parse(s),2));patch(k,r);n++;if(r!==s)p++}remote.set(k,s);mark(k,s)}
  if(n){undo=[];redo=[];PR=null;if(vazio)lastMonth();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}render();if(!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName))again();toast('Horário atualizado com alterações feitas noutro aparelho.')}
  say('Guardado online');if(p)pushSoon();if(web())eqSync()}
// abre no último mês já preparado (a escala anual da Hemodinâmica, sozinha, não conta)
function lastMonth(){if(web())return mesAbre();const c={};for(const id in cells())for(const d in cells()[id])if(cells()[id][d].i?.some(x=>x.a!=='HEMO'&&!isP(x)))c[ym(d)]=(c[ym(d)]||0)+1;const k=Object.keys(c).filter(k=>c[k]>20).sort().pop();if(k){S.y=+k.slice(0,4);S.m=+k.slice(5)-1}}
// primeira resposta da base de dados: decide entre o que está online e o que está neste aparelho
function firstSync(){if(!remote.has('base')){if(web()){on=true;say(tem()?'A guardar…':'Ligado');pushSoon()}else say(S&&!S.demo?'Só neste aparelho':'');return}
  const h=seen(),had=S&&!S.demo&&S.people.length;
  if(!had||!Object.keys(h).length){if(had)try{localStorage.setItem(KEY+'.antes',JSON.stringify(S))}catch(e){}S={...fresh(),sc:[]};patch('base',remote.get('base'));for(const[k,s]of remote)if(k!=='base')patch(k,s);lastMonth();for(const[k,s]of remote)mark(k,s)}
  else{const mine=split();for(const[k,s]of[...remote].sort(([x])=>x==='base'?-1:1))if(mine[k]!==s&&h[k]!==hash(s)){patch(k,s);mark(k,s)}}
  S=migrate(S);on=true;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}undo=[];redo=[];say('Guardado online');const o=split();if(Object.keys(o).some(k=>remote.get(k)!==o[k]))pushSoon();if(web())eqSync()}
function connect(){return new Promise(ok=>{const tm=setTimeout(()=>{say('Sem resposta do guardado online');ok()},1e4);
  (web()?Promise.resolve(window.__nuvem.db):window.claude.use('db')).then(db=>{if(!db){clearTimeout(tm);return ok()}DB=db;
    db.collection(COL).onSnapshot(q=>{if(q.metadata.fromCache)return;const m=new Map(q.docs.map(x=>[x.id,x.data().j]).filter(x=>typeof x[1]==='string'));
      if(!remote){remote=m;last=m;clearTimeout(tm);if(first)first();else ok();return}
      if(q.docs.some(x=>x.metadata.hasPendingWrites))return;last=m;
      if(!on){if(m.has('base')){remote=m;firstSync();render()}return}
      merge()},e=>{console.error(e);clearTimeout(tm);on=false;say('Guardado online indisponível. Fica neste aparelho');if(web()&&e?.code==='permission-denied')ok('nao');else ok()})}).catch(()=>{clearTimeout(tm);ok()})})}
async function goOnline(){if(!DB||!remote){toast('O guardado online não está disponível agora. Abra a app com a sua conta Claude.');return}on=true;await push();if(on)toast('Guardado online. Abre assim em qualquer aparelho.');else toast('Sem permissão. Peça a quem criou a app para o convidar como Editor.');render()}

async function start(h){
  if(web())return gate();
  let o=h?.s;if(!o)try{o=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(o)o=migrate(o);const have=o?.people?.length&&!o.demo||o?.prof;if(have||o?.people?.length)S=o;
  if(have){show();if(inClaude())connect().then(()=>{if(remote&&!on){firstSync();render()}else{first=null;render()}})}
  else{if(inClaude()){$('#main').innerHTML='<p>A abrir o horário…</p>';if(!S)S=fresh();first=null;await connect();if(remote)firstSync()}
    if(!on&&!S?.people?.length)await demo();show();}
  first=()=>{firstSync();render()};
  DL=inClaude()?await window.claude.use('downloads').catch(()=>null):null;if(tab==='def')render();
}
function show(){HOL=S.hol??={};for(const d in S.hol)if(+d===carn(new Date(T(+d)).getUTCFullYear())&&!S.carn?.[d]&&S.hol[d]===0)setHol(+d,1); // versão anterior punha-o como dia útil
  render()}
window.claude?.hot?.snapshot?.(()=>({s:S}));
if(window.claude?.hot?.ready)window.claude.hot.ready(start);else start(window.claude?.hot?.data);
