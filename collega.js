/* collega il fascicolo e il Polso alla centrale: tutto resta anche sul telefono, qui se ne tiene una copia viva */
(()=>{
const D=window.EXUM_DB||{},G=k=>{try{return localStorage.getItem(k)}catch(e){return null}},P=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const X=window.EXUM={attivo:!!D.url,stato:'',cambia:()=>{}};
if(!D.url||location.hash.startsWith('#vedi'))return;
const FA='exum-fascicolo-1',PO='exum-polso-1',VOCI={f:FA,p:PO,s:'exum-stato'},ALF='abcdefghjkmnpqrstuvwxyz23456789';
const via=(id,c='')=>D.url.replace(/\/$/,'')+'/agenti/'+encodeURIComponent(id)+c+'.json';
const nuovoId=()=>{const a=crypto.getRandomValues(new Uint8Array(20));return[...a].map((v,i)=>(i&&i%4===0?'-':'')+ALF[v%ALF.length]).join('')};
const buono=id=>/^[a-z0-9]{4}(-[a-z0-9]{4}){4}$/.test(id||''),firma=s=>{let h=5381;for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;return h+'.'+s.length};
const nome=()=>{try{return JSON.parse(G(FA)||'{}').nome||JSON.parse(G(PO)||'{}').nome||''}catch(e){return''}};
const dice=(s,t)=>{if(s===X.stato&&!t)return;X.stato=s;X.quando=Date.now();X.cambia()};
let inCorso=false,attesa=0,errori=0,battito=0,pronto=false;
const inviati=()=>{try{return JSON.parse(G('exum-inviati')||'{}')}catch(e){return{}}};
function diversi(){const u=inviati(),o={};for(const k in VOCI){const v=G(VOCI[k]);if(v!=null&&u[k]!==firma(v))o[k]=v}return o}
async function manda(chiude){
  const id=G('exum-id'),sq=G('exum-squadra');if(!id||!sq||!pronto&&!chiude||inCorso||!nome()||Date.now()<attesa)return;
  const o=diversi(),ora=Date.now(),ha=Object.keys(o).length;if(!ha&&ora-battito<40000)return;if(!ha&&document.hidden)return;
  const corpo={...o,sq,on:{'.sv':'timestamp'}};if(ha)corpo.v=ora;inCorso=true;if(ha)dice('invio');
  try{const r=await fetch(via(id),{method:'PATCH',body:JSON.stringify(corpo),keepalive:!!chiude&&JSON.stringify(corpo).length<60000});
    if(!r.ok)throw r.status;const u=inviati();for(const k in o)u[k]=firma(o[k]);P('exum-inviati',JSON.stringify(u));if(ha)P('exum-v',ora);battito=ora;errori=0;dice('collegato',ha)}
  catch(e){errori++;attesa=Date.now()+Math.min(60000,3000*2**errori);dice(e===401||e===403?'rifiutato':'assente')}
  inCorso=false}
const applica=(id,d)=>{for(const k in VOCI)if(typeof d[k]==='string')P(VOCI[k],d[k]);const u={};for(const k in VOCI)if(typeof d[k]==='string')u[k]=firma(d[k]);P('exum-inviati',JSON.stringify(u));P('exum-v',d.v||0);P('exum-id',id);P('exum-squadra',d.sq);P('exum-consegna',null);P('exum-polso-da',null)};
/* all'apertura: se la copia online è più recente e qui non ci sono modifiche in sospeso, si prende quella */
async function apre(){const id=G('exum-id');if(id&&G('exum-squadra')){try{const r=await fetch(via(id,'/v'));if(r.ok){const v=await r.json();if(v&&v>+(G('exum-v')||0)&&!Object.keys(diversi()).length){const q=await fetch(via(id)),d=q.ok&&await q.json();if(d&&d.f){applica(id,d);location.reload();return}}}}catch(e){}}pronto=true;manda()}
/* recupero con nome e PIN: online c'è solo un'impronta di parola, nome e PIN che porta al codice dell'agente */
const sola=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const nomi=()=>{let d={};try{d=JSON.parse(G(FA)||'{}')}catch(e){}const n=sola(d.nome);return n?[...new Set([n,n.split(' ')[0],sola(d.detto)].filter(Boolean))]:[]};
const viaK=k=>D.url.replace(/\/$/,'')+'/chiavi/'+k+'.json';
async function impronta(sq,n,pin){const E=new TextEncoder,b=await crypto.subtle.importKey('raw',E.encode(sq+'|'+n+'|'+pin),'PBKDF2',false,['deriveBits']);return[...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:E.encode('exum'),iterations:150000},b,256))].map(x=>x.toString(16).padStart(2,'0')).join('')}
let kVista='',kDa=0,kCorso=false,kAttesa=0;X.pin=G('exum-squadra')&&G('exum-pin')?'invio':'';
const dicePin=s=>{if(s!==X.pin){X.pin=s;X.cambia()}};
async function chiavi(){
  const id=G('exum-id'),sq=G('exum-squadra'),pin=G('exum-pin');if(!id||!sq||!pronto||kCorso)return;
  if(!pin)return dicePin('');const N=nomi();if(!N.length)return dicePin('nome');
  const vuole=[id,sq,pin,...N].join('|');if(G('exum-k')===vuole)return dicePin('ok');
  if(vuole!==kVista){kVista=vuole;kDa=Date.now();kAttesa=0;dicePin('invio');return}
  if(Date.now()-kDa<2500||Date.now()<kAttesa)return;kCorso=true;
  try{const nuove=[];for(const n of N)nuove.push(await impronta(sq,n,pin));
    let r=await fetch(via(id,'/k'));if(!r.ok)throw 0;const scritte=String(await r.json()||''),prima=scritte.split(',').filter(Boolean),messe=[];let esito='ok';
    /* già a posto, oppure cambiato da un altro dispositivo: in quel caso vale l'altro e qui il PIN si dimentica */
    if(scritte===nuove.join(',')){P('exum-k',vuole);P('exum-kk',scritte);P('exum-pf',null);dicePin('ok');kCorso=false;return}
    if(scritte&&!G('exum-pf')&&scritte!==G('exum-kk')){P('exum-pin',null);P('exum-k',null);dicePin('');kCorso=false;return}
    for(const k of nuove){r=await fetch(viaK(k),{method:'PUT',body:JSON.stringify({id,sq})});
      if(r.status===401||r.status===403){const g=await fetch(viaK(k));esito=g.ok&&await g.json()?'preso':'spento';break}
      if(!r.ok)throw 0;messe.push(k)}
    const via_=esito==='ok'?prima.filter(k=>!nuove.includes(k)):messe.filter(k=>!prima.includes(k));
    if(esito==='ok'){r=await fetch(via(id),{method:'PATCH',body:JSON.stringify({sq,k:nuove.join(',')})});if(!r.ok)throw 0}
    for(const k of via_)await fetch(viaK(k),{method:'DELETE'});
    if(esito==='ok'){P('exum-k',vuole);P('exum-kk',nuove.join(','));P('exum-pf',null)}else kAttesa=Date.now()+(esito==='preso'?1e12:60000);dicePin(esito)}
  catch(e){kAttesa=Date.now()+8000;dicePin('assente')}
  kCorso=false}
X.mettiPin=p=>{p=String(p||'').trim();if(!/^\d{4}$/.test(p))return false;P('exum-pin',p);P('exum-pf',1);P('exum-k',null);kVista='';chiavi();return true};
X.haPin=()=>!!G('exum-pin');
X.conNome=async(n,pin,sq)=>{n=sola(n);pin=String(pin||'').trim();sq=String(sq||'').trim().toUpperCase();if(!n||!/^\d{4}$/.test(pin)||!sq)return'manca';
  try{const r=await fetch(viaK(await impronta(sq,n,pin)));if(r.status===401||r.status===403)return'spento';if(!r.ok)return'assente';const d=await r.json();if(!d)return'sbagliato';const e=await X.riprendi(d.id);if(e==='ok'){P('exum-pin',pin);P('exum-k',null);P('exum-pf',null)}return e}catch(e){return'assente'}};
X.id=()=>G('exum-id');X.squadra=()=>G('exum-squadra');
X.link=()=>location.href.replace(/[^/]*$/,'')+'fascicolo.html#agente='+X.id();
X.unisci=async sq=>{sq=String(sq||'').trim().toUpperCase();if(!sq)return'vuota';const id=G('exum-id')||nuovoId();
  try{const r=await fetch(via(id),{method:'PATCH',body:JSON.stringify({sq,on:{'.sv':'timestamp'}})});if(r.status===401||r.status===403||r.status===400)return'sbagliata';if(!r.ok)return'assente'}catch(e){return'assente'}
  P('exum-id',id);P('exum-squadra',sq);P('exum-inviati',null);attesa=errori=0;pronto=true;dice('collegato',1);manda();return'ok'};
X.riprendi=async t=>{const id=(String(t||'').toLowerCase().match(/[a-z0-9]{4}(?:-[a-z0-9]{4}){4}/)||[])[0];if(!buono(id))return'sbagliato';
  try{const r=await fetch(via(id));if(!r.ok)return'assente';const d=await r.json();if(!d||!d.f&&!d.p)return'sbagliato';if(id!==G('exum-id')){for(const k of['exum-pin','exum-k','exum-kk','exum-pf'])P(k,null)}applica(id,d);return'ok'}catch(e){return'assente'}};
X.scollega=()=>{P('exum-squadra',null);dice('')};
X.nuovo=()=>{P('exum-id',G('exum-squadra')?nuovoId():null);P('exum-inviati',null);for(const k of['exum-v','exum-pin','exum-k','exum-kk','exum-pf'])P(k,null)};
const hs=location.hash.match(/^#squadra=(.+)$/);if(hs){P('exum-invito',decodeURIComponent(hs[1]).toUpperCase());history.replaceState(null,'',location.pathname)}
X.invito=()=>G('exum-invito');
apre();setInterval(()=>{manda();chiavi()},900);
document.addEventListener('visibilitychange',()=>{if(document.hidden)manda(true);else{battito=0;attesa=0;manda()}});addEventListener('online',()=>{attesa=0;manda()});
})();
