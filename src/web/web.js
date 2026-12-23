
/* ======================= Entrada com conta (só na versão com endereço próprio) ======================= */
var NV,donos=null,novo=false;
function fora(h){document.body.classList.add('fora');$('#main').innerHTML=h;say('')}
var AE={'auth/invalid-credential':'E-mail ou palavra-passe errados.','auth/wrong-password':'E-mail ou palavra-passe errados.','auth/user-not-found':'E-mail ou palavra-passe errados.','auth/invalid-email':'O e-mail não é válido.','auth/email-already-in-use':'Já existe uma conta com este e-mail. Escolha "Já tenho conta".','auth/weak-password':'A palavra-passe precisa de pelo menos 6 caracteres.','auth/password-does-not-meet-requirements':'A palavra-passe é demasiado simples. Use letras, números e pelo menos 8 caracteres.','auth/too-many-requests':'Muitas tentativas seguidas. Espere uns minutos.','auth/network-request-failed':'Sem ligação à internet.'};
function erro(e){console.error(e);const x=$('#gerr');if(x)x.textContent=AE[e?.code]||'Não foi possível continuar. Tente outra vez.'}
function vLogin(em=''){fora(`<h2>${novo?'Criar conta':'Entrar'}</h2><p>O horário só abre a quem foi autorizado.</p><form id="gf"><label>E-mail<input type="email" id="gem" autocomplete="username" required value="${esc(em)}"></label><label>Palavra-passe<input type="password" id="gpw" autocomplete="${novo?'new-password':'current-password'}" minlength="${novo?8:1}" required></label>${novo?'<p class="sm mut">Pelo menos 8 caracteres.</p>':''}<label class="ck" style="flex-direction:row"><input type="checkbox" id="gk">Manter a sessão neste aparelho</label><p class="sm mut">Num computador partilhado, deixe desligado.</p><p class="bad" id="gerr" role="alert"></p><div class="row"><button class="pri">${novo?'Criar conta':'Entrar'}</button></div></form><div class="row"><button data-g="novo">${novo?'Já tenho conta':'Criar conta'}</button>${novo?'':'<button data-g="reset">Esqueci-me da palavra-passe</button>'}</div>`)}
function gate(){NV=window.__nuvem;
  if(!NV.ready)return fora('<h2>Falta ligar a base de dados</h2><p>Preencha o ficheiro config.js com os dados do projeto Firebase.</p>');
  fora('<p>A abrir…</p>');NV.onUser(u=>entrar(u).catch(erro));
}
function limpar(){for(const k of[KEY,SKEY,KEY+'.antes'])localStorage.removeItem(k)}
async function entrar(u){
  if(!u){if(on||DB){limpar();location.reload();return}limpar();return vLogin()}
  if(!u.emailVerified)return fora(`<h2>Confirme o seu e-mail</h2><p>Enviámos uma mensagem para <b>${esc(u.email)}</b>. Abra-a, toque na ligação e volte aqui. Se não a vir, procure no lixo eletrónico.</p><p class="bad" id="gerr" role="alert"></p><div class="row"><button class="pri" data-g="check">Já confirmei</button><button data-g="resend">Enviar outra vez</button><button data-g="out">Sair</button></div>`);
  if(DB)return;const quem=localStorage.getItem('simhorario.conta');if(quem!==u.uid)limpar();localStorage.setItem('simhorario.conta',u.uid);
  fora('<p>A abrir o horário…</p>');let o=null;try{o=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  S=o&&!o.demo?migrate(o):fresh();first=null;const r=await connect();
  if(r==='nao'){DB=null;remote=null;limpar();return fora(`<h2>Ainda sem acesso</h2><p>A conta <b>${esc(u.email)}</b> está criada, mas falta autorizá-la. Peça a quem gere a app para a juntar em Definições.</p><div class="row"><button class="pri" data-g="again">Tentar outra vez</button><button data-g="out">Sair</button></div>`)}
  first=()=>{firstSync();render()};if(remote)firstSync();
  document.body.classList.remove('fora');show();
  NV.acesso.list().then(l=>{donos=l.sort();if(tab==='def')render()}).catch(()=>{});
}
function vAcc(){const u=NV.user();return`<section><h2>Conta e acesso</h2><p>Entrou como <b>${esc(u?.email||'')}</b>. Cada alteração fica guardada online sozinha.</p>${donos?`<h3>Quem pode abrir e mudar o horário</h3><ul class="li">${donos.map(e=>`<li><span>${esc(e)}</span><button data-gd="${esc(e)}">Retirar acesso</button></li>`).join('')||'<li class="mut">Só a sua conta.</li>'}</ul><form id="ga"><label>Dar acesso a este e-mail<input type="email" id="gae" required autocomplete="off"></label><p class="bad" id="gerr" role="alert"></p><div class="row"><button>Dar acesso</button></div></form><p class="sm mut">Depois envie-lhe o endereço desta página. A pessoa cria a conta com esse e-mail.</p>`:''}<div class="row"><button data-g="out">Sair</button></div></section>`}
document.addEventListener('submit',async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;
  try{if(e.target.id==='gf')await NV[novo?'signUp':'signIn']($('#gem').value.trim().toLowerCase(),$('#gpw').value,$('#gk').checked);
    else if(e.target.id==='ga'){const m=$('#gae').value.trim().toLowerCase();await NV.acesso.add(m);donos=[...new Set([...donos,m])].sort();render();toast(m+' já tem acesso.')}}catch(x){erro(x)}b.disabled=false});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-g],[data-gd]');if(!b)return;const g=b.dataset.g;
  try{if(b.dataset.gd)ask('Retirar acesso?',esc(b.dataset.gd)+' deixa de poder abrir o horário.','Retirar acesso',async()=>{await NV.acesso.del(b.dataset.gd);donos=donos.filter(x=>x!==b.dataset.gd);render()});
    else if(g==='novo'){const m=$('#gem').value;novo=!novo;vLogin(m)}
    else if(g==='reset'){const m=$('#gem').value.trim();if(!m){$('#gerr').textContent='Escreva primeiro o seu e-mail.';return}await NV.reset(m);toast('Se existir conta, segue um e-mail para mudar a palavra-passe.')}
    else if(g==='check'){if(await NV.check())await entrar(NV.user());else $('#gerr').textContent='Ainda não está confirmado.'}
    else if(g==='resend'){await NV.resend();toast('E-mail enviado.')}
    else if(g==='again')location.reload();
    else if(g==='out'){if(on){clearTimeout(ptm);await push();if(!on||/Sem ligação/.test(sy)){toast('Há alterações por guardar. Ligue-se à internet antes de sair.');return}}limpar();await NV.out()}}catch(x){erro(x)}});
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js');
