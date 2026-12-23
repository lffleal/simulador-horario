
/* ======================= Entrada com conta (só na versão com endereço próprio) ======================= */
var NV,donos=null,novo=false,simp=false,verCh=false; // simp: conta da chefia, só vê o horário
function fora(h){document.body.classList.add('fora');$('#main').innerHTML=h;say('')}
var AE={'auth/invalid-credential':'E-mail ou palavra-passe errados.','auth/wrong-password':'E-mail ou palavra-passe errados.','auth/user-not-found':'E-mail ou palavra-passe errados.','auth/invalid-email':'O e-mail não é válido.','auth/email-already-in-use':'Já existe uma conta com este e-mail. Escolha "Já tenho conta".','auth/weak-password':'A palavra-passe precisa de pelo menos 6 caracteres.','auth/password-does-not-meet-requirements':'A palavra-passe é demasiado simples. Use letras, números e pelo menos 8 caracteres.','auth/too-many-requests':'Muitas tentativas seguidas. Espere uns minutos.','auth/network-request-failed':'Sem ligação à internet.'};
function erro(e){console.error(e);const x=$('#gerr');if(x)x.textContent=AE[e?.code]||'Não foi possível continuar. Tente outra vez.'}
function vLogin(em=''){fora(`<h2>${novo?'Criar conta':'Entrar'}</h2><p>${window.__HD?'A escala da Hemodinâmica':'O horário'} só abre a quem foi autorizado.</p><form id="gf"><label>E-mail<input type="email" id="gem" autocomplete="username" required value="${esc(em)}"></label><label>Palavra-passe<input type="password" id="gpw" autocomplete="${novo?'new-password':'current-password'}" minlength="${novo?8:1}" required></label>${novo?'<p class="sm mut">Pelo menos 8 caracteres.</p>':''}<label class="ck" style="flex-direction:row"><input type="checkbox" id="gk">Manter a sessão neste aparelho</label><p class="sm mut">Num computador partilhado, deixe desligado.</p><p class="bad" id="gerr" role="alert"></p><div class="row"><button class="pri">${novo?'Criar conta':'Entrar'}</button></div></form><div class="row"><button data-g="novo">${novo?'Já tenho conta':'Criar conta'}</button>${novo?'':'<button data-g="reset">Esqueci-me da palavra-passe</button>'}</div>`)}
function gate(){NV=window.__nuvem;
  if(!NV.ready)return fora('<h2>Falta ligar a base de dados</h2><p>Preencha o ficheiro config.js com os dados do projeto Firebase.</p>');
  fora('<p>A abrir…</p>');NV.onUser(u=>entrar(u).catch(erro));
}
function limpar(){for(const k of[KEY,SKEY,KEY+'.antes'])localStorage.removeItem(k)}
async function entrar(u){
  if(!u){if(on||DB||EQ){limpar();location.reload();return}limpar();return vLogin()}
  if(!u.emailVerified)return fora(`<h2>Confirme o seu e-mail</h2><p>Enviámos uma mensagem para <b>${esc(u.email)}</b>. Abra-a, toque na ligação e volte aqui. Se não a vir, procure no lixo eletrónico.</p><p class="bad" id="gerr" role="alert"></p><div class="row"><button class="pri" data-g="check">Já confirmei</button><button data-g="resend">Enviar outra vez</button><button data-g="out">Sair</button></div>`);
  if(DB)return;const quem=localStorage.getItem('simhorario.conta');if(quem!==u.uid)limpar();localStorage.setItem('simhorario.conta',u.uid);
  fora('<p>A abrir…</p>');if(EQ?.so)return;const meu=await NV.acesso.meu();if(meu?.papel==='hemo'){limpar();return abrirEq(u,meu.pessoa)}
  simp=!!meu&&meu.papel!=='dono';if(window.__HD&&simp)return location.replace('./'); // a chefia usa o horário
  if(window.__HD&&meu?.pessoa){EQ={eu:meu.pessoa};document.body.classList.add('eqp')}
  if(meu===undefined&&!localStorage.getItem(KEY))return fora('<h2>Sem ligação</h2><p>Não consegui falar com o horário guardado online.</p><div class="row"><button class="pri" data-g="again">Tentar outra vez</button></div>');
  let o=null;try{o=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  S=o&&!o.demo?migrate(o):fresh();first=null;const r=await connect();
  if(r==='nao'){DB=null;remote=null;limpar();return pedir(u)}
  first=()=>{firstSync();render()};if(remote)firstSync();
  document.body.classList.remove('fora');show();versao(1);
  NV.acesso.list().then(l=>{donos=l.sort((a,b)=>a.e<b.e?-1:1);simp=false;render();NV.eq.ouvir('pedidos',l=>{PDS=l;sino();if(!EQ&&!dlg.open&&(tab==='def'||tab==='hor')&&!/INPUT|SELECT/.test(document.activeElement?.tagName))render()},()=>{})}).catch(e=>{if(e?.code==='permission-denied'){simp=true;render()}});eqLiga();
}
// conta criada mas ainda sem perfil: deixa um pedido e espera que o dono escolha
async function pedir(u){let ja=null;try{ja=await NV.pedido.meu()}catch(e){}
  const fim='<button data-g="out">Sair</button></div>';
  if(ja===null)return fora(`<h2>Ainda sem acesso</h2><p>A conta <b>${esc(u.email)}</b> está criada, mas falta autorizá-la. Fale com quem gere a app.</p><div class="row"><button class="pri" data-g="again">Tentar outra vez</button>${fim}`);
  NV.pedido.espera(()=>location.reload());
  if(ja)return fora(`<h2>Pedido enviado</h2><p>Quem gere a app vai autorizar a conta <b>${esc(u.email)}</b>. Quando isso acontecer, a app abre sozinha.</p><div class="row">${fim}`);
  fora(`<h2>Pedir acesso</h2><p>A conta <b>${esc(u.email)}</b> está criada. Falta quem gere a app a autorizar.</p><form id="gp"><label>O seu nome<input id="gpn" maxlength="60" required autocomplete="name"></label><p class="bad" id="gerr" role="alert"></p><div class="row"><button class="pri">Pedir acesso</button></div></form><div class="row">${fim}`)}
// pedidos à espera, só para o dono. O perfil é sempre escolhido por ele
var PDS=[];
const perfis=(x='')=>`<option value="">${x}</option><option value="chefe">Chefe</option><option value="hemo">Hemodinâmica</option>`;
function vPds(){const l=PDS.filter(p=>!p.recusado),hd=S.people.filter(p=>p.posts.HEMO);if(!l.length)return'';return`<section><h2>Pedidos de acesso (${l.length})</h2><ul class="li">${l.map((p,n)=>{const g=guess(p.nome||'',hd)?.id;return`<li style="flex-direction:column;align-items:stretch;gap:8px"><span><b>${esc(p.nome||'')}</b><br><span class="mut">${esc(p.id)}</span></span><select id="pf${n}" data-pf="${n}" aria-label="Perfil de ${esc(p.nome||p.id)}">${perfis('Escolha o perfil')}</select><select id="pq${n}" aria-label="Quem é na escala" hidden><option value="">Quem é na escala?</option>${hd.map(q=>`<option value="${esc(q.id)}" ${q.id===g?'selected':''}>${esc(short(q))}</option>`).join('')}</select><span class="row"><button class="pri" data-pok="${n}">Dar acesso</button><button data-pno="${n}">Recusar</button></span></li>`}).join('')}</ul></section>`}
const pdsAviso=()=>{const n=dono()&&web()?PDS.filter(p=>!p.recusado).length:0;return n?`<div class="demo row sp"><p><b>${n===1?'Há um pedido de acesso':`Há ${n} pedidos de acesso`} à app.</b></p><button class="pri" data-t="def">Ver</button></div>`:''};
// dá acesso com o perfil escolhido; devolve o motivo se não puder
async function darAcesso(m,papel,pessoa){const h=papel==='hemo',x=h?{papel:'hemo',pessoa}:{papel:'chefe'};
  if(!papel)return'Escolha primeiro o perfil.';
  if(m===NV.user().email)return'Esta é a sua conta: já tem acesso a tudo.';
  if(h&&!eqOk)return'Primeiro cole as regras novas no Firebase. Sem elas, esta conta veria o horário todo.';
  if(h&&!pessoa)return'Escolha quem é na escala da Hemodinâmica.';
  if(h&&donos.some(y=>y.e!==m&&y.papel==='hemo'&&y.pessoa===pessoa))return'Já há outra conta com este nome da escala.';
  await NV.acesso.add(m,x);donos=[...donos.filter(y=>y.e!==m),{e:m,...x}].sort((a,b)=>a.e<b.e?-1:1);if(PDS.some(p=>p.id===m))await NV.pedido.del(m);render();toast(m+' já tem acesso.')}
document.addEventListener('change',e=>{const n=e.target.dataset?.pf;if(n!=null)$('#pq'+n).hidden=e.target.value!=='hemo'});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-pok],[data-pno]');if(!b)return;const l=PDS.filter(p=>!p.recusado),n=b.dataset.pok??b.dataset.pno,p=l[n];b.disabled=true;
  try{if(b.dataset.pno!=null){await NV.pedido.recusa(p.id);toast('Pedido recusado.')}else{const r=await darAcesso(p.id,$('#pf'+n).value,$('#pq'+n).value);if(r)toast(r)}}catch(x){console.error(x);toast('Não ficou guardado. Tente outra vez.')}b.disabled=false});
function vAcc(){const u=NV.user(),me=u?.email||'',hd=S.people.filter(p=>p.posts.HEMO),eu=donos?.find(x=>x.e===me)?.pessoa,op=s=>hd.map(p=>`<option value="${esc(p.id)}" ${p.id===s?'selected':''}>${esc(short(p))}</option>`).join('');
  return`<section><h2>Conta e acesso</h2><p>Entrou como <b>${esc(me)}</b>. Cada alteração fica guardada online sozinha.</p>${donos?`<h3>Quem tem acesso</h3><ul class="li">${donos.filter(x=>x.e!==me).map(x=>`<li><span>${esc(x.e)}<br><span class="mut">${x.papel==='hemo'?'Hemodinâmica: '+esc(person(x.pessoa)?short(person(x.pessoa)):'sem nome'):'Chefe'}</span></span><button data-gd="${esc(x.e)}">Retirar acesso</button></li>`).join('')||'<li class="mut">Só a sua conta.</li>'}</ul><p><b>Endereço para a chefe</b><br><span class="sm" style="overflow-wrap:anywhere">${esc(new URL('./',document.baseURI).href)}</span></p><div class="row"><button data-cp="0">Copiar</button></div><p><b>Endereço para a Hemodinâmica</b><br><span class="sm" style="overflow-wrap:anywhere">${esc(urlHD())}</span></p><div class="row"><button data-cp="1">Copiar</button></div><p class="mut">Quem criar conta aparece aqui a pedir acesso, e só entra depois de escolher o perfil.</p><details><summary>Autorizar já um e-mail</summary><form id="ga"><label>Dar acesso a este e-mail<input type="email" id="gae" required autocomplete="off"></label><label>Perfil<select id="gat">${perfis('Escolha o perfil')}</select></label><label id="gapl" hidden>Quem é na escala<select id="gap"><option value="">Escolha o nome</option>${op()}</select></label><p class="bad" id="gerr" role="alert"></p><div class="row"><button>Dar acesso</button></div></form></details><div class="row"><button data-sv="1">Ver como a chefe</button></div>${eqOk?`<label>Na escala da Hemodinâmica, eu sou<select id="geu"><option value="">Não faço parte</option>${op(eu)}</select></label>`:''}`:''}<div class="row"><button data-g="out">Sair</button></div></section>`}
document.addEventListener('change',async e=>{if(e.target.id==='gat')$('#gapl').hidden=e.target.value!=='hemo';
  if(e.target.id==='geu'){const pessoa=e.target.value,me=NV.user().email;try{if(pessoa)await NV.acesso.add(me,{papel:'dono',pessoa});else await NV.acesso.del(me);donos=donos.filter(x=>x.e!==me);if(pessoa)donos.push({e:me,papel:'dono',pessoa});render();toast(pessoa?'As suas trocas estão no separador Hemodinâmica.':'Guardado.')}catch(x){erro(x)}}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-cp]');if(b)try{await navigator.clipboard.writeText(b.dataset.cp==='1'?urlHD():new URL('./',document.baseURI).href);toast('Endereço copiado.')}catch(x){toast('Não consegui copiar. Selecione o endereço à mão.')}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(b){verCh=b.dataset.sv==='1';if(!verCh)tab='def';render();scrollTo(0,0)}});
document.addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{if(e.target.id==='gf')await NV[novo?'signUp':'signIn']($('#gem').value.trim().toLowerCase(),$('#gpw').value,$('#gk').checked);
    else if(e.target.id==='ga'){const m=$('#gae').value.trim().toLowerCase();const r=await darAcesso(m,$('#gat').value,$('#gap').value);if(r)$('#gerr').textContent=r}
    else if(e.target.id==='gp'){await NV.pedido.faz($('#gpn').value.trim());await pedir(NV.user())}}catch(x){erro(x)}b.disabled=false});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-g],[data-gd]');if(!b)return;const g=b.dataset.g;
  try{if(b.dataset.gd)ask('Retirar acesso?',esc(b.dataset.gd)+' deixa de poder abrir a app.','Retirar acesso',async()=>{await NV.acesso.del(b.dataset.gd);donos=donos.filter(x=>x.e!==b.dataset.gd);render()});
    else if(g==='novo'){const m=$('#gem').value;novo=!novo;vLogin(m)}
    else if(g==='reset'){const m=$('#gem').value.trim();if(!m){$('#gerr').textContent='Escreva primeiro o seu e-mail.';return}await NV.reset(m);toast('Se existir conta, segue um e-mail para mudar a palavra-passe.')}
    else if(g==='check'){if(await NV.check())await entrar(NV.user());else $('#gerr').textContent='Ainda não está confirmado.'}
    else if(g==='resend'){await NV.resend();toast('E-mail enviado.')}
    else if(g==='again')location.reload();
    else if(g==='out'){if(on){clearTimeout(ptm);await push();if(!on||/Sem ligação/.test(sy)){toast('Há alterações por guardar. Ligue-se à internet antes de sair.');return}}limpar();await NV.out()}}catch(x){erro(x)}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js');
