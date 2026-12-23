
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
  if(r==='nao'){DB=null;remote=null;limpar();return semLista(u)}
  first=()=>{firstSync();render()};if(remote)firstSync();
  if(window.__HD&&!EQ){EQ={eu:''};document.body.classList.add('eqp')} // dono que ainda não disse quem é
  if(!simp&&/[?&]hem\b/.test(location.search)){tab='hem';history.replaceState(null,'','./')}
  mesAbre();document.body.classList.remove('fora');show();versao(1);
  NV.acesso.list().then(l=>{donos=l.sort((a,b)=>a.e<b.e?-1:1);simp=false;render();}).catch(e=>{if(e?.code==='permission-denied'){simp=true;if(window.__HD)return location.replace('./');render()}});eqLiga();
}
// só entram os e-mails que o dono pôs na lista. Se for acrescentado entretanto, a app abre sozinha
function semLista(u){NV.pedido.espera(()=>location.reload());
  fora(`<h2>Esta conta não tem acesso</h2><p>O e-mail <b>${esc(u.email)}</b> não está na lista de pessoas autorizadas.</p><p>Se devia ter acesso, confirme com quem gere a app se foi este o e-mail indicado.</p><div class="row"><button class="pri" data-g="again">Tentar outra vez</button><button data-g="out">Sair</button></div>`)}
const perfis=(x='')=>`<option value="">${x}</option><option value="chefe">Chefe</option><option value="hemo">Hemodinâmica</option>`;
// dá acesso com o perfil escolhido; devolve o motivo se não puder
async function darAcesso(m,papel,pessoa){const h=papel==='hemo',x=h?{papel:'hemo',pessoa}:{papel:'chefe'};
  if(!papel)return'Escolha primeiro o perfil.';
  if(m===NV.user().email)return'Esta é a sua conta: já tem acesso a tudo.';
  if(h&&!eqOk)return'Primeiro cole as regras novas no Firebase. Sem elas, esta conta veria o horário todo.';
  if(h&&!pessoa)return'Escolha quem é na escala da Hemodinâmica.';
  if(h&&donos.some(y=>y.e!==m&&y.papel==='hemo'&&y.pessoa===pessoa))return'Já há outra conta com este nome da escala.';
  await NV.acesso.add(m,x);donos=[...donos.filter(y=>y.e!==m),{e:m,...x}].sort((a,b)=>a.e<b.e?-1:1);render();toast(m+' já pode entrar.')}
// lista de pessoas num ficheiro: mostra tudo antes de guardar
var LAC=null;
document.addEventListener('change',async e=>{if(e.target.id!=='lac')return;const f=e.target.files[0];e.target.value='';if(!f)return;let o=null;try{o=JSON.parse(await f.text())}catch(x){}
  if(o?.tipo!=='acessos'||!Array.isArray(o.lista))return toast('Este ficheiro não é uma lista de pessoas.');
  LAC=o.lista.map(x=>({e:String(x.e||'').trim().toLowerCase(),papel:x.papel,pessoa:x.pessoa,nome:x.nome})).filter(x=>/^\S+@\S+\.\S+$/.test(x.e)&&(x.papel==='chefe'||x.papel==='hemo'&&person(x.pessoa)));const fora=o.lista.length-LAC.length;
  open(()=>head('Quem pode entrar?','Confirme os e-mails e os perfis')+`<ul class="li">${LAC.map(x=>`<li><span><b>${esc(x.papel==='hemo'?short(person(x.pessoa)):x.nome||'Chefe')}</b><br>${esc(x.e)}<br><span class="mut">${x.papel==='hemo'?'Hemodinâmica':'Chefe'}</span></span></li>`).join('')}</ul>${fora?`<p class="warn">${fora} não se pode acrescentar: falta o perfil, o e-mail ou o nome na escala.</p>`:''}<div class="row"><button class="pri" id="lok">Acrescentar ${LAC.length===1?'uma pessoa':LAC.length+' pessoas'}</button></div>`)});
document.addEventListener('click',async e=>{if(e.target.id!=='lok')return;e.target.disabled=true;const er=[];let n=0;try{for(const x of LAC){const r=await darAcesso(x.e,x.papel,x.pessoa);if(r)er.push(x.e+': '+r);else n++}}catch(x){console.error(x);er.push('Não ficou tudo guardado. Verifique a ligação e carregue a lista outra vez.')}
  open(()=>head(n===1?'Uma pessoa acrescentada':n+' pessoas acrescentadas')+(er.length?`<ul class="li">${er.map(x=>`<li class="bad">${esc(x)}</li>`).join('')}</ul>`:'<p>Já podem criar conta com esses e-mails. Falta enviar-lhes o endereço.</p>'))});
function vAcc(){const u=NV.user(),me=u?.email||'',hd=S.people.filter(p=>p.posts.HEMO),eu=donos?.find(x=>x.e===me)?.pessoa,op=s=>hd.map(p=>`<option value="${esc(p.id)}" ${p.id===s?'selected':''}>${esc(short(p))}</option>`).join('');
  return`<section><h2>Conta e acesso</h2><p>Entrou como <b>${esc(me)}</b>. Cada alteração fica guardada online sozinha.</p>${donos?`<h3>Quem pode entrar</h3><p class="mut">Só entram os e-mails desta lista. Qualquer outra pessoa não vê nada, e a app não o incomoda com isso.</p><ul class="li">${donos.filter(x=>x.e!==me).map(x=>`<li><span>${esc(x.e)}<br><span class="mut">${x.papel==='hemo'?'Hemodinâmica: '+esc(person(x.pessoa)?short(person(x.pessoa)):'sem nome'):'Chefe'}</span></span><button data-gd="${esc(x.e)}">Retirar acesso</button></li>`).join('')||'<li class="mut">Só a sua conta.</li>'}</ul><h3>Acrescentar uma pessoa</h3><form id="ga"><label>E-mail<input type="email" id="gae" required autocomplete="off"></label><label>Perfil<select id="gat">${perfis('Escolha o perfil')}</select></label><label id="gapl" hidden>Quem é na escala<select id="gap"><option value="">Escolha o nome</option>${op()}</select></label><p class="bad" id="gerr" role="alert"></p><div class="row"><button class="pri">Acrescentar</button></div></form><p class="sm mut">Depois envie-lhe o endereço certo. A pessoa cria conta com este mesmo e-mail e uma palavra-passe, confirma na mensagem que recebe e entra logo.</p><div class="row"><label class="file"><input type="file" id="lac" accept=".json">Carregar lista de pessoas</label></div><p><b>Endereço para a chefe</b><br><span class="sm" style="overflow-wrap:anywhere">${esc(new URL('./',document.baseURI).href)}</span></p><div class="row"><button data-cp="0">Copiar</button></div><p><b>Endereço para a Hemodinâmica</b><br><span class="sm" style="overflow-wrap:anywhere">${esc(urlHD())}</span></p><div class="row"><button data-cp="1">Copiar</button></div><div class="row"><button data-sv="1">Ver como a chefe</button></div>${eqOk?`<label>Na escala da Hemodinâmica, eu sou<select id="geu"><option value="">Não faço parte</option>${op(eu)}</select></label>`:''}`:''}<div class="row"><button data-g="out">Sair</button></div></section>`}
document.addEventListener('change',async e=>{if(e.target.id==='gat')$('#gapl').hidden=e.target.value!=='hemo';
  if(e.target.id==='geu'){const pessoa=e.target.value,me=NV.user().email;try{if(pessoa)await NV.acesso.add(me,{papel:'dono',pessoa});else await NV.acesso.del(me);donos=donos.filter(x=>x.e!==me);if(pessoa)donos.push({e:me,papel:'dono',pessoa});if(EQ&&!EQ.adm)EQ.eu=pessoa;render();toast(pessoa&&!EQ?'As suas trocas estão no separador Hemodinâmica.':'Guardado.')}catch(x){erro(x)}}});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-cp]');if(b)try{await navigator.clipboard.writeText(b.dataset.cp==='1'?urlHD():new URL('./',document.baseURI).href);toast('Endereço copiado.')}catch(x){toast('Não consegui copiar. Selecione o endereço à mão.')}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-sv]');if(b){verCh=b.dataset.sv==='1';if(!verCh)tab='def';render();scrollTo(0,0)}});
document.addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{if(e.target.id==='gf')await NV[novo?'signUp':'signIn']($('#gem').value.trim().toLowerCase(),$('#gpw').value,$('#gk').checked);
    else if(e.target.id==='ga'){const m=$('#gae').value.trim().toLowerCase();const r=await darAcesso(m,$('#gat').value,$('#gap').value);if(r)$('#gerr').textContent=r}}catch(x){erro(x)}b.disabled=false});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-g],[data-gd]');if(!b)return;const g=b.dataset.g;
  try{if(b.dataset.gd)ask('Retirar acesso?',esc(b.dataset.gd)+' deixa de poder abrir a app.','Retirar acesso',async()=>{await NV.acesso.del(b.dataset.gd);donos=donos.filter(x=>x.e!==b.dataset.gd);render()});
    else if(g==='novo'){const m=$('#gem').value;novo=!novo;vLogin(m)}
    else if(g==='reset'){const m=$('#gem').value.trim();if(!m){$('#gerr').textContent='Escreva primeiro o seu e-mail.';return}await NV.reset(m);toast('Se existir conta, segue um e-mail para mudar a palavra-passe.')}
    else if(g==='check'){if(await NV.check())await entrar(NV.user());else $('#gerr').textContent='Ainda não está confirmado.'}
    else if(g==='resend'){await NV.resend();toast('E-mail enviado.')}
    else if(g==='again')location.reload();
    else if(g==='out'){if(on){clearTimeout(ptm);await push();if(!on||/Sem ligação/.test(sy)){toast('Há alterações por guardar. Ligue-se à internet antes de sair.');return}}limpar();await NV.out()}}catch(x){erro(x)}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js');
