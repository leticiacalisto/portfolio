/* Conta, sincronização e fotos. O app (app.js) conversa com isto como se fosse um banco local. */
(()=>{
const URL_='https://yqshjfzcoyiqikjnukyb.supabase.co',KEY='sb_publishable_lZtSSXAH9bS24H1vpz8iMw_8Wli22uR',CH='myboard-sessao',$=s=>document.querySelector(s),J=JSON.stringify,qs=new URLSearchParams(location.search);
const E=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const ls={g(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},s(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,J(v))}catch(e){}}};
let ses=ls.g(CH),base=null,ouv={},ant={},prontoOk,visto=new Set;const entrou=new Promise(r=>prontoOk=r);
const eu=()=>ses?.uid,fila=()=>ls.g('myboard-fila-'+eu())||[],poeFila=f=>ls.s('myboard-fila-'+eu(),f.length?f:null);

/* rede */
class Falha extends Error{constructor(m,st){super(m);this.st=st}}
async function pede(cam,corpo,tok,met='POST'){let r;try{r=await fetch(URL_+cam,{method:met,headers:{apikey:KEY,'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})},body:corpo?J(corpo):undefined})}catch(e){throw new Falha('rede',0)}const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch(e){}if(!r.ok)throw new Falha(j?.message||j?.msg||j?.error_description||j?.error||'erro',r.status);return j}
const guarda=j=>{ses={uid:j.user.id,mail:j.user.email,t:j.access_token,r:j.refresh_token,ate:Date.now()+(j.expires_in||3600)*1000};ls.s(CH,ses)};
let ren=null;
const renova=()=>ren??=(async()=>{const f=async()=>{const n=ls.g(CH);if(n&&n.r!=ses.r&&n.uid==ses.uid)return void(ses=n);try{guarda(await pede('/auth/v1/token?grant_type=refresh_token',{refresh_token:ses.r}))}catch(e){if([400,401,403].includes(e.st)){ls.s(CH,null);location.reload()}throw e}};try{await(navigator.locks?navigator.locks.request('myboard-renova',f):f())}finally{ren=null}})();
async function rpc(n,a={}){if(Date.now()>ses.ate-60000)await renova();try{return await pede('/rest/v1/rpc/hab_'+n,a,ses.t)}catch(e){if(e.st!=401)throw e;await renova();return pede('/rest/v1/rpc/hab_'+n,a,ses.t)}}

/* o que vem dos outros é limpo antes de entrar na tela */
const obj=x=>x&&typeof x=='object'&&!Array.isArray(x)?x:{},txt=(x,n=80)=>typeof x=='string'?x.slice(0,n):'',num=x=>Number.isFinite(+x)?+x:0,cor=x=>/^#[0-9a-f]{6}$/i.test(x)?x:'#6f86b0',data=x=>/^\d{4}-\d\d-\d\d$/.test(x)?x:'',nomeId=x=>/^[A-Za-z0-9_.-]{1,60}$/.test(x),ico=x=>/^[a-z0-9_]{1,40}$/.test(x)?x:'star',uuid=x=>/^[0-9a-f-]{36}$/.test(x);
const pref=u=>'g'+u.replace(/-/g,'')+'-',deFora=id=>/^g[0-9a-f]{32}-/.test(id);
const dias=x=>{x=obj(x);const r={t:['todos','sem','nsem','mes','nmes','cadax','nporx'].includes(x.t)?x.t:'todos'};if(Array.isArray(x.v))r.v=x.v.map(num).slice(0,31);if(x.n)r.n=num(x.n);if(x.x)r.x=Math.max(1,num(x.x));if(data(x.ini))r.ini=x.ini;return r};
const mapaV=x=>Object.fromEntries(Object.entries(obj(x)).filter(([d,v])=>data(d)&&num(v)>0).map(([d,v])=>[d,num(v)]));
const mapaM=x=>Object.fromEntries(Object.entries(obj(x)).filter(([d])=>data(d)).map(([d,v])=>[d,Object.fromEntries(Object.entries(obj(v)).filter(([k,y])=>nomeId(k)&&y===true))]));
const junta=(a,b)=>{const r={...a};for(const k in b)r[k]=b[k]&&typeof b[k]=='object'&&!Array.isArray(b[k])?junta(obj(r[k]),b[k]):b[k];return r};
const MEU={habitos:['ordem','memoApos','lembOn','lemb','metas','area','arq','lixo','fora','timer','tmodo','som','fimsom','estilo','gesto','graf','ini0'],metas:['ordem','marc','auto','fb','lixo','fora']};
const so=(o,l)=>Object.fromEntries(Object.entries(o).filter(([k])=>l.includes(k)));
const hoje=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};

/* junta o que é meu com o que os grupos mostram */
function monta(){const M={config:{},habitos:{},regs:{},humor:{},estresse:{},vida:{},metas:{}},u=eu();
 for(const[c,i,d]of base.docs)if(M[c])M[c][i]=d;
 for(const o of fila())if(M[o.c]){if(o.x)delete M[o.c][o.i];else M[o.c][o.i]=junta(M[o.c][o.i]||{},o.p)}
 const app=M.config.app=junta({nome:base.eu.nome},M.config.app||{});
 app.amigos=base.gente.map(g=>({id:g.id,nome:txt(g.nome,60),foto:uuid(g.foto)?g.foto:'',amigo:!!g.amigo}));
 const cut={};for(const x of base.cut){const g=app.amigos.find(a=>a.id==x.de);if(!g||!data(x.d))continue;const k=x.k.startsWith(pref(u))?x.k.slice(33+1):deFora(x.k)?x.k:pref(x.de)+x.k;if(nomeId(k)||deFora(k))cut[k+'_eu']={d:x.d,de:g.nome}}app.cutuca={...(app.cutuca||{}),...cut};
 for(const c of['habitos','metas']){for(const i in M[c])if(!deFora(i)){if(c=='habitos')M[c][i]={...M[c][i],amigos:[]};else if(M[c][i].pess)M[c][i]={...M[c][i],pess:[]}}}
 const meus={};
 for(const g of base.grupos){if(!nomeId(g.id))continue;const out=g.pessoas.filter(p=>p!=u&&uuid(p));
  if(g.dono==u){const o=M[g.col][g.id];if(o)M[g.col][g.id]={...o,[g.col=='habitos'?'amigos':'pess']:out};continue}
  const i=pref(g.dono)+g.id,o=so(M[g.col][i]||{},MEU[g.col]),d=obj(g.def);if(o.fora)continue;meus[i]=1;
  if(g.col=='habitos'){const ini=[data(d.ini),data(o.ini0)].filter(Boolean).sort().pop()||hoje();M.habitos[i]={ordem:99,...o,nome:txt(d.nome)||'Hábito',icone:d.icone=='cruz'?'cruz':ico(d.icone),emoji:txt(d.emoji,14),cor:cor(d.cor),tipo:d.tipo=='sair'?'sair':'construir',per:['semana','mes'].includes(d.per)?d.per:'dia',alvo:num(d.alvo),un:txt(d.un,14)||'vez',dias:dias(d.dias),gesto:o.gesto||{r:'concluir',v:num(obj(d.gesto).v)||1,l:true,lv:num(obj(d.gesto).lv)||1},ini,fim:data(d.fim),amigos:out,donoG:g.dono}}
  else{const hab={};for(const[k,x]of Object.entries(obj(d.hab)))if(nomeId(k)&&!obj(x).x){const h=txt(x.h);hab[k]={t:txt(x.t)||'Hábito',pts:num(x.pts),o:num(x.o)};if(h){const l=h.startsWith(pref(u))?h.slice(34):deFora(h)?h:pref(g.dono)+h;hab[k].hq=l}}
   M.metas[i]={ordem:99,...o,nome:txt(d.nome)||'Desafio',cat:'desafio',dur:Math.min(365,Math.max(1,num(d.dur)||1)),ini:data(d.ini)||hoje(),hab,foto:/^b:[0-9a-f-]{36}$/.test(d.foto)?d.foto:'',feita:!!d.feita,pess:out,donoG:g.dono}}}
 for(const i in M.metas){const m=M.metas[i];if(!m.donoG)continue;for(const k in m.hab){const x=m.hab[k];if(x.hq&&meus[x.hq])x.h=x.hq;delete x.hq}}
 for(const i of Object.keys(M.habitos))if(deFora(i)&&!meus[i])delete M.habitos[i];
 for(const i of Object.keys(M.metas))if(deFora(i)&&!meus[i])delete M.metas[i];
 for(const r of base.regs){if(!nomeId(r.h)||!/^\d{4}$/.test(r.ano))continue;const h=(r.dono==u?'':pref(r.dono))+r.h;if(!M.habitos[h])continue;const k=h+'_'+r.ano;M.regs[k]=junta(M.regs[k]||{},{am:{[r.de]:mapaV(r.v)}})}
 for(const r of base.marc){const m=M.metas[(r.dono==u?'':pref(r.dono))+r.m];if(m&&uuid(r.de))m.marc={...(m.marc||{}),[r.de]:junta(mapaM(r.a),mapaM(r.v))}}
 return M}

/* avisa o app só quando algo mudou */
const ord=x=>Array.isArray(x)?x.map(ord):x&&typeof x=='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,ord(x[k])])):x;
function avisa(){if(!base)return;const M=monta();for(const c in ouv){const k=J(ord(M[c]));if(ant[c]===k)continue;ant[c]=k;ouv[c]({metadata:{fromCache:false},docs:Object.entries(M[c]).map(([id,d])=>({id,data:()=>structuredClone(d)}))})}
 for(const i in M.habitos)if(deFora(i)&&!visto.has(i)){visto.add(i);if(!base.docs.some(d=>d[0]=='habitos'&&d[1]==i&&d[2].ini0)&&!fila().some(o=>o.i==i&&o.p?.ini0))muda({c:'habitos',i,p:{ini0:hoje(),ordem:99}})}}

/* fila guardada no aparelho: marcar funciona sem internet e sobe depois */
let nOp=0,subindo=false,tSobe=0,falhou=0;
function limpa(o){if(o.x)return o;const p={...o.p};delete p.am;if(o.c=='config'){delete p.amigos;if(p.nome&&o.i=='app')rpc('meu_nome',{n:p.nome}).catch(()=>{})}
 if(o.c=='habitos'&&!deFora(o.i)&&p.amigos)p.amigos=p.amigos.filter(uuid);if(o.c=='metas'&&!deFora(o.i)&&p.pess)p.pess=p.pess.filter(uuid);
 if(o.c=='metas'&&p.marc)p.marc=so(p.marc,['eu']);if(deFora(o.i)&&MEU[o.c])return{...o,p:so(p,MEU[o.c])};return{...o,p}}
function muda(o){o=limpa(o);if(!o.x&&!Object.keys(o.p).length)return;const f=fila(),u=f.at(-1);if(u&&!u.vai&&!o.x&&!u.x&&u.c==o.c&&u.i==o.i)u.p=junta(u.p,o.p);else f.push({...o,n:Date.now()+'-'+nOp++});poeFila(f);clearTimeout(tSobe);tSobe=setTimeout(sobe,250)}
async function sobe(){if(subindo||!eu()||!base)return;const f=fila().slice(0,200);if(!f.length)return;subindo=true;const ns=new Set(f.map(o=>o.n));poeFila(fila().map(o=>ns.has(o.n)?{...o,vai:1}:o));
 try{await rpc('grava',{ops:f.map(({c,i,p,x})=>x?{c,i,x:true}:{c,i,p})});falhou=0;feitas++;for(const o of f){const k=base.docs.findIndex(d=>d[0]==o.c&&d[1]==o.i);if(o.x){if(k>=0)base.docs.splice(k,1)}else if(k>=0)base.docs[k][2]=junta(base.docs[k][2],o.p);else base.docs.push([o.c,o.i,junta({},o.p)])}poeFila(fila().filter(o=>!ns.has(o.n)));verS='';clearTimeout(tSobe);tSobe=setTimeout(()=>fila().length?sobe():sinc(),fila().length?50:1500)}
 catch(e){if(e.st>=400&&e.st<500&&![401,408,429].includes(e.st)){poeFila(fila().filter(o=>!ns.has(o.n)));recado('Uma mudança não pôde ser salva.')}else{falhou++;if(falhou==1)recado(navigator.onLine===false?'Sem internet. Suas marcações sobem quando ela voltar.':'Salvo no aparelho. Vou enviar de novo em instantes.');tSobe=setTimeout(sobe,Math.min(60000,3000*falhou))}}
 finally{subindo=false}}
const recado=t=>{const e=$('#toast');if(!e)return;e.textContent=t;try{e.hidePopover()}catch(x){}try{e.showPopover()}catch(x){}setTimeout(()=>{try{e.hidePopover()}catch(x){}},3300)};
let verS='',indo=false,feitas=0;
async function sinc(){if(indo||!eu())return;indo=true;const n0=feitas;try{const r=await rpc('sinc',{ver:verS});if(!r.igual&&!subindo&&n0==feitas){base=r;verS=r.ver;ls.s('myboard-base-'+eu(),r)}else if(!r.igual)verS='';avisa()}finally{indo=false}}
const volta=()=>{if(document.hidden||!base)return;fila().length?sobe():sinc().catch(()=>{})};
document.addEventListener('visibilitychange',volta);addEventListener('online',volta);setInterval(volta,45000);

/* fotos: privadas, buscadas com a conta e mostradas daqui */
const fot={},VAZ='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
function foto(id){if(!uuid(id))return VAZ;if(fot[id])return fot[id];fot[id]=VAZ;const poe=d=>{const m=/^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(d||'');if(!m)return;const b=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));fot[id]=URL.createObjectURL(new Blob([b],{type:m[1]}));document.querySelectorAll(`img[data-f="${id}"]`).forEach(x=>x.src=fot[id])};
 (async()=>{const c='caches'in window?await caches.open('myboard-fotos-'+eu()).catch(()=>null):null,k=location.origin+'/_foto/'+id,h=await c?.match(k);if(h)return poe(await h.text());const d=await rpc('foto',{i:id});poe(d);if(d)c?.put(k,new Response(d))})().catch(()=>{delete fot[id]});return fot[id]}
const img=(id,resto='')=>`<img data-f="${E(id)}" src="${foto(id)}" ${resto}>`;
const lerData=b=>new Promise((s,n)=>{const r=new FileReader;r.onload=()=>s(r.result);r.onerror=n;r.readAsDataURL(b)});

/* o que o app usa */
const DB={collection:c=>({onSnapshot(f){ouv[c]=f;delete ant[c];Promise.resolve().then(()=>base&&avisa())}}),doc:k=>{const[c,i]=k.split('/');return{set:async p=>muda({c,i,p}),update:async p=>muda({c,i,p}),delete:async()=>muda(deFora(i)&&c!='regs'?{c,i,p:{fora:true}}:{c,i,x:true})}}};
window.claude={use:async n=>{await entrou;if(n=='db')return DB;if(n=='assets')return{upload:async b=>({id:await rpc('foto_por',{d:await lerData(b)})})};if(n=='downloads')return{save:async({filename,data})=>{const b=data instanceof Blob?data:new Blob([data],{type:filename.endsWith('.ics')?'text/calendar':'application/json'}),F=new File([b],filename,{type:b.type});if(navigator.canShare?.({files:[F]})&&matchMedia('(pointer:coarse)').matches)try{return await navigator.share({files:[F]})}catch(e){if(e.name=='AbortError')return}const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)}};return null}};
/* notificações deste aparelho */
const VAP='BGJE-VgDH2UI5AnwvCGYPq2Yn5fGzXZZpMjiXRufo9gAZOZvNwNP7ySHB-JcU6oYeJvtLO3ZLnEPl9-1basqKA0',b64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const inst=()=>navigator.standalone===true||matchMedia('(display-mode:standalone)').matches,iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1;
const chA=()=>'myboard-av-'+eu(),regS=()=>navigator.serviceWorker.ready,pega=async()=>{const r=await regS();return await r.pushManager.getSubscription()||r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAP)})};
const Av={est:'',async ve(){if(!('serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window))return Av.est=iOS&&!inst()?'instalar':'nao';return Av.est=Notification.permission=='denied'?'negado':Notification.permission=='granted'&&ls.g(chA())?'sim':'pedir'},
 async liga(){const p=await Notification.requestPermission();if(p!='granted'){await Av.ve();return false}await Av.manda(await pega());Av.est='sim';return true},
 async manda(s){const j=s.toJSON();await rpc('aviso_liga',{e:j.endpoint,p:j.keys.p256dh,a:j.keys.auth});ls.s(chA(),j.endpoint)},
 async desliga(){const e=ls.g(chA());ls.s(chA(),null);Av.est='pedir';if(!e)return;try{await rpc('aviso_desliga',{e})}finally{(await(await regS()).pushManager.getSubscription())?.unsubscribe()}},
 async confere(){if(await Av.ve()!='sim')return;const s=await pega();if(s.endpoint!=ls.g(chA()))await Av.manda(s)}};
window.Nuvem={aviso:Av,avisoTeste:()=>rpc('aviso_teste'),ir:/^[a-z]{1,12}$/.test(qs.get('ir')||'')?qs.get('ir'):'',cutuca(h,q){const f=deFora(h),d=f?base.grupos.find(g=>pref(g.dono)+g.id==h)?.dono:eu();if(d)rpc('cutuca',{q,d,h:f?h.slice(34):h}).catch(()=>{})},deFora,foto,img,eu:()=>base.eu,mail:()=>ses.mail,fotos:()=>rpc('fotos_minhas'),fotoData:i=>rpc('foto',{i}),tiraFoto:i=>rpc('foto_tira',{i}),sobeFoto:d=>rpc('foto_por',{d}),
 conecta:async c=>{const n=await rpc('conecta',{cod:c});await sinc();return n},desconecta:async q=>{await rpc('desconecta',{q});await sinc()},trocaCodigo:async()=>{base.eu.codigo=await rpc('troca_codigo')},
 link:()=>location.origin+location.pathname+'?convite='+base.eu.codigo,pessoas:()=>rpc('pessoas'),codigoSenha:q=>rpc('codigo_senha',{q}),semana:d=>rpc('semana_por',{d}),semanaTira:()=>rpc('semana_tira'),urlSemana:k=>URL_+'/functions/v1/habitos-semana/'+k,
 async senha(at,nova){if(!await rpc('confere_senha',{s:at}))throw new Falha('atual',400);await pede('/auth/v1/user',{password:nova},ses.t,'PUT')},
 pendente:()=>fila().length,sobe,async sai(){if(fila().length)await sobe();try{await Av.desliga()}catch(e){}try{await pede('/auth/v1/logout?scope=local',{},ses.t)}catch(e){}limpaLocal();location.replace(location.pathname)},async apaga(){await rpc('apaga_conta');limpaLocal();location.replace(location.pathname)}};
function limpaLocal(){const u=eu();ls.s('myboard-fila-'+u,null);ls.s('myboard-base-'+u,null);ls.s('hab-wid',null);ls.s(CH,null);try{caches.delete('myboard-fotos-'+u)}catch(e){}}

/* entrar e criar conta */
let cap={id:null,t:''};
const capPoe=()=>{const e=$('#ecap');if(!e||!window.turnstile)return;cap.t='';cap.id=turnstile.render(e,{sitekey:'0x4AAAAAAFhPo_gMMg_WBIyE',callback:x=>cap.t=x,'expired-callback':()=>cap.t='','error-callback':()=>cap.t=''})};
const capNovo=()=>{cap.t='';try{if(window.turnstile&&cap.id!=null)turnstile.reset(cap.id)}catch(e){}};
const capCarrega=()=>{if(window.turnstile)return capPoe();if($('#ecs'))return;const s=document.createElement('script');s.id='ecs';s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.onload=()=>{const f=n=>window.turnstile?capPoe():n&&setTimeout(f,150,n-1);f(20)};document.head.append(s)};
const capEspera=async()=>{for(let i=0;i<40&&window.turnstile&&!cap.t;i++)await new Promise(r=>setTimeout(r,200));return cap.t};
const login=async(email,password)=>{const c=await capEspera();try{guarda(await pede('/auth/v1/token?grant_type=password',{email,password,...(c?{gotrue_meta_security:{captcha_token:c}}:{})}))}finally{capNovo()}};
const conv=(qs.get('convite')||'').replace(/[^A-Za-z0-9]/g,'').slice(0,12);
let modo=conv?'criar':'entrar',gen='a';
const cp=(id,t,tipo,ex='')=>`<label class="ecp"><span>${t}</span><input id="${id}" name="${id}" type="${tipo}" required ${ex}></label>`;
const GN=()=>`<div class="ecp"><span>Como prefere ser tratado?</span><div class="egn"><button type="button" data-g="a" aria-pressed="${gen=='a'}">No feminino</button><button type="button" data-g="o" aria-pressed="${gen=='o'}">No masculino</button></div></div>`;
function tela(){let e=$('#entra');if(!e){e=document.createElement('div');e.id='entra';document.body.append(e)}const c=modo=='criar',t=modo=='trocar',j=modo=='juntar';if(j){e.innerHTML=`<div class="ein"><img class="elg" src="rosa-192.png" alt=""><h1>Falta o convite</h1><p>Sua conta entrou, mas ainda não participa deste app.</p><form id="ef" novalidate>${cp('enome','Como podemos te chamar?','text','autocomplete="given-name" maxlength="60"')}${GN()}${cp('econ','Código de convite','text',`autocapitalize="characters" autocomplete="off" maxlength="12" value="${E(conv)}"`)}<p id="er" role="alert"></p><button class="ebt" id="eb">Entrar no app</button></form><button class="elk" data-m="entrar">Usar outra conta</button></div>`;return}
 e.innerHTML=`<div class="ein"><img class="elg" src="rosa-192.png" alt=""><h1>${c?'Crie sua conta':t?'Criar senha nova':'My Board'}</h1><p>${c?'Seus hábitos, metas e notas ficam só com você.':t?'Peça um código para quem te convidou. Ele vale por 1 hora.':'Entre para continuar de onde parou.'}</p>
 <form id="ef" novalidate>${c?cp('enome','Como podemos te chamar?','text','autocomplete="given-name" maxlength="60"')+GN():''}${cp('email','E-mail','email','autocomplete="username" autocapitalize="none" inputmode="email"')}${t?cp('ecod','Código','text','autocapitalize="characters" autocomplete="one-time-code" maxlength="12"'):''}${cp('esenha',c||t?'Crie uma senha':'Senha','password',c||t?'autocomplete="new-password" minlength="8" placeholder="Pelo menos 8 caracteres"':'autocomplete="current-password"')}${c?cp('econ','Código de convite','text',`autocapitalize="characters" autocomplete="off" maxlength="12" value="${E(conv)}"`):''}
 <div id="ecap"></div><p id="er" role="alert"></p><button class="ebt" id="eb">${c?'Criar conta':t?'Salvar e entrar':'Entrar'}</button></form>
 <button class="elk" data-m="${c||t?'entrar':'criar'}">${c||t?'Já tenho conta':'Tenho um convite, criar conta'}</button>${c||t?'':'<button class="elk" data-m="trocar">Esqueci a senha</button>'}</div>`;capCarrega()}
const val=i=>$('#'+i)?.value.trim()||'';
document.addEventListener('click',e=>{const m=e.target.closest('#entra [data-m]'),g=e.target.closest('#entra [data-g]');if(m){const v=val('email');if(modo=='juntar'){ses=null;ls.s(CH,null)}modo=m.dataset.m;tela();$('#email').value=v}if(g){gen=g.dataset.g;document.querySelectorAll('#entra [data-g]').forEach(b=>b.setAttribute('aria-pressed',b==g))}});
document.addEventListener('submit',async e=>{if(e.target.id!='ef')return;e.preventDefault();const er=$('#er'),b=$('#eb'),mail=val('email').toLowerCase(),se=$('#esenha')?.value||'',erro=t=>{er.textContent=t;b.disabled=false};er.textContent='';
 if(modo=='juntar'){const n=val('enome'),cod=val('econ');if(!n)return erro('Diga como podemos te chamar.');if(!cod)return erro('Digite o código de convite.');b.disabled=true;try{const r=await rpc('entra',{cod,n});if(r==null)return erro('Esse convite não vale. Confira com quem te enviou.');return await abre({nome:n,gen})}catch(x){return erro(x.message=='muitas_tentativas'?'Muitas tentativas. Espere 15 minutos.':'Não deu certo agora. Tente de novo.')}}
 if(!/^\S+@\S+\.\S+$/.test(mail))return erro('Confira o e-mail.');if(!se)return erro('Digite a senha.');if(modo!='entrar'&&se.length<8)return erro('A senha precisa ter pelo menos 8 caracteres.');if(modo=='criar'&&!val('enome'))return erro('Diga como podemos te chamar.');if(modo=='criar'&&!val('econ'))return erro('Digite o código de convite.');if(modo=='trocar'&&!val('ecod'))return erro('Digite o código.');b.disabled=true;
 const nova=modo=='criar'?{nome:val('enome'),gen}:null;
 try{if(modo!='entrar'){const r=await pede('/functions/v1/habitos-conta',modo=='criar'?{acao:'criar',nome:nova.nome,email:mail,senha:se,convite:val('econ')}:{acao:'trocar',email:mail,senha:se,codigo:val('ecod')},KEY.startsWith('eyJ')?KEY:null);if(r?.erro)return erro({convite:'Esse convite não vale. Confira com quem te enviou.',existe:'Esse e-mail já tem conta neste site. Toque em Já tenho conta e entre com a mesma senha.',senha:'Escolha uma senha mais forte.',codigo:'Código errado ou vencido. Se você usa o painel, troque a senha por lá.',tentativas:'Muitas tentativas. Espere 15 minutos.'}[r.erro]||'Não deu certo agora. Tente de novo.')}
  await login(mail,se);await abre(nova)}
 catch(x){if(x.message=='sem_conta'){modo='juntar';return tela()}if(/captcha/i.test(x.message))return erro('Confirme que você não é um robô e tente de novo.');erro(x.st==0?'Sem internet. Tente de novo.':x.st==400?'E-mail ou senha incorretos.':x.st==429?'Muitas tentativas. Espere um pouco.':'Não deu certo agora. Tente de novo.')}});
async function abre(nova){try{await sinc()}catch(e){if(e.message=='sem_conta')throw e;base??=ls.g('myboard-base-'+eu());if(!base)throw e}
 if(nova)muda({c:'config',i:'app',p:{nome:nova.nome,gen:nova.gen}});
 if(conv&&!nova&&conv.toUpperCase()!=base.eu.codigo){try{const n=await window.Nuvem.conecta(conv);if(n)setTimeout(()=>recado('Você e '+n+' agora estão conectados'),900)}catch(e){}}
 if(location.search)history.replaceState(null,'',location.pathname);$('#entra')?.remove();navigator.storage?.persist?.().catch?.(()=>{});prontoOk();Av.confere().catch(()=>{})}
if(ses){const g=ls.g('myboard-base-'+eu());if(g&&!conv){base=g;prontoOk();if(location.search)history.replaceState(null,'',location.pathname);setTimeout(()=>Av.confere().catch(()=>{}),1500);sinc().then(()=>fila().length&&sobe()).catch(e=>{if(e.message=='sem_conta'){limpaLocal();location.reload()}})}else abre().catch(e=>{if(e.message=='sem_conta'){modo='juntar';return tela()}if(!ses)return tela();const a=$('#aviso');if(a)a.textContent='Não consegui abrir agora. Confira a internet e abra de novo.'})}else tela();
if('serviceWorker'in navigator&&location.protocol=='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
