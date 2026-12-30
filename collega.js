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
X.id=()=>G('exum-id');X.squadra=()=>G('exum-squadra');
X.link=()=>location.href.replace(/[^/]*$/,'')+'fascicolo.html#agente='+X.id();
X.unisci=async sq=>{sq=String(sq||'').trim().toUpperCase();if(!sq)return'vuota';const id=G('exum-id')||nuovoId();
  try{const r=await fetch(via(id),{method:'PATCH',body:JSON.stringify({sq,on:{'.sv':'timestamp'}})});if(r.status===401||r.status===403||r.status===400)return'sbagliata';if(!r.ok)return'assente'}catch(e){return'assente'}
  P('exum-id',id);P('exum-squadra',sq);P('exum-inviati',null);attesa=errori=0;pronto=true;dice('collegato',1);manda();return'ok'};
X.riprendi=async t=>{const id=(String(t||'').toLowerCase().match(/[a-z0-9]{4}(?:-[a-z0-9]{4}){4}/)||[])[0];if(!buono(id))return'sbagliato';
  try{const r=await fetch(via(id));if(!r.ok)return'assente';const d=await r.json();if(!d||!d.f&&!d.p)return'sbagliato';applica(id,d);return'ok'}catch(e){return'assente'}};
X.scollega=()=>{P('exum-squadra',null);dice('')};
X.nuovo=()=>{P('exum-id',G('exum-squadra')?nuovoId():null);P('exum-inviati',null);P('exum-v',null)};
const hs=location.hash.match(/^#squadra=(.+)$/);if(hs){P('exum-invito',decodeURIComponent(hs[1]).toUpperCase());history.replaceState(null,'',location.pathname)}
X.invito=()=>G('exum-invito');
apre();setInterval(()=>manda(),900);
document.addEventListener('visibilitychange',()=>{if(document.hidden)manda(true);else{battito=0;attesa=0;manda()}});addEventListener('online',()=>{attesa=0;manda()});
})();
