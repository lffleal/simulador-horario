/* ======================= Equipa da Hemodinâmica: vê só a escala e combina trocas ======================= */
// EQ: ecrã da equipa aberto {eu, so} (so = a conta só tem este acesso). TR: trocas. HR: escalas publicadas, uma por ano
var EQ=null,TR=[],HR=new Map(),eqOk=false,eqt=null,EP=null,trOk=false;
const eqHoje=()=>{const n=new Date();return D(n.getFullYear(),n.getMonth(),n.getDate())};
const cod=l=>l.map(i=>i.c+':'+i.a).join(),itens=s=>s.split(',').map(x=>{const[c,a]=x.split(':');return mk(c,a)});
const nNoite=(E,d)=>Object.values(E.d[d]||{}).filter(s=>itens(s).some(i=>isP(i)&&covers(i,2))).length;
const eDup=(E,d,id)=>E.x[d]===id&&!!E.d[d]?.[id]&&nNoite(E,d)<2;
const trVale=(E,t)=>t.da.every(d=>E.d[d]?.[t.de]&&!E.d[d][t.para])&&t.por.every(d=>E.d[d]?.[t.para]&&!E.d[d][t.de]);
const trFeita=(E,t)=>t.da.every(d=>E.d[d]?.[t.para]&&(!E.d[d][t.de]||E.x[d]===t.de))&&t.por.every(d=>E.d[d]?.[t.de]&&(!E.d[d][t.para]||E.x[d]===t.para));
// [[quem, dia, turno ou '']] que a troca muda. Em duplicado, quem já lá está fica e o colega ocupa o lugar que falta
function trMuda(E,t){const o=[],f=(l,a,b)=>{for(const d of l){if(eDup(E,d,a))o.push([b,d,cod(hdDay(d))]);else{o.push([a,d,'']);o.push([b,d,E.d[d][a]])}}};f(t.da,t.de,t.para);f(t.por,t.para,t.de);return o}
const pousa=(E,l)=>{for(const[id,d,s]of l)if(s)(E.d[d]??={})[id]=s;else delete E.d[d]?.[id]};
const aceites=()=>TR.filter(t=>t.estado==='aceite').sort((a,b)=>a.emR-b.emR||(a.id<b.id?-1:1));

/* ---------- lado do horário completo: aplica as trocas aceites e publica a escala ---------- */
function eDe(n){const c=S.sc[n]?.cells||{},E={n:{},d:{},x:{...S.hdx},hol:{...S.hol},ap:{...S.htr}};
  for(const p of S.people){let tem=!!p.posts.HEMO;for(const d in c[p.id]||{}){const l=(c[p.id][d].i||[]).filter(isHD);if(l.length){(E.d[d]??={})[p.id]=cod(l);tem=true}}if(tem)E.n[p.id]=short(p)}return E}
function aplicar(){const l=aceites().filter(t=>!S.htr?.[t.id]);if(!l.length)return false;S.htr??={};const cur=S.cur,av=[],mal=[],hav=S.hav??={};
  for(const t of l){let r=2;S.sc.forEach((_,n)=>{S.cur=n;const E=eDe(n);if(trVale(E,t)){r=1;for(const[id,d,s]of trMuda(E,t)){const o=cell(id,d)?.off,tin=s?its(id,d).filter(i=>!isHD(i)).map(i=>i.c+' '+AREA[i.a]):[];if(s&&o in ABS&&!cell(id,d).ao)av.push(`${short(person(id))} estava com ${ABS[o].toLowerCase()} ${dl(d)}`);setHD(id,d,s?itens(s):[]);if(s&&n===cur){const p=person(id),q=its(id,d).filter(isHD).flatMap(i=>probe(p,d,i)).find(x=>x[0]===3);if(tin.length)(hav[t.id]??=[]).push([id,d,'tinha '+tin.join(' + ')]);else if(q)(hav[t.id]??=[]).push([id,d,q[1]])}if(S.hdb?.[d]===id&&!s)delete S.hdb[d]}}else if(trFeita(E,t))r=1});S.htr[t.id]=r;if(r===2)mal.push(t)}
  S.cur=cur;undo=[];redo=[];PR=null;relabel();save();render();const n=l.length-mal.length;sino();
  if(simples()&&!l.some(t=>hav[t.id]))return true;
  toast((n?`${n===1?'Uma troca da Hemodinâmica entrou':n+' trocas da Hemodinâmica entraram'} no horário.`:'')+(mal.length?' Uma troca já não era possível.':'')+(av.length?' Atenção: '+av.join('; ')+'.':''));return true}
function publica(){const E=eDe(0),A={};for(const d in E.d){if(!Object.keys(E.d[d]).length)continue;const y=ym(d).slice(0,4);((A[y]??={d:{}}).d)[d]=srt(E.d[d])}
  for(const y of[...HR.keys(),...Object.keys(S.hb||{})])A[y]??={d:{}};
  for(const y in A){const no=o=>srt(Object.fromEntries(Object.entries(o).filter(([d])=>ym(d).startsWith(y)))),j=JSON.stringify({n:srt(E.n),d:srt(A[y].d),x:no(E.x),hol:no(E.hol),ap:srt(E.ap),ano:y,hb:S.hb?.[y],hf:no(S.hf||{}),r:S.prof?.roda&&{equipas:S.prof.roda.equipas,vez:S.prof.roda.vez}});if(HR.get(y)!==j){HR.set(y,j);NV.db.doc('hemo/'+y).set({j,em:Date.now()}).catch(e=>console.warn(e))}}}
function eqSync(){clearTimeout(eqt);eqt=setTimeout(()=>{if(!on||!eqOk||!trOk||!tem())return;if(busy||pushing||dlg.open&&PR)return eqSync();if(!aplicar())publica()},900)}
/* ---------- em que mês se abre ---------- */
// ao abrir de novo: o mês a seguir ao atual. Ao recarregar ou voltar de minimizada: onde estava
const MK='simhorario.mes';
var trPed=new URLSearchParams(location.search).get('troca'),mesNovo=!sessionStorage.getItem(MK+'.t');
function mesAbre(){const x=sessionStorage.getItem(MK);let k=x?+x:0;if(!k){const n=new Date();k=n.getFullYear()*12+n.getMonth()+1}S.y=Math.floor(k/12);S.m=k%12}
const mesGuarda=()=>{try{sessionStorage.setItem(MK,S.y*12+S.m)}catch(e){}};
function irTroca(t){const d=Math.min(...t.da),x=new Date(T(d));S.y=x.getUTCFullYear();S.m=x.getUTCMonth();render();scrollTo(0,0)}
// a primeira vez que as trocas chegam: a do link que se abriu ou, sem link, a que espera resposta
function abreTroca(){if(!EQ||EQ.adm)return;const id=trPed,t=id?TR.find(t=>t.id===id):mesNovo?TR.filter(t=>t.estado==='pedida'&&t.para===EQ.eu).sort((a,b)=>Math.min(...a.da)-Math.min(...b.da))[0]:null;
  if(id){trPed=null;const u=new URL(location.href);u.searchParams.delete('troca');history.replaceState(null,'',u)}mesNovo=false;sessionStorage.setItem(MK+'.t',1);
  if(t){irTroca(t);if(id&&t.estado!=='pedida')toast({aceite:'Esta troca já foi aceite.',recusada:'Esta troca já foi recusada.',cancelada:'Esta proposta foi cancelada.'}[t.estado])}
  else if(id)toast('Não encontrei essa troca.')}
function eqLiga(){let nova=true;NV.eq.ouvir('hemo',l=>{const era=eqOk;eqOk=true;HR=new Map(l.map(x=>[x.id,x.j]));if(EQ||(!era&&tab==='def'))render();if(on)eqSync()},()=>{eqOk=false;if(EQ?.so)semAcesso()});
  NV.eq.ouvir('trocas',l=>{TR=l.map(t=>({...t,da:t.da||[],por:t.por||[]}));trOk=true;if(nova){nova=false;abreTroca()}if(EQ||tab==='hem'){if(!dlg.open)render()}sino();if(on)eqSync()},()=>{trOk=false})}
function semAcesso(){EQ=null;document.body.classList.remove('eqp');fora('<h2>Ainda sem acesso</h2><p>A sua conta deixou de ter acesso. Fale com quem gere a app.</p><div class="row"><button data-g="out">Sair</button></div>')}
function reapl(y){for(const t of TR)if(S.htr?.[t.id]&&[...t.da,...t.por].some(d=>ym(d).startsWith(y+''))){delete S.htr[t.id];delete S.hav?.[t.id]}eqSync()}

/* ---------- ecrã da equipa ---------- */
function eEq(){const E={n:{},d:{},x:{},hol:{},ap:{},mal:{},hb:{},hf:{}};for(const s of HR.values()){const o=JSON.parse(s);for(const k of['n','d','x','hol','ap','hf'])Object.assign(E[k],o[k]);if(o.hb)E.hb[o.ano]=o.hb;if(o.r)E.r=o.r}
  if(EQ?.so)HOL=E.hol;for(const t of aceites()){if(E.ap[t.id]===2)E.mal[t.id]=1;if(E.ap[t.id])continue;if(trVale(E,t))pousa(E,trMuda(E,t));else if(!trFeita(E,t))E.mal[t.id]=1}return E}
function abrirEq(u,eu){S=fresh();mesAbre();EQ={eu,so:1};document.body.classList.remove('fora');document.body.classList.add('eqp');say('');$('#main').innerHTML='<p>A abrir a escala…</p>';eqLiga();versao(1)}
const semana=d=>{const w=wday(T(d));return w===5?[d,d+1,d+2]:w===6?[d-1,d,d+1]:w===0?[d-2,d-1,d]:[d]};
const bloco=(E,id,d)=>{const l=semana(d).filter(x=>E.d[x]?.[id]);return l.some((x,i)=>i&&x!==l[i-1]+1)?[d]:l};
const segue=(E,id,g,p=[])=>g.some(d=>[d-1,d+1].some(x=>!g.includes(x)&&!p.includes(x)&&E.d[x]?.[id]));
const nEq=(E,id)=>esc(E.n[id]||(id[0]==='~'?id.slice(1):'Colega'));
const trTxt=(E,t,eu)=>{const o=t.de===eu?t.para:t.de,dou=t.de===eu?t.da:t.por,faz=t.de===eu?t.por:t.da,v=(q,l)=>l.length?`<b>${q}</b> faz ${rng(l)}`:`<b>${q}</b> não faz nada em troca`;return eu===t.de||eu===t.para?v(nEq(E,o),dou)+'<br>'+v('Eu',faz).replace('Eu</b> faz','Eu</b> faço').replace('Eu</b> não faz','Eu</b> não faço'):v(nEq(E,t.para),t.da)+'<br>'+v(nEq(E,t.de),t.por)};
const trFrase=(E,t)=>t.por.length?`<b>${nEq(E,t.de)}</b> trocou <b>${rng(t.da)}</b> por <b>${rng(t.por)}</b> com <b>${nEq(E,t.para)}</b>`:`<b>${nEq(E,t.de)}</b> passou <b>${rng(t.da)}</b> a <b>${nEq(E,t.para)}</b>`;
const quando=t=>t.emR?new Date(t.emR).toLocaleString('pt-PT',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'agora';
const nomesE=()=>EQ?eEq():{n:Object.fromEntries(S.people.map(p=>[p.id,short(p)])),mal:Object.fromEntries(Object.entries(S.htr||{}).filter(x=>x[1]===2))};
// quem administra: fica escrito nas trocas que regista ou aceita em vez de um colega
const donoId=()=>donos?.find(x=>x.papel==='dono')?.pessoa||null,adm=()=>dono()&&(!EQ||!!EQ.adm);
const quemVal=(E,t)=>{const a=t.val&&t.val!=='admin'?`${nEq(E,t.val)} (administrador)`:'administrador',A=nEq(E,t.de),B=nEq(E,t.para);
  return t.estado==='pedida'?`Proposta por ${A}. À espera de ${B}`:t.estado==='cancelada'?`Cancelada por ${A}`:t.estado==='recusada'?`Proposta por ${A}, recusada por ${t.val?a:B}`:t.em&&t.em===t.emR?`Registada por ${a}`:`Proposta por ${A}, aceite por ${t.val?a:B}`};
const btHist=()=>`<button id="hist">Histórico de trocas${aceites().length?` (${aceites().length})`:''}</button>`;
function edHist(){open(()=>{const E=nomesE(),eu=EQ?.eu,g=adm(),pd=g?TR.filter(t=>t.estado==='pedida'):[],l=TR.filter(t=>t.estado==='aceite'||(eu&&t.estado!=='pedida'&&(t.de===eu||t.para===eu))).sort((a,b)=>b.emR-a.emR);
  return head('Histórico de trocas','A mais recente primeiro')+(pd.length?`<h3>À espera de resposta</h3><ul class="li">${pd.map(t=>`<li style="flex-direction:column;align-items:stretch;gap:8px"><span>${trFrase(E,t).replace('</b> trocou <b>','</b> quer trocar <b>').replace('</b> passou <b>','</b> quer passar <b>')}<br><span class="sm mut">${quemVal(E,t)}</span></span><span class="row"><button class="pri" data-eq="aceite|${esc(t.id)}|h">Validar já</button><button data-eq="recusada|${esc(t.id)}|h">Recusar</button></span></li>`).join('')}</ul><h3>Feitas</h3>`:'')+`<ul class="li">${l.map(t=>`<li><span>${trFrase(E,t)}<br><span class="sm ${E.mal[t.id]?'bad':'mut'}">${quemVal(E,t)}, ${E.mal[t.id]?'mas não entrou: a escala já tinha mudado, ':''}${quando(t)}</span></span></li>`).join('')||'<li class="mut">Ainda não há trocas.</li>'}</ul>`})}
// troca feita diretamente por quem gere a app: fica no mesmo registo e entra pelo mesmo caminho
async function trDireta(t){try{await NV.eq.regista({...t,val:donoId()||'admin'});toast('Troca feita. Está no histórico.')}catch(e){console.error(e);toast('Não ficou guardado. Verifique a ligação e tente outra vez.')}}
document.addEventListener('click',e=>{if(e.target.closest('#hist'))edHist()});
function rEq(){mesGuarda();rEq0();sino()}
function rEq0(){const E=eEq(),eu=EQ.eu,ds=days(),hj=eqHoje();$('#mlabel').textContent=MONTHS[S.m][0].toUpperCase()+MONTHS[S.m].slice(1)+' '+S.y;
  if(!HR.size){$('#main').innerHTML='<p>A escala ainda não está disponível. Aparece aqui logo que o horário seja aberto por quem o gere.</p>'+eqFim();return}
  const pd=TR.filter(t=>t.estado==='pedida'),rec=pd.filter(t=>t.para===eu),env=pd.filter(t=>t.de===eu);
  const dup=Object.keys(E.x).map(Number).filter(d=>d>=hj&&E.x[d]===eu&&eDup(E,d,eu)).sort((a,b)=>a-b).filter((d,i,l)=>l[i-1]!==d-1);
  $('#main').innerHTML=`${EQ.adm?`<div class="demo"><p><b>Está a registar uma troca por ${nEq(E,eu)}.</b> Entra logo na escala e fica escrito que foi o administrador.</p></div>`:''}<h2>${window.__HD?'Escala e trocas':'Hemodinâmica'}</h2><p>${E.n[eu]?`Escala e trocas de <b>${nEq(E,eu)}</b>.`:EQ.so?'A sua conta ainda não está ligada a um nome da escala.':`Quem é na escala? <select id="geu" aria-label="Quem é na escala"><option value="">Escolha o seu nome</option>${S.people.filter(p=>p.posts.HEMO).map(p=>`<option value="${esc(p.id)}">${esc(short(p))}</option>`).join('')}</select>`}</p><div class="row">${btHist()}${btFest()}</div>
  ${rec.map(t=>{const ok=trVale(E,t)&&[...t.da,...t.por].every(d=>d>=hj);return`<div class="demo dxa"><p><b>${nEq(E,t.de)} propõe uma troca</b></p><p>${trTxt(E,t,EQ.adm?0:eu)}</p>${ok?(segue(E,eu,t.da,t.por)?'<p class="warn">Fica com dias seguidos.</p>':''):'<p class="mut">Já não é possível: a escala mudou.</p>'}<div class="row">${ok?`<button class="pri" data-eq="aceite|${esc(t.id)}">Aceitar</button>`:''}<button data-eq="recusada|${esc(t.id)}">Recusar</button></div></div>`}).join('')}
  ${dup.map(d=>`<div class="demo dxa row sp"><p><b>Está em duplicado: ${rng(bloco(E,eu,d).filter(x=>eDup(E,x,eu)))}.</b> Falta um colega nesse dia.</p><button class="pri" data-eqd="${d}">Trocar</button></div>`).slice(0,3).join('')}
  ${env.length?`<h3>À espera de resposta</h3><ul class="li">${env.map(t=>`<li><span>${trTxt(E,t,EQ.adm?0:eu)}</span><button data-eq="cancelada|${esc(t.id)}">Cancelar</button></li>`).join('')}</ul>`:''}
  <h3>Escala do mês</h3><p class="mut">Toque num ${EQ.adm?'dia da linha marcada para registar':'dia seu para propor'} uma troca.</p>${eqGrelha(E,eu,ds,hj)}
  <p class="sm mut">MT9: sala das 8h às 18h. TN11: prevenção das 18h às 8h. MTN: prevenção de 24 h. Roxo: em duplicado, falta um colega.</p>
  ${eqFim()}`;eqRola(ds,hj)}
// a mesma grelha do separador Hemodinâmica; só os dias de quem está a ver se podem tocar
function eqGrelha(E,eu,ds,hj){const tm=Object.keys(E.n).filter(i=>!E.r||E.r.equipas.flat().includes(i)||ds.some(d=>E.d[d]?.[i])).sort((x,y)=>E.n[x].localeCompare(E.n[y])).map(id=>({id})),sala=d=>Object.values(E.d[d]||{}).filter(s=>itens(s).some(i=>i.a==='HEMO'&&covers(i,0))).length;
  return`<div class="gw eql" style="max-height:none"><table class="g"><thead><tr><th class="n">Dia</th>${ds.map(d=>`<th class="${isWE(d)?'we':''}${d===hj?' hj':''}"><b>${d-ds[0]+1}</b><br>${isHoliday(T(d))?'fer.':WD[wday(T(d))]}</th>`).join('')}</tr></thead><tbody>
  ${gruposHD(tm,E.r).map(([t,l])=>(t?`<tr class="grp"><td colspan="${ds.length+1}"><span>${t}</span></td></tr>`:'')+l.map(({id})=>`<tr class="${id===eu?'eu':''}"><th class="n">${nEq(E,id)}</th>${ds.map(d=>{const s=E.d[d]?.[id],h=s?itens(s).map(chip).join(''):'';return`<td class="${isWE(d)?'we':''}${eDup(E,d,id)?' dx':''}">${s&&id===eu&&d>=hj?`<button data-eqd="${d}" aria-label="Trocar ${dl(d)}">${h}</button>`:`<span class="cx">${h}</span>`}</td>`}).join('')}</tr>`).join('')).join('')}
  <tr><th class="n">Na sala / prev.</th>${ds.map(d=>{const s=sala(d),n=nNoite(E,d),w=isWE(d);return`<td class="${n<2||!w&&s<2?'gap':''}">${w?'':s+'/'}${n}</td>`}).join('')}</tr></tbody></table></div>`}
// ao abrir o mês atual, mostra logo o dia de hoje; ao redesenhar, fica onde estava
let eqR=['',0];
function eqRola(ds,hj){const g=$('.eql');if(!g)return;const k=ds[0]+'|'+EQ.eu,w=g.querySelector('.n').offsetWidth;g.onscroll=()=>{eqR=[k,g.scrollLeft]};const t=g.querySelectorAll('thead th')[hj-ds[0]+1];g.scrollLeft=eqR[0]===k?eqR[1]:ds.includes(hj)&&t?t.offsetLeft-w:0}
const eqFim=()=>EQ.so?`<section style="margin-top:18px"><p class="mut">Entrou como ${esc(NV.user()?.email||'')}.</p><div class="row"><button data-g="out">Sair</button></div></section>`:EQ.adm?'<div class="row" style="margin-top:18px"><button data-eqx="1">Voltar ao horário completo</button></div>':'<section style="margin-top:18px"><p class="mut">Neste modo, uma troca só entra depois de o colega aceitar. Para registar uma troca que lhe pediram, mude de modo.</p><div class="row"><button data-eqx="1">Mudar para administrador</button></div></section>';
// proposta: dia(s) meus, colega e dia(s) dele em troca
function opcoes(E,eu,da){const hj=eqHoje(),o=[],sig=l=>l.map(d=>+isWE(d)).join(''),so1=da.length===1,sex=wday(T(da[0]))===5;
  for(const q in E.n){if(q===eu||da.some(d=>E.d[d]?.[q]))continue;const l=[],vis=new Set();
    for(let d=Math.max(hj,da[0]-120);d<=da[0]+120;d++){if(!E.d[d]?.[q]||vis.has(d))continue;const b=bloco(E,q,d);let y;if(so1){y=[d];if(b.length>1&&!isWE(d)&&!sex)continue}else{y=b;b.forEach(x=>vis.add(x))}
      if(y[0]<hj||sig(y)!==sig(da)||y.some(x=>E.d[x]?.[eu]))continue;l.push({y,s:segue(E,eu,y,eDup(E,da[0],eu)?[]:da)||segue(E,q,da,y)})}
    l.sort((a,b)=>a.s-b.s||Math.abs(a.y[0]-da[0])-Math.abs(b.y[0]-da[0]));o.push({q,l:l.slice(0,12),k:l.length?l[0].s*1e3+Math.abs(l[0].y[0]-da[0]):1e6})}
  return o.sort((a,b)=>a.k-b.k)}
function edEq(d,todo=true){const E=eEq(),eu=EQ.eu,dup=eDup(E,d,eu),b=bloco(E,eu,d).filter(x=>x>=eqHoje()&&eDup(E,x,eu)===dup),da=todo&&b.length>1?b:[d];EP={d,da,l:opcoes(E,eu,da)};
  open(()=>head(EQ.adm?'Registar uma troca':'Propor uma troca',`${rng(da)}${dup?', em duplicado':''}`)+`${b.length>1?`<div class="row seg"><button data-eqb="1" aria-pressed="${da.length>1}">${rng(b)}</button><button data-eqb="0" aria-pressed="${da.length===1}">Só ${dl(d)}</button></div>`:''}<p>${EQ.adm?`O colega fica com ${dup?'o lugar que falta':'o lugar de '+nEq(E,eu)}. Escolha o que ${nEq(E,eu)} faz em troca. A troca entra logo.`:`${dup?'O colega fica com o lugar que falta e eu continuo nesse dia.':'O colega fica com o meu lugar.'} Escolha o que faço em troca. A troca só entra quando o colega aceitar.`}</p>
  <ul class="li">${EP.l.map((x,n)=>`<li style="flex-direction:column;align-items:stretch;gap:6px"><b>${nEq(E,x.q)}</b><span class="row" style="flex-wrap:nowrap"><select id="ep${n}" style="flex:1;width:auto;min-width:0" aria-label="Em troca, com ${nEq(E,x.q)}">${x.l.map((y,m)=>`<option value="${m}">por ${rng(y.y)}${y.s?' (dias seguidos)':''}</option>`).join('')}<option value="-1">sem nada em troca</option></select><button class="pri" data-eqp="${n}">${EQ.adm?'Registar':'Propor'}</button></span></li>`).join('')||'<li>Não há colegas livres nesse dia.</li>'}</ul>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-eq],[data-eqd],[data-eqb],[data-eqp],[data-eqx],[data-eqo],[data-eqs]');if(!b)return;const v=b.dataset;
  if(v.eqx){if(window.__HD)return location.assign('./?hem');EQ=null;document.body.classList.remove('eqp');return render()}
  if(v.eqo){EQ={eu:v.eqo,...(v.adm?{adm:1}:{})};dlg.close();document.body.classList.add('eqp');render();return scrollTo(0,0)}
  if(v.eqd)return edEq(+v.eqd);if(v.eqb)return edEq(EP.d,v.eqb==='1');
  if(v.eqs){try{await navigator.share({text:v.eqs,url:urlHD()+(v.tid?'?troca='+encodeURIComponent(v.tid):'')})}catch(x){}return}
  b.disabled=true;try{
    if(v.eq){const[s,id,h]=v.eq.split('|'),tr=TR.find(t=>t.id===id),por=adm()&&(h||EQ?.adm)&&s!=='cancelada'&&tr?.para!==donoId();if(s==='aceite'&&!trVale(eEq(),tr))return toast('Já não é possível: a escala mudou.');await NV.eq.muda(id,s,por?donoId()||'admin':0);if(h&&dlg.open)again();toast(s==='aceite'?'Troca feita. A escala já mudou.':s==='recusada'?'Troca recusada.':'Proposta cancelada.')}
    else if(v.eqp){const x=EP.l[+v.eqp],m=+$('#ep'+v.eqp).value,t={de:EQ.eu,para:x.q,da:EP.da,por:m<0?[]:x.l[m].y},E=eEq();
      if(TR.some(o=>o.estado==='pedida'&&o.de===t.de&&o.para===t.para&&same(o.da,t.da)&&same(o.por,t.por)))return toast('Esta proposta já foi enviada.');
      if(EQ.adm){dlg.close();return await trDireta(t)}
      const novaId=(await NV.eq.propor(t)).id;render();const tx=`Propus-te uma troca na Hemodinâmica: ${rng(t.da)}${t.por.length?' por '+rng(t.por):''}. Abre a app para responder.`;
      open(()=>head('Proposta enviada')+`<p>${nEq(E,x.q)} vê a proposta quando abrir a app. A app não envia avisos, por isso convém dizer-lhe.</p>${navigator.share?`<div class="row"><button class="pri" data-eqs="${esc(tx)}" data-tid="${esc(novaId)}">Avisar o colega</button></div>`:''}`)}
  }catch(x){console.error(x);toast(x?.code==='permission-denied'?'Sem permissão para fazer isto.':'Não ficou guardado. Verifique a ligação e tente outra vez.')}finally{b.disabled=false}});
// no separador Hemodinâmica do horário completo
const urlHD=()=>new URL('./hemodinamica/',document.baseURI).href;
function edReg(){open(()=>head('Registar uma troca','De quem é o turno a trocar?')+`<div class="row seg">${S.people.filter(p=>p.posts.HEMO).map(p=>`<button data-eqo="${esc(p.id)}" data-adm="1">${esc(short(p))}</button>`).join('')}</div><p class="mut">Para trocas combinadas fora da app. Entra logo, sem esperar pelo colega.</p>`)}
document.addEventListener('click',e=>{if(e.target.closest('#rgt'))edReg()});
function eqHem(){if(!trOk||!eqOk)return'';const eu=donos?.find(x=>x.papel==='dono')?.pessoa,n=TR.filter(t=>t.estado==='pedida'&&t.para===eu).length;
  return`<div class="row">${btHist()}${btFest()}${eu&&person(eu)?`<button class="${n?'pri':''}" data-eqo="${esc(eu)}">As minhas trocas${n?` (${n} por responder)`:''}</button>`:''}<button id="rgt">Registar troca</button></div>`}

/* ---------- festas e escala base ---------- */
const btFest=()=>'<button id="fest">Festas e escala base</button>';
// o que se fez: o que foi corrigido à mão, ou o que está no horário
const fdados=()=>EQ?eEq():{...nomesE(),d:eDe(0).d,hb:S.hb||{},hf:S.hf||{}};
const feito=(E,d)=>E.hf[d]||(E.d[d]&&Object.keys(E.d[d]).length?Object.keys(E.d[d]):null);
const festas=y=>[['Páscoa',easter(y)/dayMs],['24 de dezembro',D(y,11,24)],['25 de dezembro',D(y,11,25)],['31 de dezembro',D(y,11,31)],['1 de janeiro',D(y+1,0,1)]];
const lista=(E,l)=>l?l.map(i=>nEq(E,i)).sort().join(' e '):'—',igual=(x,y)=>x&&y&&same([...x].sort(),[...y].sort());
let fAno=null;
// anos criados pela roda antes de a base se guardar: a roda dá a mesma escala
function basesRoda(){if(EQ||!dono()||!S.prof?.roda)return;const u=rodaProx();let n=0;for(let y=+S.prof.roda.dia.slice(0,4)+1;y<u;y++)if(!S.hb?.[y]){baseGuarda(y,rodaAno(y).flatMap(x=>x.ids.map(id=>({d:x.d,id}))));n++}if(n){save();eqSync()}}
function edFest(){open(()=>{const E=fdados(),hj=eqHoje(),gere=!EQ&&dono(),an=[...new Set([...Object.keys(E.hb),...Object.keys(E.d).map(d=>ym(d).slice(0,4)),...Object.keys(E.hf).map(d=>ym(d).slice(0,4))])].map(Number).filter(y=>festas(y).some(([,d])=>baseDia(E.hb,d)||feito(E,d))).sort((x,y)=>y-x);if(!an.includes(fAno))fAno=an.includes(S.y)?S.y:an[0];
  const tot={};for(const y of an)festas(y).forEach(([,d],k)=>{if(d<=hj)for(const i of feito(E,d)||[])(tot[i]??=[0,0,0,0,0])[k]++});
  const dif=[];if(fAno)for(let d=D(fAno,0,1);d<D(fAno+1,0,1);d++){const b=baseDia(E.hb,d),f=feito(E,d);if(b&&f&&!igual(b,f))dif.push([d,b,f])}
  return head('Festas e escala base','Hemodinâmica e prevenções')+(an.length?`<div class="row seg">${an.map(y=>`<button data-fa="${y}" aria-pressed="${y===fAno}">${y}</button>`).join('')}</div>
  <ul class="li">${festas(fAno).map(([n,d])=>{const b=baseDia(E.hb,d),f=feito(E,d),dd=b&&f&&!igual(b,f);return`<li><span><b>${n}</b>, ${dl(d)}${n==='1 de janeiro'?' de '+(fAno+1):''}<br><span class="mut">Base: ${lista(E,b)}</span><br><span class="${dd?'nv':''}">${d>hj?'Previsto':'Feito'}: ${f?(dd?`<b>${lista(E,f)}</b>`:lista(E,f)):d>hj?'—':'por registar'}</span></span>${gere?`<button data-fc="${d}">Corrigir</button>`:''}</li>`}).join('')}</ul>
  <h3>Quem já fez, em todos os anos</h3>${Object.keys(tot).length?`<div style="overflow-x:auto"><table class="r"><thead><tr><th>Nome</th><th>Páscoa</th><th>24</th><th>25</th><th>31</th><th>1</th><th>Total</th></tr></thead><tbody>${Object.entries(tot).map(([i,v])=>[i,v,v.reduce((p,q)=>p+q,0)]).sort((x,y)=>y[2]-x[2]).map(([i,v,s])=>`<tr><th>${nEq(E,i)}</th>${v.map(x=>`<td>${x||'–'}</td>`).join('')}<td><b>${s}</b></td></tr>`).join('')}</tbody></table></div>`:'<p class="mut">Ainda não há festas passadas registadas.</p>'}
  <details><summary>Dias de ${fAno} diferentes da base (${dif.length})</summary>${E.hb[fAno]?`<ul class="li">${dif.map(([d,b,f])=>`<li><span><b>${dl(d)}</b><br><span class="mut">Base: ${lista(E,b)}</span><br>${d>hj?'Previsto':'Feito'}: ${lista(E,f)}</span></li>`).join('')||'<li class="mut">Nenhum dia mudou.</li>'}</ul>`:'<p class="mut">Falta a escala base deste ano.</p>'}</details>`:'<p class="mut">Ainda não há nenhuma escala guardada.</p>')+
  (gere?'<h3>Juntar uma escala base</h3><p class="mut">Excel de 2026, 2027 ou de outro ano. Serve só para o histórico: não mexe no horário.</p><div class="row"><label class="file"><input type="file" id="xhb" accept=".xlsx">Escolher o Excel</label></div>':'')})}
// corrigir quem fez um dia
function edFeito(d){const E=fdados(),b=baseDia(E.hb,d),ids=[...new Set([...S.people.filter(p=>p.posts.HEMO).map(p=>p.id),...(b||[]),...(feito(E,d)||[])])];let sel=new Set(feito(E,d)||b||[]);
  const f=()=>head('Quem fez este dia?',dl(d)+' de '+ym(d).slice(0,4))+`<div class="row seg">${ids.map(i=>`<button data-fs="${esc(i)}" aria-pressed="${sel.has(i)}">${nEq(E,i)}</button>`).join('')}</div><p class="sm mut">Só muda o histórico. O horário e as horas ficam como estão.</p><div class="row"><button class="pri" id="fok">Guardar</button>${S.hf?.[d]?'<button id="fno">Voltar ao que está no horário</button>':''}</div>`;
  open(f);$('#sh').onclick=e=>{const s=e.target.closest('[data-fs]')?.dataset.fs;if(s){sel.has(s)?sel.delete(s):sel.add(s);return again()}
    if(e.target.id==='fok'){if(!sel.size)return toast('Escolha pelo menos uma pessoa.');(S.hf??={})[d]=[...sel].sort()}else if(e.target.id==='fno')delete S.hf[d];else return;$('#sh').onclick=null;save();render();edFest()}}
// Excel só para o histórico: quem já não está na equipa fica com o nome do ficheiro
function dlgBase(l){const r=HDF;open(()=>head('Escala base de '+r.y,`${r.on.length} turnos encontrados. Confirme quem é quem.`)+`<ul class="li">${r.rows.map((n,i)=>{const g=guess(n,l);return`<li><b>${esc(n)}</b><select id="hm${i}" aria-label="${esc(n)}"><option value="~">Já não está na equipa</option>${l.map(p=>`<option value="${esc(p.id)}" ${g===p?'selected':''}>${esc(p.name)}</option>`).join('')}</select></li>`}).join('')}</ul><p class="sm mut">Fica só no histórico. O horário não muda.</p><div class="row"><button class="pri" id="hdgo">Guardar escala base</button></div>`)}
function poeBase(){const r=HDF,m=r.rows.map((n,i)=>{const v=$('#hm'+i).value;return v==='~'?'~'+n:v});if(new Set(m).size!==m.length)return toast('A mesma pessoa está escolhida duas vezes.');
  baseGuarda(r.y,r.on.map(o=>({d:o.d,id:m[r.rows.indexOf(o.row)]})));fAno=r.y;save();render();eqSync();edFest();toast(`Escala base de ${r.y} guardada.`)}
document.addEventListener('click',e=>{const b=e.target.closest('#fest,[data-fa],[data-fc]');if(!b)return;if(b.id==='fest'){fAno=null;basesRoda();edFest()}else if(b.dataset.fa){fAno=+b.dataset.fa;again()}else edFeito(+b.dataset.fc)});

/* ---------- campainha: só trocas. As versões novas entram sozinhas ---------- */
var VN=false,VT=null;
const vKey=()=>'simhorario.visto.'+(NV.user()?.uid||''),visto=()=>{let v=+localStorage.getItem(vKey());if(!v){v=Date.now();localStorage.setItem(vKey(),v)}return v};
// lista de novidades: [texto, botão, novo]. As que pedem resposta contam até serem tratadas; as outras só até serem vistas
function novas(desde=visto()){const o=[],meu=(!EQ?.adm&&EQ?.eu)||(dono()?donos?.find(x=>x.papel==='dono')?.pessoa:null),E=EQ?eEq():{n:Object.fromEntries((S?.people||[]).map(p=>[p.id,short(p)]))};
  if(!EQ&&simples()&&!verCh||verCh&&!EQ){for(const t of aceites().reverse())for(const[id,d,m]of S?.hav?.[t.id]||[])if(person(id)&&t.emR>Date.now()-30*864e5)o.push([`<b>Uma troca da Hemodinâmica mexeu no horário.</b><br>${esc(short(person(id)))} passou a fazer Hemodinâmica ${dl(d)}: ${esc(m)}.`,`<button data-c="${esc(id)}|${d}">Ver</button>`,t.emR>desde?1:0]);return o}
  if(meu)for(const t of TR.filter(t=>t.estado==='pedida'&&t.para===meu))o.push([`<b>${nEq(E,t.de)} propõe-lhe uma troca.</b><br>${trTxt(E,t,meu)}`,`<button class="pri" data-sn="t" data-tid="${esc(t.id)}">Responder</button>`,1]);
  const max=Date.now()-14*864e5;for(const t of TR.filter(t=>t.emR>max&&(t.estado==='aceite'||t.estado==='recusada'&&t.de===meu)).sort((a,b)=>b.emR-a.emR).slice(0,15))o.push([`${t.estado==='recusada'?`<b>${nEq(E,t.para)}</b> recusou a sua proposta: `:''}${trFrase(E,t)}<br><span class="sm mut">${quando(t)}</span>`,'',t.emR>desde?1:0]);
  return o}
function sino(){const b=$('#sino');if(!b||!NV?.user?.())return;const n=novas().filter(x=>x[2]).length;b.hidden=simples()&&!n;b.classList.toggle('nov',n>0);b.querySelector('b').textContent=n||'';b.setAttribute('aria-label',n?`Trocas novas: ${n}`:'Sem trocas novas')}
// versão nova: se ninguém está a meio de nada, entra sozinha; senão aparece uma faixa com o botão
async function versao(abrir){try{const r=await fetch('./sw.js?t='+Date.now(),{cache:'no-store'});if(!r.ok)return;const v=(await r.text()).match(/horario-([0-9a-f]{8})/)?.[1];VN=!!(v&&window.__V&&v!==window.__V);const f=$('#vn');if(!VN){f.hidden=true;return}
  if(abrir&&!dlg.open&&!busy&&!pushing&&!undo.length&&!/guardar/.test(sy)&&sessionStorage.getItem('simhorario.v')!==v){sessionStorage.setItem('simhorario.v',v);return location.reload()}f.hidden=false}catch(e){}}
function abreSino(){const d=visto();localStorage.setItem(vKey(),Date.now());const l=()=>novas(d);open(()=>head('Trocas')+`<ul class="li">${l().map(([t,b,n])=>`<li><span class="${n?'nv':''}">${t}</span>${b}</li>`).join('')||'<li class="mut">Sem trocas novas.</li>'}</ul>`);sino()}
document.addEventListener('click',async e=>{if(e.target.closest('#sino'))return abreSino();const b=e.target.closest('[data-sn]');if(!b)return;const k=b.dataset.sn;
  if(k==='v'){b.disabled=true;b.textContent='A atualizar…';if(on){clearTimeout(ptm);await push()}return location.reload()}
  dlg.close();  if(!EQ){const eu=donos?.find(x=>x.papel==='dono')?.pessoa;if(eu){EQ={eu};document.body.classList.add('eqp')}}const tr=TR.find(t=>t.id===b.dataset.tid);if(tr)return irTroca(tr);render();scrollTo(0,0)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)versao(1)});setInterval(()=>versao(),9e5);
