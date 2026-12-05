'use strict';
const $=s=>document.querySelector(s),M=$('#main');
const T=['ft1','ft0','p2','p20','p3','p30','reb','oreb','dreb','ast','stl','blk','tov','pf'];
const LBL={ft1:'Freiwurf',p2:'Zweier',p3:'Dreier',ft0:'Freiwurf',p20:'Zweier',p30:'Dreier',reb:'Rebound',oreb:'Off-Reb',dreb:'Def-Reb',ast:'Assist',stl:'Steal',blk:'Block',tov:'Turnover',pf:'Foul'};
const SUB={ft1:'+1',p2:'+2',p3:'+3',ft0:'daneben',p20:'daneben',p30:'daneben'};
let db,S={players:[],games:[],leagues:[]},V={n:'home'},F={mode:'all',n:5,from:'',to:'',picks:[],pl:[]},R={k:'ppg',dir:-1},CMP=[],EDIT=null,PIC=null,NEW={};
const uid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const fd=d=>d.split('-').reverse().join('.');
const fmt=s=>{s=Math.max(0,Math.round(s));return String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
const pc=(m,n)=>n?m/n*100:null,fp=v=>v==null?'–':v.toFixed(1)+'%';
/* ---------- IndexedDB ---------- */
const open=()=>new Promise((r,j)=>{const q=indexedDB.open('hoopsstats',2);q.onupgradeneeded=()=>{for(const n of['players','games','league'])if(!q.result.objectStoreNames.contains(n))q.result.createObjectStore(n,{keyPath:'id'})};q.onblocked=()=>alert('Die App ist noch in einem anderen Fenster geöffnet. Bitte alle Safari-Tabs und die App auf dem Home-Bildschirm ganz schließen und neu öffnen.');q.onsuccess=()=>{q.result.onversionchange=()=>q.result.close();r(q.result)};q.onerror=()=>j(q.error)});
const tx=(st,m,f)=>new Promise((r,j)=>{const t=db.transaction(st,m),q=f(t.objectStore(st));t.oncomplete=()=>r(q&&q.result);t.onerror=()=>j(t.error)});
const put=(st,o)=>tx(st,'readwrite',s=>s.put(o)),del=(st,id)=>tx(st,'readwrite',s=>s.delete(id)),all=st=>tx(st,'readonly',s=>s.getAll());
const saveG=g=>{if(g.live)pushLive(g);return put('games',g)};
const load=async()=>{S.leagues=await all('league');S.players=(await all('players')).sort((a,b)=>a.name.localeCompare(b.name));S.games=await all('games');for(const g of S.games){let c=mig(g);if(!g.mt){g.mt=[];c=true}if(c)await saveG(g)}};
/* ---------- Statistik ---------- */
function fin(s,sec){s.pts=s.ft1+2*s.p2+3*s.p3;s.rb=s.reb+s.oreb+s.dreb;s.ftA=s.ft1+s.ft0;s.p2A=s.p2+s.p20;s.p3A=s.p3+s.p30;s.fgM=s.p2+s.p3;s.fgA=s.p2A+s.p3A;s.sec=sec;return s}
/* Spielzeit: vom Nutzer manuell eingetragene Spielphasen (g.sw), keine Uhr */
function seg(b,g,s,q,t){if(s.q===q)b[s.q]+=Math.max(0,s.t-t);else{b[s.q]+=s.t;b[q]+=Math.max(0,g.qlen-t)}}
function mig(g){if(g.v4)return false;g.sw=[];g.n0={};g.sec0=g.sec0||g.sec||{};let on=g.status==='final'?[]:(g.on||[]).slice();
 if(g.subs){on=[];for(const id of g.roster){let st={on:false},n=0;const bb=[0,0,0,0,0];
  for(const e of g.subs){if(e.pid!==id)continue;if(e.k==='in'){if(!st.on){st={on:true,q:e.q,t:e.t};n++}}else if(st.on){seg(bb,g,st,e.q,e.t);st.on=false}}
  if(st.on&&g.status!=='final')on.push(id);g.n0[id]=n;bb.forEach((x,q)=>{if(x>0)g.sw.push({id:uid(),k:'time',pid:id,q,sec:Math.round(x)})})}}
 g.on=on;delete g.subs;delete g.sec;g.v4=1;return true}
const onc=g=>(g.on||[]).filter(id=>g.roster.includes(id));
const gids=g=>[...g.roster,...(g.events.some(e=>e.pid==='other')?['other']:[])];
/* Einsatzzeit aus manuell eingegebenen Ein-/Auswechselminuten (keine Uhr). g.mt: {pid,k:'in'|'out',t=Sekunden der Spielzeit} */
const parseMin=v=>{const m=String(v).trim().match(/^(\d{1,3})(?::(\d{1,2}))?$/);return m&&(+m[2]||0)<60?(+m[1])*60+(+m[2]||0):null};
const fmm=t=>t%60?Math.floor(t/60)+':'+String(t%60).padStart(2,'0'):String(t/60);
const tmode=g=>g&&g.tmode==='down'?'down':'up';
const tq=(g,t)=>{const L=g.qlen||600;return t>0&&t%L===0?[t/L,0]:[Math.floor(t/L)+1,L-(t%L)]};
function tfm(g,t,short){if(tmode(g)==='up')return(short?'':'Min ')+fmm(t);const[q,r]=tq(g,t);return(short?'Q'+q+' ':'Q'+q+' · Restzeit ')+Math.floor(r/60)+':'+String(r%60).padStart(2,'0')}
const parseRest=(v,L)=>{const m=String(v).trim().match(/^([1-4])\s+(\d{1,2})(?::(\d{1,2}))?$/);if(!m)return null;const r=(+m[2])*60+(+m[3]||0);return r>L||(+m[3]||0)>59?null:(+m[1]-1)*L+(L-r)};
function mins(g,pid){let tot=0,open=null,n=0;const iv=[];
 const ev=(g.mt||[]).map((e,i)=>({...e,i})).filter(e=>e.pid===pid).sort((a,b)=>a.t-b.t||((a.k==='out'?0:1)-(b.k==='out'?0:1))||a.i-b.i);
 for(const e of ev){if(e.k==='in'){if(open==null){open=e.t;n++}}else{const a=open==null?0:open;tot+=Math.max(0,e.t-a);iv.push([a,e.t]);open=null}}
 if(open!=null)iv.push([open,null]);return{tot,n,open,iv}}
/* Zentrale Prüfung der Einsatzintervalle eines Spielers (Reihenfolge der Eingabe, Minuten nicht rückwärts, kein doppeltes Einwechseln) */
function chk(g,pid){const ev=(g.mt||[]).filter(e=>e.pid===pid),T=x=>tfm(g,x);let open=null,lastOut=null;
 for(let i=0;i<ev.length;i++){const e=ev[i];
  if(e.k==='in'){if(open!=null)return pname(pid)+' steht bereits auf dem Feld (eingewechselt: '+T(open)+').';
   if(lastOut!=null&&e.t<lastOut)return 'Die Einwechselzeit ('+T(e.t)+') liegt zeitlich vor der vorherigen Auswechselzeit ('+T(lastOut)+') von '+pname(pid)+'.';open=e.t}
  else if(open==null){if(i>0)return pname(pid)+' ist nicht auf dem Feld und kann nicht ausgewechselt werden.';lastOut=e.t}
  else{if(e.t<open)return 'Die Auswechselzeit ('+T(e.t)+') liegt zeitlich vor der Einwechselzeit ('+T(open)+') von '+pname(pid)+'.';lastOut=e.t;open=null}}
 return null}
function resync(g){const last={};(g.mt||[]).forEach(e=>last[e.pid]=e.k);g.on=(g.on||[]).filter(id=>!(id in last));for(const id in last)if(last[id]==='in'&&!g.on.includes(id))g.on.push(id)}
function stat(g,pid){const s={};T.forEach(k=>s[k]=0);for(const e of g.events)if(e.pid===pid)s[e.type]++;
 const b=[0,0,0,0,0];let n=g.n0&&g.n0[pid]||0;for(const e of g.sw||[]){if(e.pid===pid)b[e.q]+=e.sec;if(e.k==='sub'&&e.inn===pid)n++}
 const m=mins(g,pid);fin(s,(g.sec0&&g.sec0[pid]||0)+b.reduce((a,x)=>a+x,0)+m.tot);s.qb=b;s.nsub=n+m.n;s.iv=m.iv;return s}
const secOf=(g,id)=>stat(g,id).sec;
const played=s=>s.sec>0||T.some(k=>s[k]>0);
const tpts=g=>g.events.reduce((a,e)=>a+(e.type==='ft1'?1:e.type==='p2'?2:e.type==='p3'?3:0),0);
const pname=id=>{if(id==='other')return'Nicht zugeordnet';const p=S.players.find(x=>x.id===id);return p?p.name:'(gelöscht)'};
function row(p,gs){const a={};T.forEach(k=>a[k]=0);let sec=0,gp=0;
 gs.forEach(g=>{const s=stat(g,p.id);if(played(s)){gp++;T.forEach(k=>a[k]+=s[k]);sec+=s.sec}});fin(a,sec);const d=x=>gp?x/gp:0;
 return{p,gp,pts:a.pts,ppg:d(a.pts),rb:a.rb,rpg:d(a.rb),ast:a.ast,apg:d(a.ast),stl:a.stl,spg:d(a.stl),blk:a.blk,bpg:d(a.blk),tov:a.tov,tpg:d(a.tov),pf:a.pf,fpg:d(a.pf),min:sec/60,mpg:d(sec/60),ftp:pc(a.ft1,a.ftA),p2p:pc(a.p2,a.p2A),p3p:pc(a.p3,a.p3A),fgp:pc(a.fgM,a.fgA),a}}
const COLS=[['Spiele','gp'],['PTS','pts'],['PPG','ppg'],['REB','rb'],['RPG','rpg'],['AST','ast'],['APG','apg'],['STL','stl'],['SPG','spg'],['BLK','blk'],['BPG','bpg'],['TO','tov'],['TO/G','tpg'],['PF','pf'],['PF/G','fpg'],['MIN','min'],['MPG','mpg'],['FT%','ftp'],['2P%','p2p'],['3P%','p3p'],['FG%','fgp']];
const LOW=['tov','tpg','pf','fpg'];
const cell=(k,v)=>v==null?'–':/p$/.test(k)&&k!=='ppg'&&k!=='spg'&&k!=='bpg'&&k!=='tpg'&&k!=='apg'&&k!=='rpg'&&k!=='mpg'&&k!=='fpg'?fp(v):Number.isInteger(v)?v:v.toFixed(1);
function fgames(){let g=S.games.filter(x=>x.status==='final').sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created);
 if(F.mode==='last')g=g.slice(-F.n);if(F.mode==='range')g=g.filter(x=>(!F.from||x.date>=F.from)&&(!F.to||x.date<=F.to));if(F.mode==='pick')g=g.filter(x=>F.picks.includes(x.id));return g}
/* ---------- Spiel / Uhr ---------- */
const cur=()=>S.games.find(g=>g.id===V.id);
/* ---------- Ansichten ---------- */
function title(t){$('#title').textContent=t}
function render(){window.scrollTo(0,V.keep?scrollY:0);V.keep=0;applyTheme(themeTeam());const f={home:vHome,new:vNew,players:vPlayers,theme:vTheme,leagues:vLeagues,league:vLeague,fix:vFix,game:vGame,pstat:vPstat,season:vSeason,profile:vProfile,cmp:vCmp,backup:vBackup}[V.n];M.innerHTML=f();drawTab();$('#hr').textContent=''}
function vHome(){title('Hoops Stats');
 const gs=[...S.games].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created),dr=gs.filter(g=>g.status!=='final'),fi=gs.filter(g=>g.status==='final');
 const item=g=>{const a=tpts(g),b=g.oppScore,n=g.roster.filter(id=>played(stat(g,id))).length,st=g.status!=='final'?'<span class="badge D">Entwurf</span>':a>b?'<span class="badge W">Sieg</span>':a<b?'<span class="badge L">Niederlage</span>':'<span class="badge D">Remis</span>';
  return `<div class="gi"><div class="main" data-a="open" data-id="${g.id}"><b>${esc(g.team)} ${a} : ${b} ${esc(g.opp)}</b><br><small>${fd(g.date)} · ${n} Spieler eingesetzt</small></div>${st}<button class="btn s" data-a="exg" data-id="${g.id}">CSV</button><button class="btn s" data-a="exj" data-id="${g.id}">JSON</button><button class="btn s d" data-a="delg" data-id="${g.id}">Löschen</button></div>`};
 const up=S.leagues.flatMap(l=>l.games.filter(f=>f.date>=today()&&!lres(l,f)&&(isOwn(l,f.home)||isOwn(l,f.away))).map(f=>({l,f}))).sort((a,b)=>(a.f.date+a.f.time).localeCompare(b.f.date+b.f.time)).slice(0,3);
 const rows=S.players.map(p=>row(p,S.games.filter(x=>x.status==='final'))).filter(r=>r.gp>0),lead=(k,l)=>{const r=[...rows].sort((a,b)=>b[k]-a[k])[0];return r?`<div class="lead"><small>${l}</small><b>${r[k].toFixed(1)}</b><span>${esc(r.p.name)}</span></div>`:''};
 const d0=dr[0];
 return `${banner('')}<div class="hero"><small>${d0?'Laufendes Spiel':'Live-Spielmodus'}</small><h1>${d0?esc(d0.team)+' vs '+esc(d0.opp):'Bereit für das nächste Spiel?'}</h1><div class="row">${d0?`<button class="btn p" data-a="open" data-id="${d0.id}">${ic('ball')} Fortsetzen</button>`:''}<button class="btn ${d0?'':'p'}" data-a="new">${ic('ball')} Neues Spiel</button></div></div>
 ${up.length?`<h2>Anstehende Spiele</h2>${up.map(({l,f})=>`<div class="gi"><div class="main"><b>${esc(isOwn(l,f.home)?f.away:f.home)}</b><br><small>${fd(f.date)} ${esc(f.time||'')} · ${isOwn(l,f.home)?'Heim':'Auswärts'}</small></div><button class="btn s p" data-a="startu" data-l="${l.id}" data-id="${f.id}">Starten</button></div>`).join('')}`:''}
 ${fi.length?`<h2>Letzte Spiele</h2><div class="hs">${fi.slice(0,4).map(g=>{const a=tpts(g),b=g.oppScore;return `<div class="mg" data-a="open" data-id="${g.id}"><span class="badge ${a>b?'W':a<b?'L':'D'}">${a>b?'Sieg':a<b?'Niederlage':'Remis'}</span><b>${a} : ${b}</b><small>${esc(g.opp)}</small></div>`}).join('')}</div>`:''}
 ${S.players.length?`<h2>Spieler</h2><div class="hs">${S.players.map(p=>`<div class="pp" data-a="prof" data-id="${p.id}"><div class="av">${p.pic?`<img src="${p.pic}">`:esc(p.num)}</div><small>${esc(String(p.name).split(' ')[0])}</small></div>`).join('')}</div>`:''}
 ${rows.length?`<h2>Saison</h2><div class="leads">${lead('ppg','Punkte / Spiel')}${lead('rpg','Rebounds / Spiel')}${lead('apg','Assists / Spiel')}</div>`:''}
 ${dr.length?'<h2>Entwürfe – nicht abgeschlossen</h2>'+dr.map(item).join(''):''}<h2>Spielarchiv</h2>${fi.length?fi.map(item).join(''):'<p class="mut">Noch keine abgeschlossenen Spiele.</p>'}`}
function vNew(){title('Neues Spiel');if(!S.players.length)return`<div class="card"><p>Lege zuerst Spieler an.</p><button class="btn p" data-a="go" data-v="players">Spieler anlegen</button></div>`;
 const last=[...S.games].sort((a,b)=>b.created-a.created)[0];NEW.team??=last?last.team:'';NEW.m??=Object.fromEntries(S.players.map(p=>[p.id,2]));
 return `<div class="card"><label>Mannschaft</label><input id="nt" value="${esc(NEW.team)}" placeholder="Eigenes Team"><label>Gegner</label><input id="no" value="${esc(NEW.opp||'')}" placeholder="Gegner"><label>Datum</label><input id="nd" type="date" value="${NEW.date||today()}"><label>Viertellänge (Minuten)</label><input id="nq" type="number" min="1" max="20" value="${NEW.q||10}">
 <h2>Spieler</h2><p class="mut">Antippen wechselt: Ersatz → Startelf → nicht dabei.</p><div class="chips">${S.players.map(p=>{const m=NEW.m[p.id]??2;return `<button class="chip ${m==1?'on':''}" style="${m==0?'opacity:.35':''}" data-a="nsel" data-id="${p.id}">${m==1?'Start':m==2?'Bank':'–'} · #${esc(p.num)} ${esc(p.name)}</button>`}).join('')}</div><br><div class="row"><button class="btn p sp" data-a="create">Spiel starten</button><button class="btn" data-a="go" data-v="home">Abbrechen</button></div></div>`}
const age=b=>{if(!b)return'';const d=new Date(b),n=new Date();let a=n.getFullYear()-d.getFullYear();if(n<new Date(n.getFullYear(),d.getMonth(),d.getDate()))a--;return a};
function vPlayers(){title('Spieler');const e=S.players.find(p=>p.id===EDIT)||{},pos=e.pos||[];
 return `<div class="card"><b>${e.id?'Spieler bearbeiten':'Neuer Spieler'}</b><label>Name</label><input id="pn" value="${esc(e.name||'')}"><label>Rückennummer</label><input id="pr" inputmode="numeric" value="${esc(e.num||'')}">
 <label>Positionen (mehrere möglich)</label><select id="pp" multiple size="5">${['PG','SG','SF','PF','C'].map(x=>`<option ${pos.includes(x)?'selected':''}>${x}</option>`).join('')}</select>
 <label>Geburtsdatum</label><input id="pb" type="date" value="${esc(e.birth||'')}"><label>Größe (cm)</label><input id="ph" inputmode="numeric" value="${esc(e.height||'')}">
 <label>Wurfhand</label><select id="pw"><option value="">–</option><option value="R" ${e.hand==='R'?'selected':''}>Rechts</option><option value="L" ${e.hand==='L'?'selected':''}>Links</option></select>
 <label>Profilbild (optional)</label><div class="row"><div class="av">${(PIC??e.pic)?`<img src="${PIC??e.pic}">`:'?'}</div><button class="btn" data-a="pickpic">Bild wählen</button>${(PIC??e.pic)?'<button class="btn" data-a="nopic">Entfernen</button>':''}</div><br><div class="row"><button class="btn p" data-a="savep">${e.id?'Speichern':'Hinzufügen'}</button>${e.id?'<button class="btn" data-a="cancelp">Abbrechen</button>':''}</div></div>
 ${S.players.map(p=>`<div class="gi"><div class="av">${p.pic?`<img src="${p.pic}">`:esc(p.num)}</div><div class="main"><b>${esc(p.name)}</b><br><small>#${esc(p.num)} ${(p.pos||[]).join('/')} ${p.birth?'· '+age(p.birth)+' J.':''} ${p.height?'· '+esc(p.height)+' cm':''} ${p.hand?'· '+(p.hand==='R'?'Rechtshänder':'Linkshänder'):''}</small></div><button class="btn s" data-a="editp" data-id="${p.id}">Bearbeiten</button><button class="btn s d" data-a="delp" data-id="${p.id}">Löschen</button></div>`).join('')||'<p class="mut">Noch keine Spieler.</p>'}`}
/* ---------- Liga, Saison, Spielplan ---------- */
const lg=()=>S.leagues.find(l=>l.id===V.lid),isOwn=(l,n)=>(n||'').trim().toLowerCase()===(l.own||'').trim().toLowerCase();
function lres(l,f){if(f.hs!==''&&f.hs!=null&&f.as!==''&&f.as!=null)return[+f.hs,+f.as];const g=f.gid&&S.games.find(x=>x.id===f.gid);
 if(g&&g.status==='final'){const o=tpts(g);return isOwn(l,f.home)?[o,g.oppScore]:[g.oppScore,o]}return null}
function ltable(l){const t={};l.teams.forEach(n=>t[n]={n,sp:0,w:0,l:0,pf:0,pa:0});
 l.games.forEach(f=>{const r=lres(l,f);if(!r||!t[f.home]||!t[f.away])return;const[h,a]=r,H=t[f.home],A=t[f.away];H.sp++;A.sp++;H.pf+=h;H.pa+=a;A.pf+=a;A.pa+=h;if(h>a){H.w++;A.l++}else if(a>h){A.w++;H.l++}});
 return Object.values(t).map(x=>({...x,d:x.pf-x.pa,pts:x.w*l.pw+x.l*l.pl})).sort((a,b)=>b.pts-a.pts||b.d-a.d||b.pf-a.pf)}
const SPL=/\s+(?:-|–|—|:|vs\.?|gegen)\s+/i,p2=n=>String(n).padStart(2,'0');
function parseICS(txt){const L=txt.replace(/\r/g,'').replace(/\n[ \t]/g,'').split('\n'),ev=[];let c=null;
 for(const ln of L){if(ln==='BEGIN:VEVENT')c={};else if(ln==='END:VEVENT'){if(c)ev.push(c);c=null}else if(c){const i=ln.indexOf(':');if(i<0)continue;const k=ln.slice(0,i).split(';')[0].toUpperCase();c[k]=ln.slice(i+1).replace(/\\n/gi,' ').replace(/\\([,;\\])/g,'$1')}}return ev}
function icsDate(v){const m=(v||'').match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?(Z)?/);if(!m)return null;
 if(m[6]){const D=new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5]));return{d:D.getFullYear()+'-'+p2(D.getMonth()+1)+'-'+p2(D.getDate()),t:p2(D.getHours())+':'+p2(D.getMinutes())}}
 return{d:m[1]+'-'+m[2]+'-'+m[3],t:m[4]?m[4]+':'+m[5]:''}}
function canon(l,n){if(!n)return n;if(isOwn(l,n)){if(n!==l.own){const o=l.own;l.own=n;l.teams=l.teams.map(t=>t===o?n:t);l.games.forEach(f=>{if(f.home===o)f.home=n;if(f.away===o)f.away=n})}return n}
 const t=l.teams.find(x=>x.toLowerCase()===n.toLowerCase());if(!t)l.teams.push(n);return t||n}
function importICS(l,txt){let add=0,upd=0,skip=0;
 for(const e of parseICS(txt)){const dt=icsDate(e.DTSTART),p=(e.SUMMARY||'').split(SPL).map(x=>x.trim()).filter(Boolean);if(!dt||p.length!==2){skip++;continue}
  const[home,away]=p.map(n=>canon(l,n));
  const f=l.games.find(x=>(e.UID&&x.uid===e.UID)||(x.date===dt.d&&x.home===home&&x.away===away));
  if(f){Object.assign(f,{date:dt.d,time:dt.t,home,away,venue:e.LOCATION||f.venue||'',uid:e.UID||f.uid||''});upd++}
  else{l.games.push({id:uid(),date:dt.d,time:dt.t,home,away,hs:'',as:'',venue:e.LOCATION||'',uid:e.UID||'',src:'ics'});add++}}
 return{add,upd,skip,ownFound:l.games.some(f=>isOwn(l,f.home)||isOwn(l,f.away))}}
function vLeagues(){title('Liga & Saison');
 return `<div class="card"><b>Neue Liga</b><label>Liga / Wettbewerb</label><input id="ln" placeholder="z. B. U14 Bezirksliga"><label>Saison</label><input id="ls" placeholder="2026/27"><label>Eigene Mannschaft</label><input id="lo" placeholder="Name genau wie im Spielplan"><br><br><button class="btn p" data-a="newl">Liga anlegen</button></div>
 ${S.leagues.map(l=>`<div class="gi"><div class="main" data-a="openl" data-id="${l.id}"><b>${esc(l.name)}</b><br><small>${esc(l.season)} · ${esc(l.own)} · ${l.games.length} Spiele</small></div><button class="btn s d" data-a="dell" data-id="${l.id}">Löschen</button></div>`).join('')||'<p class="mut">Noch keine Liga angelegt.</p>'}`}
function vLeague(){const l=lg();title(l.name);const tb=ltable(l),fx=[...l.games].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 return `${banner(l.own)}<button class="btn" data-a="go" data-v="leagues">‹ Ligen</button><h2>${esc(l.name)} <small>${esc(l.season)}</small></h2>
 <div class="tw"><table><thead><tr>${['Team','Sp','S','N','Körbe','Diff','Pkt'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${tb.map(t=>`<tr><td>${isOwn(l,t.n)?'★ ':''}${esc(t.n)}</td><td>${t.sp}</td><td>${t.w}</td><td>${t.l}</td><td>${t.pf}:${t.pa}</td><td>${t.d>0?'+':''}${t.d}</td><td><b>${t.pts}</b></td></tr>`).join('')}</tbody></table></div>
 <p class="mut"><small>Punkte: Sieg ${l.pw}, Niederlage ${l.pl}. Sortierung: Punkte, Korbdifferenz, erzielte Körbe.</small></p>
 <div class="row" style="margin:12px 0"><button class="btn p" data-a="newf">+ Spiel</button><button class="btn" data-a="icsimp">Spielplan importieren (.ics)</button></div>
 ${fx.map(f=>{const r=lres(l,f),own=isOwn(l,f.home)||isOwn(l,f.away),g=f.gid&&S.games.find(x=>x.id===f.gid);
  return `<div class="gi"><div class="main"><b>${esc(f.home)} – ${esc(f.away)}</b>${r?` <b style="color:var(--o)">${r[0]}:${r[1]}</b>`:''}<br><small>${fd(f.date||'')} ${esc(f.time||'')} ${isOwn(l,f.home)?'· Heim':isOwn(l,f.away)?'· Auswärts':''} ${esc(f.venue||'')}</small></div>${own?(g?`<button class="btn s" data-a="open" data-id="${g.id}">Spiel</button>`:`<button class="btn s p" data-a="startf" data-id="${f.id}">Starten</button>`):''}<button class="btn s" data-a="editf" data-id="${f.id}">Bearbeiten</button></div>`}).join('')||'<p class="mut">Noch keine Spiele.</p>'}
 <h2>Mannschaften</h2><div class="row"><input id="lt" placeholder="Mannschaft hinzufügen"><button class="btn" data-a="addteam">Hinzufügen</button></div><div class="chips" style="margin-top:8px">${l.teams.map(t=>`<button class="chip" data-a="delteam" data-t="${esc(t)}">${esc(t)} ✕</button>`).join('')}</div>`}
function vFix(){const l=lg(),f=V.fid==='new'?{date:today(),time:'',home:l.own,away:'',hs:'',as:'',venue:''}:l.games.find(x=>x.id===V.fid);title('Spiel bearbeiten');
 return `<div class="card"><datalist id="tl">${l.teams.map(t=>`<option value="${esc(t)}">`).join('')}</datalist><label>Datum</label><input id="fd" type="date" value="${esc(f.date)}"><label>Uhrzeit</label><input id="ft2" type="time" value="${esc(f.time||'')}"><label>Heim</label><input id="fh" list="tl" value="${esc(f.home)}"><label>Gast</label><input id="fa" list="tl" value="${esc(f.away)}"><label>Halle / Ort</label><input id="fv" value="${esc(f.venue||'')}">
 <label>Ergebnis Heim : Gast (leer = noch nicht gespielt)</label><div class="row"><input id="fhs" inputmode="numeric" value="${esc(f.hs)}" style="width:90px"><b>:</b><input id="fas" inputmode="numeric" value="${esc(f.as)}" style="width:90px"></div><br>
 <div class="row"><button class="btn p" data-a="savef">Speichern</button>${V.fid!=='new'?'<button class="btn d" data-a="delf">Löschen</button>':''}<button class="btn" data-a="openl" data-id="${l.id}">Abbrechen</button></div></div>`}
/* ---------- Eltern-Liveansicht (nur Lesen, Firebase Realtime Database per REST) ---------- */
const LV={},lvUrl=()=>{try{return localStorage.getItem('hoops.live')||''}catch{return''}};
const lvLink=g=>location.origin+location.pathname.replace(/[^/]*$/,'')+'live.html?db='+encodeURIComponent(lvUrl())+'&id='+g.live.id;
function liveSnap(g){const oc=onc(g),nm=id=>{const p=S.players.find(x=>x.id===id);return id==='other'?{n:'–',name:'Andere'}:{n:p?String(p.num):'?',name:g.live.names==='num'||!p?'':String(p.name).split(' ')[0]}};
 return{v:1,team:g.team,opp:g.opp,date:g.date,q:g.q,status:g.status,own:tpts(g),oppScore:g.oppScore,ts:Date.now(),
  players:gids(g).map(id=>{const s=stat(g,id);return{...nm(id),pts:s.pts,reb:s.rb,ast:s.ast,stl:s.stl,blk:s.blk,tov:s.tov,pf:s.pf,fg:s.fgM+'/'+s.fgA,t3:s.p3+'/'+s.p3A,ft:s.ft1+'/'+s.ftA,on:oc.includes(id)?1:0}}),
  events:g.events.slice(-30).reverse().map(e=>({q:e.q,...nm(e.pid),type:LBL[e.type]+(SUB[e.type]?' '+SUB[e.type]:'')}))}}
let lvT=0;function pushLive(g){clearTimeout(lvT);lvT=setTimeout(()=>lvSend(g),1200)}
async function lvSend(g){const u=lvUrl();if(!u||!g.live||navigator.onLine===false)return;try{const r=await fetch(`${u}/live/${g.live.id}.json`,{method:'PUT',body:JSON.stringify(liveSnap(g))});LV.ok=r.ok}catch{LV.ok=false}}
async function lvFlush(){let q=[];try{q=JSON.parse(localStorage.getItem('hoops.lvdel')||'[]')}catch{}const rest=[];
 for(const x of q){try{const r=await fetch(`${x.u}/live/${x.id}.json`,{method:'DELETE'});if(!r.ok)rest.push(x)}catch{rest.push(x)}}try{localStorage.setItem('hoops.lvdel',JSON.stringify(rest))}catch{}return rest.length}
/* ---------- Sprachsteuerung (Befehle auf Deutsch) ---------- */
/* ---------- Sprachsteuerung Deutsch + Englisch (Browser-Spracherkennung, braucht auf iPad meist Internet) ---------- */
const NWD={null:0,eins:1,zwei:2,drei:3,vier:4,fünf:5,sechs:6,sieben:7,acht:8,neun:9,zehn:10,elf:11,zwölf:12,dreizehn:13,vierzehn:14,fünfzehn:15,sechzehn:16,siebzehn:17,achtzehn:18,neunzehn:19,zwanzig:20},
 NWE={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20};
const nv=w=>w==null?null:/^\d{1,3}$/.test(w)?+w:(NWD[w]??NWE[w]??null),vlang=()=>{try{return localStorage.getItem('hoops.vlang')||'auto'}catch{return'auto'}};
const nrm=x=>String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/ae/g,'a').replace(/oe/g,'o').replace(/ue/g,'u');
const phn=x=>nrm(x).replace(/ph/g,'f').replace(/[vw]/g,'f').replace(/ck/g,'k').replace(/c/g,'k').replace(/tz|z/g,'s').replace(/dt|th/g,'t').replace(/ei|ey|ay/g,'ai').replace(/ie|y/g,'i').replace(/h/g,'').replace(/(.)\1+/g,'$1').replace(/[^a-z0-9]/g,'');
function lev(a,b){const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
const sim=(a,b)=>{a=phn(a);b=phn(b);return a&&b?1-lev(a,b)/Math.max(a.length,b.length):0};
const STOP=new Set('von vom fur fuer hat hatte einen eine ein einem macht machte gemacht reingemacht rein getroffen trifft traf erzielt erzielte verwandelt versenkt punkte punkt freiwurf freiwurfe dreier zweier rebound assist steal block turnover foul ballverlust ballgewinn offensiv defensiv offensiver defensiver daneben verfehlt vorbei vergeben nicht und der die das dem den mit bei ist war holt sich spieler nummer number scores score gets get makes make from by for a an the point points three two one pointer free throw missed misses miss of has have rebounds assists steals blocks fouls turnovers got'.split(' '));
function nameMatch(ros,toks){const win=[];for(let i=0;i<toks.length;i++){win.push(toks[i]);if(i+1<toks.length)win.push(toks[i]+toks[i+1]);if(i+2<toks.length)win.push(toks[i]+toks[i+1]+toks[i+2])}
 return ros.map(p=>{const parts=String(p.name).split(/\s+/).filter(x=>nrm(x).length>=2);if(!parts.length)return{p,c:0};let sum=0;
  for(const part of parts){let best=0;for(const w of win){let x=sim(part,w);if(nrm(part).length<=3&&nrm(part)!==nrm(w))x=0;if(x>best)best=x}if(best>=.8)sum+=best}
  return{p,c:sum/parts.length}}).filter(x=>x.c>0).sort((a,b)=>b.c-a.c)}
function actOf(t){const miss=/daneben|verfehlt|fehl|vorbei|vergeben|verworfen|nicht getroffen|\bmiss(?:ed|es)?\b/.test(t);
 if(/freiwurf|free ?throw|\bone point\b|\bein punkt\b|\b1 (?:punkt|point)/.test(t))return miss?'ft0':'ft1';
 if(/dreier|drei punkte|dreipunkt|\b3er\b|three|\b3 ?(?:points?|punkte)|3-?point/.test(t))return miss?'p30':'p3';
 if(/zweier|zwei punkte|zweipunkt|\b2er\b|\btwo\b|\b2 ?(?:points?|punkte)|2-?point/.test(t))return miss?'p20':'p2';
 if(/rebound/.test(t))return/offensiv|offensive/.test(t)?'oreb':/defensiv|defensive/.test(t)?'dreb':'reb';
 if(/assist|vorlage/.test(t))return'ast';if(/steal|ballgewinn|stiehlt/.test(t))return'stl';if(/block/.test(t))return'blk';
 if(/turnover|ballverlust|verlust|loses the ball|lost the ball/.test(t))return'tov';if(/foul/.test(t))return'pf';return null}
function parseCmd(raw,g){const t=raw.toLowerCase().replace(/[.,!?;:"„“]/g,' ').replace(/-/g,' ').replace(/\s+/g,' ').trim();
 if(/rückgängig|\bundo\b|take (?:that|it) back/.test(t))return{undo:1};
 const ros=g.roster.map(id=>S.players.find(x=>x.id===id)).filter(Boolean),byNum=n=>ros.filter(p=>String(p.num)===String(n));
 let pid=null,cand=[],num=null,type=null,rest=t,m,unknown=null;
 if(m=t.match(/^(\S+) (?:punkte?|points?) (?:für|for) (?:(nummer|number|nr) )?(\S+)$/)){const a=nv(m[1]),b=nv(m[3]),P={1:'ft1',2:'p2',3:'p3'};
  if(m[2]&&a>=1&&a<=3&&byNum(b).length){type=P[a];num=b}else if(b>=1&&b<=3&&byNum(a).length){type=P[b];num=a}else if(a>=1&&a<=3&&byNum(b).length){type=P[a];num=b}
  if(type){const h=byNum(num);return h.length===1?{pid:h[0].id,num,type}:{type,cand:h.map(p=>p.id),num}}}
 if(/anderer spieler|unbekannt|other player|unknown player/.test(t))pid='other';
 else if(m=t.match(/(?:^|\s)(?:nummer|number|nr|no|spieler|player|trikot) (\S+)/)){num=nv(m[1]);rest=t.replace(m[0],' ');
  if(num!=null){const h=byNum(num);if(h.length===1)pid=h[0].id;else if(h.length>1)cand=h.map(p=>p.id);else return{err:'Einen Spieler mit der Nummer '+num+' gibt es in diesem Spiel nicht.'}}}
 else{const toks=t.split(' ').filter(w=>w&&!STOP.has(nrm(w))&&nv(w)==null&&!/^\d+$/.test(w)),res=nameMatch(ros,toks);
  if(res.length&&res[0].c>=.5){const near=res.filter(x=>x.c>=res[0].c-.2);if(near.length===1){pid=near[0].p.id;num=near[0].p.num}else cand=near.map(x=>x.p.id)}
  else if(res.length)cand=res.map(x=>x.p.id);
  else{const k=t.match(/(?:^| )(?:von|vom|für|fuer|by|for) (.+)$/);if(k){const u=k[1].split(' ').filter(w=>w&&!STOP.has(nrm(w))&&nv(w)==null);if(u.length)unknown=u.join(' ')}
   if(!unknown&&(m=t.match(/^(\S+) (.*)$/))){const n=nv(m[1]);if(n!=null&&byNum(n).length){num=n;rest=m[2];if(byNum(n).length===1)pid=byNum(n)[0].id;else cand=byNum(n).map(p=>p.id)}}}}
 type=actOf(rest);
 if(!pid&&!cand.length&&!type&&!unknown)return null;return{pid,cand,num,type,unknown}}
const VS={on:false,text:'',state:'ready',toast:null};
function addVoice(pid,type){const g=cur();g.events.push({id:uid(),pid,type,q:g.q,t:0,src:'voice'});saveG(g)}
const pNm=id=>{const p=S.players.find(x=>x.id===id);return(p?'#'+p.num+' ':'')+pname(id)};
function toast(t,k){VS.toast={t,k,ts:Date.now()};setTimeout(()=>{if(V.n==='game'&&!VS.on){V.keep=1;render()}},4200)}
function handleVoice(tx,c){const g=cur(),r=parseCmd(tx,g);
 if(!r){V.vc={err:'Nicht verstanden: „'+tx+'“'};return toast('Nicht verstanden','err')}
 if(r.undo){V.vc={undo:1};return}
 if(r.err){V.vc={err:r.err};return toast('Spieler nicht gefunden','err')}
 if(r.pid&&r.type){if(c>0&&c<.6){V.vc={pid:r.pid,type:r.type,conf:1};return toast('Bitte bestätigen','warn')}addVoice(r.pid,r.type);return toast('✓ '+pNm(r.pid)+' · '+LBL[r.type]+' '+(SUB[r.type]||''),'ok')}
 if(r.type){const amb=r.cand&&r.cand.length;V.vc={need:'pid',type:r.type,cand:r.cand,note:r.unknown?'„'+r.unknown+'“ gibt es in diesem Spiel nicht. Bitte Spieler wählen.':amb?'Mehrere Spieler passen. Bitte wählen.':''};return toast(amb?'Spieler nicht eindeutig':r.unknown?'Spieler nicht gefunden':'Spieler fehlt','warn')}
 V.vc={need:'type',pid:r.pid,cand:r.cand};toast('Aktion fehlt','warn')}
/* Jede Aufnahme ist eine eigene Sitzung s. Alte Instanzen werden abgebrochen und ihre Handler entfernt, damit verspätete Ereignisse neue Sitzungen nicht stören. */
const VR={rec:null,cur:null,log:[],t:{start:1500,max:15000,retry:300}};
function vlog(m){VR.log.push(new Date().toLocaleTimeString()+' '+m);if(VR.log.length>40)VR.log.shift()}
function vrKill(){const o=VR.rec;VR.rec=null;if(o){o.onstart=o.onaudiostart=o.onspeechstart=o.onresult=o.onerror=o.onend=null;try{o.abort()}catch{}vlog('Instanz freigegeben')}}
function vrDone(s){if(!s||s.done)return;s.done=true;clearTimeout(s.wd);clearTimeout(s.mx);if(VR.cur===s)VR.cur=null;vrKill();VS.on=false;VS.state='process';
 const tx=(s.final||s.text||'').trim(),er=s.err;vlog('Sitzung beendet'+(er?' ('+er+')':'')+(s.cancel?' (abgebrochen)':''));
 if(s.cancel){}
 else if(er==='not-allowed'||er==='service-not-allowed')V.vc={err:'Mikrofon oder Spracherkennung ist nicht erlaubt. Erlaube den Zugriff in den iPad-Einstellungen (Safari bzw. Diktierfunktion) und für diese Seite.'};
 else if(er==='start-timeout'||er==='start-failed')V.vc={err:'Die Spracherkennung startet nicht. Sie lässt sich auf dem iPad manchmal erst nach einem Moment oder einem Neuladen der Seite wieder starten.'};
 else if(er&&er!=='no-speech'&&er!=='aborted')V.vc={err:'Spracherkennung fehlgeschlagen ('+er+'). Sie braucht meist eine Internetverbindung.'};
 else if(!tx){if(Date.now()-s.t0<1500){V.dict=1;V.dnote='Die Spracherkennung liefert hier nichts. Sprich stattdessen in das Feld, mit der Mikrofon-Taste der Tastatur.'}else{V.vc={err:'Nichts gehört. Bitte noch einmal sprechen.'};toast('Nichts gehört','err')}}
 else{try{handleVoice(tx,s.final?s.conf:0)}catch(e){V.vc={err:'Der Befehl konnte nicht verarbeitet werden.'}}}
 if(V.vc&&V.vc.err&&!s.cancel)V.vc.diag=VR.log.slice(-8);
 VS.state='ready';V.keep=1;if(V.id&&cur()){render();if(V.dict){const e=$('#dtx');if(e&&e.focus)e.focus()}}}
/* Jede Aufnahme ist eine eigene Sitzung mit frischer Erkennungs-Instanz. Ein erstes Endergebnis beendet die Sitzung sofort (ohne auf onend zu warten) und gibt die Instanz frei. */
function vrBegin(s){vrKill();const R=window.SpeechRecognition||window.webkitSpeechRecognition;let r;try{r=new R()}catch{vlog('new Fehler');s.err='start-failed';return vrDone(s)}
 VR.rec=r;const L=vlang(),ok=()=>VR.cur===s&&!s.done,retry=()=>{s.retried=true;vrKill();setTimeout(()=>{if(ok())vrBegin(s)},VR.t.retry)};
 r.lang=L==='en'?'en-US':L==='de'?'de-DE':(navigator.language||'de-DE');r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
 r.onstart=()=>{if(!ok())return;vlog('onstart');s.started=true;VS.state='listen';V.keep=1;render()};
 r.onaudiostart=()=>{if(!ok())return;vlog('audiostart');s.started=true};
 r.onspeechstart=()=>vlog('speechstart');
 r.onresult=e=>{if(!ok())return;const x=e.results[e.results.length-1];s.text=x[0].transcript;s.started=true;VS.text=s.text;const el=$('#vtxt');if(el)el.textContent=s.text;vlog('Ergebnis „'+s.text+'“'+(x.isFinal?' (final)':''));if(x.isFinal){s.final=s.text;s.conf=x[0].confidence;vrDone(s)}};
 r.onerror=e=>{vlog('error '+e.error);if(!ok())return;s.err=e.error;if(e.error!=='no-speech'&&e.error!=='aborted')vrDone(s)};
 r.onend=()=>{vlog('onend');if(ok())vrDone(s)};
 clearTimeout(s.wd);s.wd=setTimeout(()=>{if(s.done||s.started)return;vlog('kein Start nach '+VR.t.start+' ms');if(!s.retried)retry();else{s.err='start-timeout';vrDone(s)}},VR.t.start);
 vlog('start() Sprache '+r.lang);try{r.start()}catch(e){vlog('start() Fehler '+(e&&e.name));clearTimeout(s.wd);if(!s.retried)retry();else{s.err='start-failed';vrDone(s)}}}
function vrStart(){const old=VR.cur;if(old){old.cancel=true;vrDone(old)}
 const s={final:null,text:'',conf:0,err:null,started:false,done:false,retried:false,t0:Date.now()};VR.cur=s;VS.on=true;VS.state='start';VS.text='';V.keep=1;render();
 s.mx=setTimeout(()=>{if(!s.done)vrStop()},VR.t.max);vrBegin(s)}
function vrStop(){const s=VR.cur;if(!s)return;try{VR.rec.stop()}catch{return vrDone(s)}setTimeout(()=>{if(!s.done){vlog('stop ohne onend, beende');vrDone(s)}},1200)}
/* ---------- Teamdesign pro Mannschaft (Farbe, Logo, Foto) ---------- */
let TK='';const tkey=k=>(k||'').trim().toLowerCase();
const TH={all(){try{const a=JSON.parse(localStorage.getItem('hoops.themes')||'null');if(a)return a;const o=JSON.parse(localStorage.getItem('hoops.theme')||'null');return o?{'':o}:{}}catch{return{}}},
 own(k){return TH.all()[tkey(k)]||{}},get(k){const a=TH.all();return a[tkey(k)]||a['']||{}},
 set(k,t){const a=TH.all();a[tkey(k)]={...t,n:k};try{localStorage.setItem('hoops.themes',JSON.stringify(a));return true}catch{alert('Speicher voll. Bitte ein kleineres Bild wählen.');return false}},
 del(k){const a=TH.all();delete a[tkey(k)];try{localStorage.setItem('hoops.themes',JSON.stringify(a))}catch{}}};
const onCol=h=>{const n=parseInt(String(h).replace('#',''),16),r=n>>16&255,g=n>>8&255,b=n&255;return(.299*r+.587*g+.114*b)>150?'#111':'#fff'};
function themeTeam(){const g=V.id&&S.games.find(x=>x.id===V.id);if((V.n==='game'||V.n==='pstat')&&g)return g.team;if(V.n==='league'||V.n==='fix'){const l=lg();return l?l.own:''}return V.n==='theme'?TK:''}
function applyTheme(k){const t=TH.get(k),st=document.documentElement.style,c=/^#[0-9a-f]{6}$/i.test(t.c||'')?t.c:'#ff7a1a';st.setProperty('--o',c);st.setProperty('--on',onCol(c));st.setProperty('--logo',t.logo&&t.bg!==0?`url(${t.logo})`:'none')}
const tlogo=k=>{const t=TH.get(k);return t.logo?`<img class="tl" src="${t.logo}" alt="">`:''};
const banner=k=>{const t=TH.get(k);return t.photo?`<img class="ph" src="${t.photo}" alt="">`:''};
const imgTo=async(f,max,type,q)=>{const bm=await createImageBitmap(f),k=Math.min(1,max/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return c.toDataURL(type,q)};
function vTheme(){title('Teamdesign');const m=new Map([['','Standard (alle Mannschaften)']]);
 [...S.games.map(g=>g.team),...S.leagues.map(l=>l.own),...Object.values(TH.all()).map(x=>x.n)].filter(Boolean).forEach(n=>{if(!m.has(tkey(n)))m.set(tkey(n),n)});
 const t=TH.own(TK),c=t.c||'#ff7a1a',P=['#ff7a1a','#2f7bff','#e53935','#1fb36b','#8e44ec','#f5c518','#00b8d9','#e84393'];
 return `<div class="chips">${[...m].map(([k,n])=>`<button class="chip ${k===tkey(TK)?'on':''}" data-a="themet" data-t="${esc(k===''?'':n)}">${esc(n)}</button>`).join('')}</div>
 <div class="row" style="margin:10px 0"><input id="tn" placeholder="Neue Mannschaft" style="flex:1"><button class="btn" data-a="themeadd">Hinzufügen</button></div>
 ${banner(TK)}<div class="card"><b>Teamfarbe</b><div class="chips" style="margin:10px 0">${P.map(x=>`<button class="sw ${x.toLowerCase()===c.toLowerCase()?'on':''}" style="background:${x}" data-a="themec" data-c="${x}" aria-label="${x}"></button>`).join('')}</div><label>Eigene Farbe</label><input id="tc" type="color" value="${c}" style="width:90px;padding:3px"></div>
 <div class="card"><b>Vereinslogo</b><p class="mut">Im Spielstand und dezent im Hintergrund.</p><div class="row">${t.logo?`<img src="${t.logo}" style="height:64px;width:64px;object-fit:contain" alt="">`:''}<button class="btn" data-a="themelogo">${t.logo?'Logo ändern':'Logo wählen'}</button>${t.logo?`<button class="btn" data-a="themebg">Hintergrund: ${t.bg===0?'aus':'an'}</button><button class="btn d" data-a="themenologo">Entfernen</button>`:''}</div></div>
 <div class="card"><b>Mannschaftsfoto</b><p class="mut">Erscheint als Banner auf der Startseite und in der Liga-Ansicht dieser Mannschaft.</p><div class="row"><button class="btn" data-a="themephoto">${t.photo?'Foto ändern':'Foto wählen'}</button>${t.photo?'<button class="btn d" data-a="themenophoto">Entfernen</button>':''}</div></div>
 <button class="btn d" data-a="themedel">${TK===''?'Standard zurücksetzen':'Design dieser Mannschaft löschen'}</button>`}
/* ---------- Icons & Navigation ---------- */
const IC={home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c2.7 0 4.5 2 4.5 5"/>',trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',palette:'<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.1"/><circle cx="12" cy="7.5" r="1.1"/><circle cx="15.5" cy="10" r="1.1"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',swap:'<path d="M4 8h14l-3-3M20 16H6l3 3"/>',ball:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M6 5c3 3 3 11 0 14M18 5c-3 3-3 11 0 14"/>'};
const ic=k=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;
function drawTab(){let b=document.getElementById('tabbar');if(!b){b=document.createElement('nav');b.id='tabbar';b.className='tabbar';document.body.append(b)}
 const at={home:'home',new:'home',game:'home',pstat:'home',players:'players',leagues:'leagues',league:'leagues',fix:'leagues',season:'season',profile:'season',cmp:'season',theme:'theme'}[V.n]||'';
 b.innerHTML=[['home','Start','home'],['players','Spieler','users'],['leagues','Liga','trophy'],['season','Saison','chart'],['theme','Design','palette']].map(([v,t,i])=>`<button class="${at===v?'on':''}" data-a="go" data-v="${v}">${ic(i)}<span>${t}</span></button>`).join('')}
function scoreBar(g){return `<div class="score"><div>${tlogo(g.team)}<small>${esc(g.team)}</small><b>${tpts(g)}</b></div><div><div class="q">${[1,2,3,4].map(q=>`<button class="${g.q==q?'on':''}" data-a="q" data-q="${q}">Q${q}</button>`).join('')}</div></div><div><small>${esc(g.opp)}</small><b>${g.oppScore}</b><div class="op">${[1,2,3,-1].map(d=>`<button data-a="opp" data-d="${d}">${d>0?'+':'−'}${Math.abs(d)}</button>`).join('')}</div></div></div>`}
function vGame(){const g=cur();title(g.team+' – '+g.opp);const tab=V.tab||'b',oc=onc(g),ben=g.roster.filter(id=>!oc.includes(id));
 const tabs=`<div class="tabs">${[['b','Board'],['p','Spieler'],['w','Wechsel'],['x','Box Score']].map(([k,t])=>`<button class="btn ${tab==k?'p':''}" data-a="tab" data-t="${k}">${t}</button>`).join('')}</div>`;
 const bb=(k,c)=>`<button class="sb ${c}" data-a="pickp" data-t="${k}">${LBL[k]}<em>${SUB[k]||''}</em></button>`;
 const row=id=>{const on=oc.includes(id);return `<div class="gi"><div class="main"><b>${esc(pname(id))}</b> <small>${fmt(secOf(g,id))}</small><br><small>${stat(g,id).nsub}× eingewechselt</small></div><button class="btn s ${on?'d':'p'}" data-a="court" data-id="${id}">${on?'Auswechseln':'Einwechseln'}</button></div>`};
 const subBtn=`<div class="row" style="margin-bottom:10px"><button class="btn p sp" data-a="sub" style="min-height:58px">${ic('swap')} Auswechseln</button></div>`;
 const aT=['ft1','p2','p3','ft0','p20','p30','reb','oreb','dreb','ast','stl','blk','tov','pf'],pN=id=>{const p=S.players.find(x=>x.id===id);return(p?'#'+p.num+' ':'')+pname(id)};
 const vc=V.vc?`<div class="ov"><div class="card">${V.vc.err?`<b>Hinweis</b><p class="mut">${esc(V.vc.err)}</p>${V.vc.diag?`<pre class="diag">${esc(V.vc.diag.join('\n'))}</pre>`:''}<button class="btn p" data-a="dictopen" style="width:100%;margin-bottom:10px">Stattdessen diktieren</button>`:V.vc.undo?`<b>Letzte Aktion rückgängig machen?</b><br><br><button class="btn p" data-a="vcok" style="width:100%;min-height:58px">Rückgängig</button><br><br>`:V.vc.need==='pid'?`<b>Welcher Spieler? (${LBL[V.vc.type]} ${SUB[V.vc.type]||''})</b>${V.vc.note?`<p class="mut">${esc(V.vc.note)}</p>`:''}<div class="pgp">${((V.vc.cand&&V.vc.cand.length)?V.vc.cand:g.roster).map(id=>`<button class="sb" data-a="vcpid" data-id="${id}">${esc(pN(id))}</button>`).join('')}<button class="sb" data-a="vcpid" data-id="other">Anderer Spieler</button></div>`:V.vc.need==='type'?`<b>Welche Aktion für ${esc(pN(V.vc.pid))}?</b><div class="pgp">${aT.map(k=>`<button class="sb ${/1|2|3/.test(k)&&!/0/.test(k)?'h':/0/.test(k)?'x':''}" data-a="vctype" data-t="${k}">${LBL[k]}<em>${SUB[k]||''}</em></button>`).join('')}</div>`:`<b>Eintragen? (Erkennung unsicher)</b><p style="font-size:24px">${esc(pN(V.vc.pid))} – ${LBL[V.vc.type]} ${SUB[V.vc.type]||''}</p><button class="btn p" data-a="vcok" style="width:100%;min-height:58px">Bestätigen</button><br><br>`}<button class="btn" data-a="vcx" style="width:100%">${V.vc.err?'Schließen':'Abbrechen'}</button></div></div>`:'';
 const lv=[...g.events].reverse().find(e=>e.src==='voice'),vsheet=VS.on?`<div class="vsheet"><div class="wave">${[0,1,2,3,4,5,6,7,8].map(i=>`<i style="animation-delay:${i*.09}s"></i>`).join('')}</div><div id="vtxt" class="vtxt">${esc(VS.text)||(VS.state==='start'?'Mikrofon startet …':VS.state==='process'?'Wird verarbeitet …':'Ich höre zu …')}</div><div class="row"><button class="btn p sp" data-a="mic">Fertig</button><button class="btn" data-a="micx">Abbrechen</button></div></div>`:'',
 fab=`<button class="fab2" data-a="dictopen" aria-label="Diktieren">⌨</button><button class="fab ${VS.on?'rec':''}" data-a="mic" aria-label="Spracheingabe">${ic('mic')}</button>`;
 const vbar=`${lv?`<div class="card vlast"><small>Zuletzt per Sprache</small><div class="row"><b class="sp">${esc(pN(lv.pid))} · ${LBL[lv.type]} ${SUB[lv.type]||''}</b><button class="btn s" data-a="undov" data-id="${lv.id}">↶ Rückgängig</button></div></div>`:''}<div class="chips" style="margin-bottom:12px"><small style="align-self:center">Sprachbefehle:</small>${[['auto','Auto'],['de','Deutsch'],['en','English']].map(([k,t])=>`<button class="chip ${vlang()===k?'on':''}" data-a="vlang" data-l="${k}">${t}</button>`).join('')}</div>`;
 const dict=V.dict?`<div class="ov"><div class="card"><b>Befehl diktieren</b>${V.dnote?`<p style="color:var(--o);font-weight:700">${esc(V.dnote)}</p>`:''}${VS.toast&&Date.now()-VS.toast.ts<6000?`<p class="vtoast-i ${VS.toast.k}" style="font-weight:700">${esc(VS.toast.t)}</p>`:''}<p class="mut">Tippe auf das <b>Mikrofon-Symbol der iPad-Tastatur</b> und sprich zum Beispiel „Nummer 7 Dreier“ oder „Number 7 scores from three“. Dann auf <b>Eintragen</b> tippen.</p><input id="dtx" autocomplete="off" autocapitalize="off" autocorrect="off" placeholder="Nummer 7 Dreier" style="width:100%;font-size:22px"><br><br><div class="row"><button class="btn p sp" data-a="dok" style="min-height:54px">Eintragen</button><button class="btn" data-a="dx">Fertig</button></div></div></div>`:'';
 let body;
 if(tab==='b')body=`${subBtn}${vbar}<div class="card"><small>Auf dem Feld (${oc.length})</small><div class="chips" style="margin-top:6px">${oc.map(id=>`<button class="chip on" data-a="pl" data-id="${id}">${esc(pname(id))}</button>`).join('')||'<span class="mut">Niemand – unter „Wechsel“ einwechseln</span>'}</div></div>
 <div class="sg g3">${bb('ft1','h')}${bb('p2','h')}${bb('p3','h')}${bb('ft0','x')}${bb('p20','x')}${bb('p30','x')}</div>
 <div class="sg g4">${['reb','oreb','dreb','ast','stl','blk','tov','pf'].map(k=>bb(k,'')).join('')}</div>
 <button class="btn p" data-a="undoall" style="width:100%;min-height:54px">↶ Letzte Aktion rückgängig</button>
 <div class="card log" style="margin-top:12px"><small>Letzte Aktionen – Namen antippen = Spieler ändern</small>${g.events.map((e,i)=>[e,i]).slice(-6).reverse().map(([e,i])=>`<div><span>Q${e.q} · <b data-a="reas" data-i="${i}" style="color:var(--o)">${esc(pname(e.pid))}</b> · ${LBL[e.type]} ${SUB[e.type]||''}</span><button class="btn s d" data-a="delev" data-i="${i}">✕</button></div>`).join('')||'<div class="mut">Noch keine Aktionen</div>'}</div>`;
 else if(tab==='p')body=`<div class="pg">${g.roster.map(id=>{const p=S.players.find(x=>x.id===id)||{name:'(gelöscht)',num:'?'},s=stat(g,id),on=oc.includes(id);
  return `<div class="pc ${on?'on':''}" data-a="pl" data-id="${id}"><div class="top"><div class="av">${p.pic?`<img src="${p.pic}">`:esc(p.num)}</div><div><b>${esc(p.name)}</b><br><small>#${esc(p.num)}</small></div><div class="pt">${s.pts}</div></div><div class="mini"><span>REB ${s.rb}</span><span>AST ${s.ast}</span><span>STL ${s.stl}</span><span>BLK ${s.blk}</span><span>PF ${s.pf}</span></div><div class="row"><button class="btn s ${on?'p':''} sp" data-a="court" data-id="${id}">${on?'Auf dem Feld':'Bank'}</button><small>${fmt(s.sec)}</small></div></div>`}).join('')}</div>`;
 else if(tab==='w')body=`${subBtn}<h2>Auf dem Feld</h2>${oc.map(row).join('')||'<p class="mut">Niemand. Tippe bei der Bank auf „Einwechseln“.</p>'}<h2>Bank</h2>${ben.map(row).join('')||'<p class="mut">Niemand</p>'}
 <h2>Einsatzzeiten (Spielminuten)</h2><div class="card log"><small>Minute antippen = korrigieren</small>${g.mt.map((e,i)=>[e,i]).reverse().slice(0,40).map(([e,i])=>`<div><span>${e.k==='in'?'⇥ ein':'⇤ aus'} · ${esc(pname(e.pid))} · <b data-a="mtedit" data-i="${i}" style="color:var(--o)">${tfm(g,e.t)}</b></span><button class="btn s d" data-a="delmt" data-i="${i}">✕</button></div>`).join('')||'<div class="mut">Noch keine Zeiten erfasst</div>'}${g.sw.length?'<small>Frühere Eingaben (Dauer):</small>'+g.sw.map((e,i)=>`<div><span>${esc(pname(e.pid))} · ${fmt(e.sec)}</span><button class="btn s d" data-a="delsub" data-i="${i}">✕</button></div>`).join(''):''}</div><button class="btn" data-a="undosub">↶ Letzten Wechsel rückgängig</button>`;
 else body=box(g);
 const sw=V.sw?`<div class="ov"><div class="card"><b>${V.sw.s==='out'?'Wer geht raus?':V.sw.s==='in'?'Wer kommt rein? (für '+esc(pname(V.sw.o))+')':'In welcher Spielminute?'}</b>${V.sw.s==='out'?`<div class="pgp">${oc.map(id=>`<button class="sb" data-a="swo" data-id="${id}">${esc(pname(id))}</button>`).join('')||'<span class="mut">Niemand auf dem Feld</span>'}</div>`:V.sw.s==='in'?`<div class="pgp">${ben.map(id=>`<button class="sb h" data-a="swi" data-id="${id}">${esc(pname(id))}</button>`).join('')||'<span class="mut">Keine Ersatzspieler</span>'}<button class="sb" data-a="swi" data-id="">Ohne Ersatz</button></div>`:`<div class="chips" style="margin-bottom:10px">${[['down','Restzeit (Hallenuhr)'],['up','Spielminute']].map(([k,t])=>`<button class="chip ${tmode(g)===k?'on':''}" data-a="tmode" data-m="${k}">${t}</button>`).join('')}</div><p class="mut">${V.sw.o?'Raus: <b>'+esc(pname(V.sw.o))+'</b>':''}${V.sw.o&&V.sw.n?' · ':''}${V.sw.n?'Rein: <b>'+esc(pname(V.sw.n))+'</b>':''}<br>${tmode(g)==='down'?'Restzeit im Viertel, wie auf der Hallenuhr:':'Spielminute des Wechsels (aufwärts):'}</p>${tmode(g)==='down'?`<label>Viertel</label><select id="swq">${[1,2,3,4].map(q=>`<option ${g.q==q?'selected':''}>${q}</option>`).join('')}</select>`:''}<div class="row" style="margin-top:8px"><input id="swm" inputmode="numeric" placeholder="Min" style="width:100px;font-size:30px;text-align:center"><b style="font-size:30px">:</b><input id="sws" inputmode="numeric" placeholder="Sek" style="width:100px;font-size:30px;text-align:center"></div><br><button class="btn p" data-a="swok" style="width:100%;min-height:54px">Wechsel speichern</button>`}<br><br><button class="btn" data-a="swx" style="width:100%">Abbrechen</button></div></div>`:'';
 const lvp=V.lv?`<div class="ov"><div class="card"><b>Eltern-Livelink</b>${!lvUrl()?`<p class="mut">Einmalig: Adresse deiner Firebase-Datenbank eintragen.</p><input id="lurl" placeholder="https://…firebasedatabase.app" style="width:100%"><br><br><button class="btn p" data-a="livesave">Speichern</button>`:g.live?`<p>Link aktiv. Zuschauer sehen Spielstand, Statistiken und Spielverlauf, sonst nichts, und können nichts ändern.</p><input readonly value="${esc(lvLink(g))}" style="width:100%" onclick="this.select()"><div class="row" style="margin-top:10px"><button class="btn p" data-a="livecopy">Link teilen / kopieren</button><button class="btn" data-a="livenames">Anzeige: ${g.live.names==='num'?'nur Nummer':'Vorname + Nummer'}</button></div><p class="mut"><small>${LV.ok===false?'Senden fehlgeschlagen (offline?). Beim nächsten Eintrag wird es erneut versucht.':LV.ok?'Zuletzt erfolgreich gesendet.':'Wird beim nächsten Eintrag gesendet.'}</small></p><button class="btn d" data-a="liveoff">Link deaktivieren</button>`:`<p>Erzeugt einen Link zum Mitverfolgen dieses Spiels. Gezeigt werden Rückennummer und Vorname, keine Fotos. Du kannst ihn jederzeit deaktivieren.</p><button class="btn p" data-a="liveon">Link erstellen</button> <button class="btn" data-a="livecfg">Server ändern</button>`}<br><br><button class="btn" data-a="livex" style="width:100%">Schließen</button></div></div>`:'';
 const pk=V.pick?`<div class="ov"><div class="card"><b>${V.pick.re!=null?'Richtigen Spieler wählen':LBL[V.pick.t]+' '+(SUB[V.pick.t]||'')+' – wer?'}</b><div class="pgp">${[...oc,...ben].map(id=>`<button class="sb ${oc.includes(id)?'h':''}" data-a="assign" data-id="${id}">${esc(pname(id))}</button>`).join('')}<button class="sb" data-a="assign" data-id="other">Anderer Spieler</button></div><button class="btn" data-a="cancelpick" style="width:100%">Abbrechen</button></div></div>`:'';
 return `${scoreBar(g)}${tabs}${body}<div class="row" style="margin-top:14px">${g.status!=='final'?'<button class="btn p" data-a="finish">Spiel abschließen</button>':'<span class="badge W">Abgeschlossen</span>'}<button class="btn" data-a="exg" data-id="${g.id}">CSV</button><button class="btn" data-a="liveopen">Eltern-Link${g.live?' ●':''}</button><button class="btn" data-a="exev" data-id="${g.id}">Aktionen (JSON)</button><button class="btn" data-a="go" data-v="home">Zurück</button></div>${pk}${sw}${lvp}${vc}${tab==='b'?fab+vsheet+(VS.toast&&Date.now()-VS.toast.ts<4000?`<div class="vtoast ${VS.toast.k}">${esc(VS.toast.t)}</div>`:''):''}${dict}`}
function box(g){const rows=gids(g).map(id=>[pname(id),stat(g,id)]),tot=T.reduce((o,k)=>(o[k]=rows.reduce((a,r)=>a+r[1][k],0),o),{});fin(tot,rows.reduce((a,r)=>a+r[1].sec,0));
 const l=(n,s)=>`<tr><td>${esc(n)}</td><td>${fmt(s.sec)}</td><td>${s.pts}</td><td>${s.fgM}/${s.fgA}</td><td>${s.p3}/${s.p3A}</td><td>${s.ft1}/${s.ftA}</td><td>${s.rb}</td><td>${s.ast}</td><td>${s.stl}</td><td>${s.blk}</td><td>${s.tov}</td><td>${s.pf}</td></tr>`;
 return `<div class="tw"><table><thead><tr>${['Spieler','MIN','PTS','FG','3P','FT','REB','AST','STL','BLK','TO','PF'].map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>l(...r)).join('')}</tbody><tfoot>${l('Team',tot)}</tfoot></table></div>
 <h2>Einsatzzeit</h2><div class="tw"><table><thead><tr><th>Spieler</th><th>Gesamt (Min)</th><th>Einw.</th><th>Intervalle (Spielminute)</th></tr></thead><tbody>${g.roster.map(id=>{const s=stat(g,id);return `<tr><td>${esc(pname(id))}</td><td>${fmt(s.sec)}</td><td>${s.nsub}</td><td>${s.iv.map(([a,b])=>tfm(g,a,1)+'–'+(b==null?'…':tfm(g,b,1))).join(', ')||'–'}</td></tr>`}).join('')}</tbody></table></div>`}
function vPstat(){const g=cur(),id=V.pid,p=S.players.find(x=>x.id===id)||{name:'(gelöscht)',num:'?'},s=stat(g,id),i=g.roster.indexOf(id),on=onc(g).includes(id);title('#'+p.num+' '+p.name);
 const b=(k,c)=>`<button class="sb ${c}" data-a="ev" data-t="${k}">${LBL[k]}<em>${SUB[k]||s[k]}</em>${SUB[k]?`<em>${s[k]}×</em>`:''}</button>`;
 const mine=g.events.map((e,ix)=>[e,ix]).filter(x=>x[0].pid===id).reverse().slice(0,6);
 return `${scoreBar(g)}<div class="row"><button class="btn" data-a="back">‹ Übersicht</button><button class="btn" data-a="nav" data-d="-1">‹</button><button class="btn" data-a="nav" data-d="1">›</button><b class="sp" style="font-size:26px;text-align:center">${s.pts} Pkt</b><button class="btn ${on?'p':''}" data-a="court" data-id="${id}">${on?'Auf dem Feld':'Bank'} <small data-m="${id}">${fmt(secOf(g,id))}</small></button></div><br>
 <div class="sg g3">${b('ft1','h')}${b('p2','h')}${b('p3','h')}${b('ft0','x')}${b('p20','x')}${b('p30','x')}</div>
 <div class="sg g4">${['reb','oreb','dreb','ast','stl','blk','tov','pf'].map(k=>b(k,'')).join('')}</div>
 <div class="row"><button class="btn p sp" data-a="undo" style="min-height:58px">↶ Letzte Aktion rückgängig</button></div>
 <div class="card log" style="margin-top:12px"><small>FT ${s.ft1}/${s.ftA} ${fp(pc(s.ft1,s.ftA))} · 2P ${s.p2}/${s.p2A} ${fp(pc(s.p2,s.p2A))} · 3P ${s.p3}/${s.p3A} ${fp(pc(s.p3,s.p3A))} · FG ${s.fgM}/${s.fgA} ${fp(pc(s.fgM,s.fgA))}</small>${mine.map(([e,ix])=>`<div><span>Q${e.q} · ${LBL[e.type]} ${SUB[e.type]||''}</span><button class="btn s d" data-a="delev" data-i="${ix}">✕</button></div>`).join('')||'<div class="mut">Noch keine Aktionen</div>'}</div>`}
function vSeason(){title('Saisonstatistiken');const gs=fgames(),all=S.games.filter(g=>g.status==='final').sort((a,b)=>a.date.localeCompare(b.date));
 const ps=S.players.filter(p=>!F.pl.length||F.pl.includes(p.id));let rows=ps.map(p=>row(p,gs)).filter(r=>r.gp>0);
 rows.sort((a,b)=>((b[R.k]??-1)-(a[R.k]??-1))*-R.dir*-1||0);rows.sort((a,b)=>R.dir*((a[R.k]??-1)-(b[R.k]??-1)));
 const mx=Math.max(1,...rows.map(r=>r[R.k]||0)),nm=COLS.find(c=>c[1]===R.k)[0];
 return `<div class="card"><div class="row"><select data-a="fm">${[['all','Gesamte Saison'],['last','Letzte X Spiele'],['range','Zeitraum'],['pick','Bestimmte Spiele']].map(([v,t])=>`<option value="${v}" ${F.mode===v?'selected':''}>${t}</option>`).join('')}</select>
 ${F.mode==='last'?`<input id="fn" type="number" min="1" value="${F.n}" style="width:80px">`:''}${F.mode==='range'?`<input id="ff" type="date" value="${F.from}"><input id="ft" type="date" value="${F.to}">`:''}<span class="mut">${gs.length} Spiele</span></div>
 ${F.mode==='pick'?`<div class="chips" style="margin-top:8px">${all.map(g=>`<button class="chip ${F.picks.includes(g.id)?'on':''}" data-a="fpick" data-id="${g.id}">${fd(g.date)} ${esc(g.opp)}</button>`).join('')}</div>`:''}
 <div class="chips" style="margin-top:8px">${S.players.map(p=>`<button class="chip ${F.pl.includes(p.id)?'on':''}" data-a="fpl" data-id="${p.id}">${esc(p.name)}</button>`).join('')}</div></div>
 ${rows.length?`<h2>Rangliste: ${nm}</h2><div class="card">${rows.map(r=>`<div class="bar"><span>${esc(r.p.name)}</span><i style="width:${(r[R.k]||0)/mx*55}%"></i><b>${cell(R.k,r[R.k])}</b></div>`).join('')}</div>
 <div class="row"><b class="sp">Tabelle (Spaltenkopf antippen = sortieren)</b><button class="btn s p" data-a="cmp">Vergleichen (${CMP.length})</button><button class="btn s" data-a="exs">CSV</button></div><br>
 <div class="tw"><table><thead><tr><th>Spieler</th>${COLS.map(c=>`<th class="${R.k===c[1]?'s':''}" data-a="sort" data-k="${c[1]}">${c[0]}${R.k===c[1]?(R.dir<0?' ▼':' ▲'):''}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><td><input type="checkbox" data-a="cmpt" data-id="${r.p.id}" ${CMP.includes(r.p.id)?'checked':''}> <span data-a="prof" data-id="${r.p.id}" style="color:var(--o)">${esc(r.p.name)}</span></td>${COLS.map(c=>`<td>${cell(c[1],r[c[1]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p class="mut">Keine Daten. Schließe ein Spiel ab, damit es in die Saisonstatistik einfließt.</p>'}`}
function chart(vals,labels,t){const w=300,h=110,mx=Math.max(1,...vals),bw=w/Math.max(vals.length,1);
 return `<div class="card"><b>${t}</b><svg viewBox="0 0 ${w} ${h+16}" width="100%">${vals.map((v,i)=>{const bh=v/mx*h;return `<rect x="${i*bw+3}" y="${h-bh}" width="${Math.max(bw-6,2)}" height="${bh}" rx="3" fill="#ff7a1a"/><text x="${i*bw+bw/2}" y="${h-bh-2}" text-anchor="middle">${Number.isInteger(v)?v:v.toFixed(1)}</text><text x="${i*bw+bw/2}" y="${h+11}" text-anchor="middle">${labels[i]}</text>`}).join('')}</svg></div>`}
let PF={m:'all',from:'',to:''};
const allg=pid=>S.games.filter(x=>x.status==='final').sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created).filter(x=>played(stat(x,pid)));
function pgames(pid){let g=allg(pid);const n={l3:3,l5:5,l10:10}[PF.m];if(n)g=g.slice(-n);
 if(PF.m==='month'){const d=new Date(Date.now()-30*864e5).toISOString().slice(0,10);g=g.filter(x=>x.date>=d)}
 if(PF.m==='range')g=g.filter(x=>(!PF.from||x.date>=PF.from)&&(!PF.to||x.date<=PF.to));return g}
const idx=s=>s.pts+s.rb+s.ast+s.stl+s.blk-s.tov-s.pf*.5;
function vProfile(){const p=S.players.find(x=>x.id===V.pid);title(p.name);const gs=pgames(p.id),r=row(p,gs),
 bv=allg(p.id).map(g=>idx(stat(g,p.id))),mean=bv.reduce((a,x)=>a+x,0)/(bv.length||1),sd=Math.max(Math.sqrt(bv.reduce((a,x)=>a+(x-mean)**2,0)/(bv.length||1)),.2*Math.abs(mean),1.5),
 pg=gs.map(g=>{const s=stat(g,p.id),v=idx(s),z=bv.length>=3?(v-mean)/sd:0;return{g,s,v,c:z>=.7?'rg':z<=-.7?'rr':'rn'}}),
 lb=pg.map(x=>x.g.date.slice(8)+'.'+x.g.date.slice(5,7)),h=Math.floor(pg.length/2),avg=a=>a.reduce((x,y)=>x+y.v,0)/(a.length||1);
 let tr='Zu wenige Spiele für einen Trend (mindestens 4).';if(pg.length>=4){const d=avg(pg.slice(-h))-avg(pg.slice(0,h)),th=Math.max(1.5,.1*Math.abs(mean));tr=d>=th?'↗ Wird besser':d<=-th?'↘ Wird schlechter':'→ Bleibt ungefähr gleich'}
 const best=[...pg].sort((a,b)=>b.v-a.v).slice(0,3),per=[['l3','Letzte 3'],['l5','Letzte 5'],['l10','Letzte 10'],['month','Letzter Monat'],['all','Gesamte Saison'],['range','Zeitraum']],
 cd=(l,k)=>`<div><small>${l}</small><b>${cell(k,r[k])}</b></div>`,q=(a,b)=>fp(pc(a,b));
 return `<button class="btn" data-a="go" data-v="season">‹ Saison</button><div class="phead"><div class="pav">${p.pic?`<img src="${p.pic}">`:esc(p.num)}</div><div class="pinfo"><div class="pnum">#${esc(p.num)}</div><h1>${esc(p.name)}</h1><div class="mut">${(p.pos||[]).join(' · ')} ${p.height?'· '+esc(p.height)+' cm':''} ${p.birth?'· '+age(p.birth)+' J.':''}</div><div class="pkpi"><div><b>${r.ppg.toFixed(1)}</b><small>PPG</small></div><div><b>${r.rpg.toFixed(1)}</b><small>RPG</small></div><div><b>${r.apg.toFixed(1)}</b><small>APG</small></div><div><b>${fp(r.fgp)}</b><small>FG%</small></div></div></div></div>
 <div class="chips">${per.map(([k,t])=>`<button class="chip ${PF.m===k?'on':''}" data-a="pfm" data-m="${k}">${t}</button>`).join('')}</div>
 ${PF.m==='range'?`<div class="row" style="margin-top:8px"><input id="pf1" type="date" value="${PF.from}"><input id="pf2" type="date" value="${PF.to}"></div>`:''}
 <div class="card" style="margin-top:10px"><b>${tr}</b><br><small>${pg.length} Spiele im Zeitraum. Verglichen wird die neuere mit der älteren Hälfte (Leistungsindex).</small>${best.length?`<br><small>Beste Spiele: ${best.map(b=>`${fd(b.g.date)} ${esc(b.g.opp)} (${b.s.pts} P, ${b.s.rb} R, ${b.s.ast} A)`).join(' · ')}</small>`:''}</div>
 <div class="cards">${COLS.map(c=>cd(c[0],c[1])).join('')}</div>
 ${chart(pg.map(x=>Math.max(0,+x.v.toFixed(1))),lb,'Leistungsindex pro Spiel')}${chart(pg.map(x=>x.s.pts),lb,'Punkte pro Spiel')}${chart(pg.map(x=>x.s.rb),lb,'Rebounds pro Spiel')}${chart(pg.map(x=>x.s.ast),lb,'Assists pro Spiel')}${chart(pg.map(x=>+(x.s.sec/60).toFixed(1)),lb,'Spielminuten pro Spiel')}
 <h2>Spiele</h2><div class="tw"><table><thead><tr>${['Datum','Gegner','Bewertung','MIN','PTS','REB','AST','STL','BLK','TO','PF','FG%','3P%','FT%'].map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${pg.map(({g,s,c})=>`<tr class="${c}"><td>${fd(g.date)}</td><td>${esc(g.opp)}</td><td>${c==='rg'?'▲ gut':c==='rr'?'▼ schwach':'● normal'}</td><td>${fmt(s.sec)}</td><td>${s.pts}</td><td>${s.rb}</td><td>${s.ast}</td><td>${s.stl}</td><td>${s.blk}</td><td>${s.tov}</td><td>${s.pf}</td><td>${q(s.fgM,s.fgA)}</td><td>${q(s.p3,s.p3A)}</td><td>${q(s.ft1,s.ftA)}</td></tr>`).join('')}</tbody></table></div>
 <p class="mut"><small>Bewertung: Leistungsindex = PTS + REB + AST + STL + BLK − TO − ½ PF, verglichen mit dem eigenen Durchschnitt des Spielers (ab 3 Spielen). Sie ergänzt die Zahlen und ersetzt sie nicht.</small></p>`}
function vCmp(){title('Vergleich');const gs=fgames(),rs=CMP.map(id=>S.players.find(p=>p.id===id)).filter(Boolean).map(p=>row(p,gs));
 return `<button class="btn" data-a="go" data-v="season">‹ Saison</button><br><br><div class="tw"><table><thead><tr><th></th>${rs.map(r=>`<th>${esc(r.p.name)}</th>`).join('')}</tr></thead><tbody>${COLS.map(([l,k])=>{const v=rs.map(r=>r[k]).filter(x=>x!=null),b=v.length?(LOW.includes(k)?Math.min(...v):Math.max(...v)):null;return `<tr><td>${l}</td>${rs.map(r=>`<td class="${r[k]!=null&&r[k]===b&&rs.length>1?'best':''}">${cell(k,r[k])}</td>`).join('')}</tr>`}).join('')}</tbody></table></div>`}
const APP_VER='16 (Sprache: Diktat-Fallback, Diagnose)';
function vBackup(){title('Datensicherung');return `<div class="card"><b>App-Version</b><p class="mut">Version ${APP_VER}</p><button class="btn" data-a="appupd">App aktualisieren (Dateien erneuern)</button><p class="mut"><small>Braucht Internet. Deine Spiele und Spieler bleiben erhalten.</small></p></div><div class="card"><b>Mikrofon-Diagnose</b><pre class="diag">${esc(VR.log.join('\n'))||'Noch keine Aufnahme.'}</pre></div><div class="card"><p>Alle Daten liegen lokal auf diesem Gerät (IndexedDB) und werden nach jeder Aktion automatisch gespeichert.</p><div class="row"><button class="btn p" data-a="exall">Alles als JSON exportieren</button><button class="btn" data-a="imp">JSON importieren</button><button class="btn" data-a="exs">Saison als CSV</button></div><p class="mut">Import fügt Spieler und Spiele per ID hinzu bzw. ersetzt gleiche IDs – nichts wird doppelt gezählt.</p></div>`}
/* ---------- Export ---------- */
function dl(name,txt,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type}));a.download=name;document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},500)}
const csv=rows=>'\ufeff'+rows.map(r=>r.map(c=>'"'+String(c??'').replace(/"/g,'""')+'"').join(';')).join('\n');
const SH=['Spieler','Nr','MIN','PTS','FT','FTA','2P','2PA','3P','3PA','REB','OREB','DREB','AST','STL','BLK','TO','PF'];
function gameCsv(g){return csv([['Datum',g.date,'Team',g.team,'Gegner',g.opp,'Ergebnis',tpts(g)+':'+g.oppScore],SH,...gids(g).map(id=>{const s=stat(g,id),p=S.players.find(x=>x.id===id)||{num:''};return[pname(id),p.num,(s.sec/60).toFixed(1),s.pts,s.ft1,s.ftA,s.p2,s.p2A,s.p3,s.p3A,s.reb+s.oreb+s.dreb,s.oreb,s.dreb,s.ast,s.stl,s.blk,s.tov,s.pf]})])}
/* ---------- Aktionen ---------- */
const go=(n,x={})=>{$('#drawer').hidden=true;V={n,...x};render()};
const act={
 menu(){const d=$('#drawer');d.hidden=!d.hidden},go:(d)=>go(d.v),
 new(){NEW={};go('new')},nsel(d){NEW.team=$('#nt').value;NEW.opp=$('#no').value;NEW.date=$('#nd').value;NEW.q=$('#nq').value;NEW.m[d.id]={2:1,1:0,0:2}[NEW.m[d.id]??2];render()},
 async create(){const ro=Object.keys(NEW.m||{}).filter(k=>NEW.m[k]>0);if(!ro.length)return alert('Bitte mindestens einen Spieler wählen.');const q=Math.max(1,+$('#nq').value||10)*60;
  const g={id:uid(),created:Date.now(),status:'draft',team:$('#nt').value.trim()||'Heim',opp:$('#no').value.trim()||'Gegner',date:$('#nd').value||today(),roster:ro,events:[],tmode:'down',sw:[],mt:ro.filter(k=>NEW.m[k]===1).map(k=>({id:uid(),pid:k,k:'in',t:0})),on:ro.filter(k=>NEW.m[k]===1),n0:{},v4:1,oppScore:0,q:1,qlen:q,clock:q,run:false,last:0};
  await saveG(g);S.games.push(g);if(NEW.fix){const l=S.leagues.find(x=>x.id===NEW.fix.lid),f=l&&l.games.find(x=>x.id===NEW.fix.fid);if(f){f.gid=g.id;await put('league',l)}}go('game',{id:g.id,tab:'b'})},
 open(d){go('game',{id:d.id,tab:'b'})},
 async delg(d){const g=S.games.find(x=>x.id===d.id);if(!confirm(`Spiel gegen ${g.opp} wirklich löschen? Die Saisonstatistik wird angepasst.`))return;await del('games',d.id);S.games=S.games.filter(x=>x.id!==d.id);render()},
 tab(d){V.tab=d.t;render()},pl(d){go('pstat',{id:V.id,pid:d.id})},back(){go('game',{id:V.id,tab:'p'})},
 nav(d){const g=cur(),i=(g.roster.indexOf(V.pid)+ +d.d+g.roster.length)%g.roster.length;V.pid=g.roster[i];render()},

 sub(){V.sw={s:'out'};V.keep=1;render()},swo(d){V.sw={s:'in',o:d.id};V.keep=1;render()},swx(){V.sw=null;V.keep=1;render()},



 q(d){const g=cur();g.q=+d.q;saveG(g);V.keep=1;render()},

 async delsub(d){const g=cur(),e=g.sw[+d.i];if(e.k==='sub'){if(e.inn)g.on=g.on.filter(x=>x!==e.inn);if(!g.on.includes(e.pid))g.on.push(e.pid)}g.sw.splice(+d.i,1);await saveG(g);V.keep=1;render()},

 subt(d){const g=cur(),e=g.sw[+d.i],v=prompt('Spielzeit dieser Phase (mm:ss)',fmt(e.sec)),m=v&&v.match(/^(\d+)(?::(\d{1,2}))?$/);if(m&&(+m[2]||0)<60){e.sec=(+m[1])*60+(+m[2]||0);saveG(g);V.keep=1;render()}},

 newl(){const n=$('#ln').value.trim(),o=$('#lo').value.trim();if(!n||!o)return alert('Bitte Liga und eigene Mannschaft eintragen.');const l={id:uid(),name:n,season:$('#ls').value.trim(),own:o,teams:[o],games:[],pw:2,pl:1};S.leagues.push(l);put('league',l);go('league',{lid:l.id})},
 openl(d){go('league',{lid:d.id})},
 async dell(d){if(!confirm('Liga mit allen Spielplan-Einträgen löschen? (Aufgezeichnete Spiele bleiben erhalten.)'))return;await del('league',d.id);S.leagues=S.leagues.filter(x=>x.id!==d.id);render()},
 newf(){go('fix',{lid:V.lid,fid:'new'})},editf(d){go('fix',{lid:V.lid,fid:d.id})},
 async savef(){const l=lg(),h=canon(l,$('#fh').value.trim()),a=canon(l,$('#fa').value.trim());if(!h||!a||h.toLowerCase()===a.toLowerCase())return alert('Bitte zwei verschiedene Mannschaften eintragen.');
  const hs=$('#fhs').value.trim(),as=$('#fas').value.trim();if((hs==='')!==(as===''))return alert('Bitte beide Ergebnisse eintragen oder beide leer lassen.');
  const o=V.fid==='new'?{id:uid(),src:'manual'}:l.games.find(x=>x.id===V.fid);Object.assign(o,{date:$('#fd').value,time:$('#ft2').value,home:h,away:a,venue:$('#fv').value.trim(),hs,as});
  [h,a].forEach(n=>{if(!l.teams.includes(n))l.teams.push(n)});if(V.fid==='new')l.games.push(o);await put('league',l);go('league',{lid:l.id})},
 async delf(){const l=lg();if(!confirm('Spiel aus dem Spielplan löschen?'))return;l.games=l.games.filter(x=>x.id!==V.fid);await put('league',l);go('league',{lid:l.id})},
 async addteam(){const l=lg(),n=$('#lt').value.trim();if(n&&!l.teams.some(t=>t.toLowerCase()===n.toLowerCase())){l.teams.push(n);await put('league',l)}render()},
 async delteam(d){const l=lg();if(l.games.some(f=>f.home===d.t||f.away===d.t))return alert('Diese Mannschaft hat Spiele im Spielplan. Lösche zuerst diese Spiele.');if(isOwn(l,d.t))return alert('Die eigene Mannschaft kann nicht entfernt werden.');l.teams=l.teams.filter(x=>x!==d.t);await put('league',l);render()},
 startf(d){const l=lg(),f=l.games.find(x=>x.id===d.id);NEW={team:l.own,opp:isOwn(l,f.home)?f.away:f.home,date:f.date||today(),fix:{lid:l.id,fid:f.id}};go('new')},
 icsimp(){$('#ics').click()},
 liveopen(){V.lv=1;V.keep=1;render()},livex(){V.lv=0;V.keep=1;render()},
 livesave(){const u=($('#lurl').value||'').trim().replace(/\/+$/,'');if(!/^https:\/\/[a-z0-9.-]+\.(firebasedatabase\.app|firebaseio\.com)$/i.test(u))return alert('Bitte die Datenbank-Adresse so eintragen: https://NAME-default-rtdb.…firebasedatabase.app');try{localStorage.setItem('hoops.live',u)}catch{}V.keep=1;render()},
 livecfg(){try{localStorage.removeItem('hoops.live')}catch{}V.keep=1;render()},
 async liveon(){const g=cur(),b=crypto.getRandomValues(new Uint8Array(16));g.live={id:[...b].map(x=>x.toString(16).padStart(2,'0')).join(''),names:'first'};await saveG(g);V.keep=1;render()},
 async liveoff(){const g=cur(),u=lvUrl(),id=g.live&&g.live.id;g.live=null;await put('games',g);try{const r=await fetch(`${u}/live/${id}.json`,{method:'DELETE'});if(!r.ok)throw 0}catch{try{const q=JSON.parse(localStorage.getItem('hoops.lvdel')||'[]');q.push({u,id});localStorage.setItem('hoops.lvdel',JSON.stringify(q))}catch{}alert('Der Link ist hier deaktiviert. Das Löschen auf dem Server wird nachgeholt, sobald du online bist. Bis dahin bleibt der Link dort noch abrufbar.')}V.keep=1;render()},
 async livenames(){const g=cur();g.live.names=g.live.names==='num'?'first':'num';await saveG(g);V.keep=1;render()},
 livecopy(){const g=cur(),l=lvLink(g);if(navigator.share)navigator.share({title:'Live: '+g.team+' – '+g.opp,url:l}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(l).then(()=>alert('Link kopiert.'))},
 exev(d){const g=S.games.find(x=>x.id===d.id);dl(`aktionen-${g.date}-${g.opp}.json`,JSON.stringify({v:1,game:{id:g.id,date:g.date,team:g.team,opponent:g.opp},events:g.events.map(e=>({id:e.id,player:e.pid,type:e.type,quarter:e.q,source:e.src||'manual',videoId:e.vid||null,videoTime:e.vt||null}))},null,1),'application/json')},



 themet(d){TK=d.t;V.keep=1;render()},
 themeadd(){const n=$('#tn').value.trim();if(!n)return;TK=n;if(!TH.all()[tkey(n)])TH.set(n,{});V.keep=1;render()},
 themec(d){TH.set(TK,{...TH.own(TK),c:d.c});V.keep=1;render()},
 themelogo(){$('#logo').click()},themephoto(){$('#tphoto').click()},
 themebg(){const t=TH.own(TK);TH.set(TK,{...t,bg:t.bg===0?1:0});V.keep=1;render()},
 themenologo(){const t={...TH.own(TK)};delete t.logo;TH.set(TK,t);V.keep=1;render()},
 themenophoto(){const t={...TH.own(TK)};delete t.photo;TH.set(TK,t);V.keep=1;render()},
 themedel(){TH.del(TK);V.keep=1;render()},

 vlang(d){try{localStorage.setItem('hoops.vlang',d.l)}catch{}V.keep=1;render()},
 vcx(){V.vc=null;V.keep=1;render()},
 vcpid(d){const c=V.vc;if(c.type){addVoice(d.id,c.type);V.vc=null}else V.vc={need:'type',pid:d.id};V.keep=1;render()},
 vctype(d){addVoice(V.vc.pid,d.t);V.vc=null;V.keep=1;render()},
 vcok(){const c=V.vc;V.vc=null;if(c.undo){const g=cur();g.events.pop();saveG(g)}else addVoice(c.pid,c.type);V.keep=1;render()},
 undov(d){const g=cur(),i=g.events.findIndex(e=>e.id===d.id);if(i>=0){g.events.splice(i,1);saveG(g)}V.keep=1;render()},
 startu(d){V={n:'league',lid:d.l};act.startf({id:d.id})},
 dictopen(){V.vc=null;V.dict=1;V.keep=1;render();const e=$('#dtx');if(e&&e.focus)e.focus()},
 dx(){V.dict=0;V.keep=1;render()},
 dok(){const el=$('#dtx'),tx=(el.value||'').trim();if(!tx)return;V.dnote='';handleVoice(tx,0);if(V.vc)V.dict=0;V.keep=1;render();if(V.dict){const e=$('#dtx');if(e){e.value='';if(e.focus)e.focus()}}},
 court(d){const g=cur();V.sw=onc(g).includes(d.id)?{s:'time',o:d.id,n:null}:{s:'time',o:null,n:d.id};V.keep=1;render()},
 swi(d){V.sw={...V.sw,s:'time',n:d.id||null};V.keep=1;render()},



 undosub(){const g=cur();if(g.mt.length){const sid=g.mt[g.mt.length-1].sid;g.mt.pop();if(sid)g.mt=g.mt.filter(e=>e.sid!==sid);resync(g);saveG(g);V.keep=1;render()}else if(g.sw.length)act.delsub({i:g.sw.length-1})},



 delmt(d){const g=cur(),i=+d.i,e=g.mt[i];g.mt.splice(i,1);const err=chk(g,e.pid);if(err){g.mt.splice(i,0,e);return alert('Löschen nicht möglich: '+err)}resync(g);saveG(g);V.keep=1;render()},
 tmode(d){const g=cur();g.tmode=d.m;saveG(g);V.keep=1;render()},
 swok(){const g=cur(),w=V.sw,ms=$('#swm').value,ss=$('#sws').value;if(!ms&&!ss)return alert('Bitte die Zeit eingeben.');const sc=+ss||0;if(sc>59)return alert('Sekunden müssen zwischen 0 und 59 liegen.');
  const L=g.qlen||600,v=(+ms||0)*60+sc;let t;
  if(tmode(g)==='down'){if(v>L)return alert('Die Restzeit darf nicht größer als die Viertellänge ('+Math.floor(L/60)+':00) sein.');t=((+$('#swq').value||g.q)-1)*L+(L-v)}
  else{if(v>120*60)return alert('Bitte eine Spielminute bis 120 eingeben.');t=v}
  const sid=uid(),add=[];if(w.o&&!onc(g).includes(w.o))return alert(pname(w.o)+' steht nicht auf dem Feld und kann nicht ausgewechselt werden.');
  if(w.o)add.push({id:uid(),sid,pid:w.o,k:'out',t});if(w.n)add.push({id:uid(),sid,pid:w.n,k:'in',t});
  g.mt.push(...add);const err=add.map(e=>chk(g,e.pid)).find(Boolean);if(err){g.mt.splice(g.mt.length-add.length,add.length);return alert(err)}
  resync(g);V.sw=null;saveG(g);V.keep=1;render()},
 mtedit(d){const g=cur(),e=g.mt[+d.i],down=tmode(g)==='down',L=g.qlen||600,[q,r]=tq(g,e.t),
  v=prompt(down?'Viertel und Restzeit (z. B. 2 4:30)':'Spielminute (z. B. 12 oder 12:30)',down?q+' '+Math.floor(r/60)+':'+String(r%60).padStart(2,'0'):fmm(e.t)),t=v?(down?parseRest(v,L):parseMin(v)):null;
  if(t==null){if(v)alert(down?'Bitte so eingeben: Viertel, Leerzeichen, Restzeit (z. B. 2 4:30).':'Bitte die Minute als Zahl eingeben, z. B. 12 oder 12:30.');return}
  const old=e.t;e.t=t;const err=chk(g,e.pid);if(err){e.t=old;return alert(err)}resync(g);saveG(g);V.keep=1;render()},
 async finish(){const g=cur(),on=onc(g);if(on.length){let t;
  if(tmode(g)==='down'){if(!confirm(on.length+' Spieler stehen noch auf dem Feld. Sie werden bei Spielende (Viertel 4, Restzeit 0:00) ausgewechselt. Passt das?'))return;t=4*(g.qlen||600)}
  else{const v=prompt('Spielende in Minute (z. B. 40). Spieler auf dem Feld werden dort ausgewechselt:',String((g.qlen||600)*4/60));if(v===null)return;t=parseMin(v);if(t==null)return alert('Bitte die Minute als Zahl eingeben, z. B. 40 oder 40:30.')}
  const add=on.map(id=>({id:uid(),pid:id,k:'out',t}));g.mt.push(...add);const err=on.map(id=>chk(g,id)).find(Boolean);if(err){g.mt.splice(g.mt.length-add.length,add.length);return alert(err)}resync(g)}
  g.status='final';await saveG(g);go('home')},
 mic(){if(VS.state==='process')return;if(VS.on){vrStop();return}const R=window.SpeechRecognition||window.webkitSpeechRecognition,sa=navigator.standalone===true||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
  if(!R||sa){V.dict=1;V.keep=1;render();const e=$('#dtx');if(e&&e.focus)e.focus();return}vrStart()},
 micx(){const s=VR.cur;if(s){s.cancel=true;vrDone(s)}},
 async appupd(){if(navigator.onLine===false)return alert('Dafür brauchst du eine Internetverbindung.');if(!confirm('Die App lädt sich neu und erneuert ihre Dateien. Deine Daten bleiben erhalten. Fortfahren?'))return;try{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k)}catch{}location.reload()},
 pfm(d){PF.m=d.m;V.keep=1;render()},
 pickp(d){V.pick={t:d.t};V.keep=1;render()},reas(d){V.pick={re:+d.i};V.keep=1;render()},cancelpick(){V.pick=null;V.keep=1;render()},
 async assign(d){const g=cur(),p=V.pick;if(!p)return;if(p.re!=null)g.events[p.re].pid=d.id;else g.events.push({id:uid(),pid:d.id,type:p.t,q:g.q,t:0,src:'manual'});V.pick=null;await saveG(g);V.keep=1;render()},
 async undoall(){const g=cur();g.events.pop();await saveG(g);V.keep=1;render()},



 async ev(d){const g=cur();g.events.push({id:uid(),pid:V.pid,type:d.t,q:g.q,t:0,src:'manual'});await saveG(g);V.keep=1;render()},
 async undo(){const g=cur();for(let i=g.events.length-1;i>=0;i--)if(g.events[i].pid===V.pid){g.events.splice(i,1);await saveG(g);V.keep=1;return render()}},
 async delev(d){const g=cur();g.events.splice(+d.i,1);await saveG(g);V.keep=1;render()},



 opp(d){const g=cur();g.oppScore=Math.max(0,g.oppScore+ +d.d);saveG(g);V.keep=1;render()},

 /* Spieler */
 pickpic(){$('#pic').click()},nopic(){PIC='';render()},editp(d){EDIT=d.id;PIC=null;render()},cancelp(){EDIT=null;PIC=null;render()},
 async savep(){const n=$('#pn').value.trim();if(!n)return alert('Bitte einen Namen eingeben.');const e=S.players.find(p=>p.id===EDIT),o=e||{id:uid()};o.name=n;o.num=$('#pr').value.trim();o.pos=[...$('#pp').selectedOptions].map(x=>x.value);o.birth=$('#pb').value;o.height=$('#ph').value.trim();o.hand=$('#pw').value;if(PIC!==null)o.pic=PIC;await put('players',o);EDIT=null;PIC=null;await load();render()},
 async delp(d){const used=S.games.some(g=>g.roster.includes(d.id));if(!confirm(used?'Dieser Spieler ist in gespeicherten Spielen eingetragen. Trotzdem löschen? Seine Statistik verschwindet aus der Saisonübersicht.':'Spieler löschen?'))return;await del('players',d.id);await load();render()},
 /* Saison */
 fm(d,el){F.mode=el.value;render()},fpick(d){F.picks=F.picks.includes(d.id)?F.picks.filter(x=>x!==d.id):[...F.picks,d.id];render()},fpl(d){F.pl=F.pl.includes(d.id)?F.pl.filter(x=>x!==d.id):[...F.pl,d.id];render()},
 sort(d){R=R.k===d.k?{k:d.k,dir:-R.dir}:{k:d.k,dir:LOW.includes(d.k)?1:-1};V.keep=1;render()},
 cmpt(d){CMP=CMP.includes(d.id)?CMP.filter(x=>x!==d.id):[...CMP,d.id];V.keep=1;render()},cmp(){if(CMP.length<2)return alert('Bitte mindestens zwei Spieler ankreuzen.');go('cmp')},prof(d){go('profile',{pid:d.id})},
 exs(){const gs=fgames();dl('saison.csv',csv([['Spieler',...COLS.map(c=>c[0])],...S.players.map(p=>row(p,gs)).filter(r=>r.gp).map(r=>[r.p.name,...COLS.map(c=>r[c[1]]==null?'':(+r[c[1]].toFixed(2)))])]),'text/csv')},
 exg(d){const g=S.games.find(x=>x.id===d.id);dl(`spiel-${g.date}-${g.opp}.csv`,gameCsv(g),'text/csv')},
 exj(d){const g=S.games.find(x=>x.id===d.id);dl(`spiel-${g.date}-${g.opp}.json`,JSON.stringify({players:S.players.filter(p=>g.roster.includes(p.id)),games:[g]}),'application/json')},
 exall(){dl(`hoops-backup-${today()}.json`,JSON.stringify({v:3,players:S.players,games:S.games,leagues:S.leagues,themes:TH.all()}),'application/json')},imp(){$('#imp').click()}
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-a]');if(!el){if(!e.target.closest('#drawer'))$('#drawer').hidden=true;return}if(el.tagName==='INPUT'&&el.type==='checkbox'){return}if(el.tagName==='SELECT')return;const f=act[el.dataset.a];if(f){if(el.dataset.a==='court')e.stopPropagation();f(el.dataset,el,e)}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target&&e.target.id==='dtx')act.dok()});
document.addEventListener('change',e=>{const el=e.target;if(el.dataset.a==='fm')act.fm({},el);else if(el.dataset.a==='cmpt')act.cmpt(el.dataset);else if(el.id==='fn'){F.n=Math.max(1,+el.value||1);render()}else if(el.id==='ff'){F.from=el.value;render()}else if(el.id==='ft'){F.to=el.value;render()}else if(el.id==='tc'){TH.set(TK,{...TH.own(TK),c:el.value});V.keep=1;render()}else if(el.id==='pf1'){PF.from=el.value;V.keep=1;render()}else if(el.id==='pf2'){PF.to=el.value;V.keep=1;render()}});
for(const[id,ac]of[['imp','.json,application/json'],['ics','.ics,text/calendar'],['pic','image/*'],['logo','image/*'],['tphoto','image/*']])if(!$('#'+id)){const i=document.createElement('input');i.type='file';i.id=id;i.accept=ac;i.hidden=true;document.body.append(i)}
{const dr=$('#drawer');if(dr&&dr.querySelector&&dr.insertAdjacentHTML)for(const[v,t]of[['theme','Teamdesign'],['leagues','Liga &amp; Spielplan']])if(!dr.querySelector('[data-v="'+v+'"]'))dr.insertAdjacentHTML('afterbegin','<button data-a="go" data-v="'+v+'">'+t+'</button>')}
$('#imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.players)||!Array.isArray(d.games))throw 0;for(const p of d.players)await put('players',p);for(const g of d.games){g.run=false;await saveG(g)}for(const l of d.leagues||[])await put('league',l);if(d.themes&&typeof d.themes==='object')try{localStorage.setItem('hoops.themes',JSON.stringify({...TH.all(),...d.themes}))}catch{}await load();alert('Import abgeschlossen.');go('home')}catch{alert('Die Datei ist keine gültige Sicherung.')}e.target.value=''};
$('#ics').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const l=lg();if(!l)return;try{const r=importICS(l,await f.text());await put('league',l);render();alert(`Import: ${r.add} neu, ${r.upd} aktualisiert, ${r.skip} übersprungen.`+(r.ownFound?'':'\nAchtung: Deine eigene Mannschaft „'+l.own+'“ kommt im Spielplan nicht vor. Bitte den Namen prüfen.'))}catch{alert('Die Datei konnte nicht gelesen werden.')}};
$('#logo').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{TH.set(TK,{...TH.own(TK),logo:await imgTo(f,200,'image/png')});V.keep=1;render()}catch{alert('Das Bild konnte nicht gelesen werden.')}};
$('#tphoto').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{TH.set(TK,{...TH.own(TK),photo:await imgTo(f,720,'image/jpeg',.65)});V.keep=1;render()}catch{alert('Das Bild konnte nicht gelesen werden.')}};
$('#pic').onchange=async e=>{const f=e.target.files[0];if(!f)return;const keep=['pn','pr','pb','ph','pw'].map(i=>[i,$('#'+i).value]),pp=[...$('#pp').selectedOptions].map(o=>o.value);const bm=await createImageBitmap(f),c=document.createElement('canvas');c.width=c.height=128;const z=Math.min(bm.width,bm.height);c.getContext('2d').drawImage(bm,(bm.width-z)/2,(bm.height-z)/2,z,z,0,0,128,128);PIC=c.toDataURL('image/jpeg',.8);render();keep.forEach(([i,v])=>$('#'+i).value=v);document.querySelectorAll('#pp option').forEach(o=>o.selected=pp.includes(o.value));e.target.value=''};
document.addEventListener('visibilitychange',()=>{const g=V.id&&cur();if(g&&document.hidden)saveG(g)});
(async()=>{db=await open();await load();S.games.forEach(g=>{g.run=false});if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();render();lvFlush();addEventListener('online',()=>{lvFlush();const g=S.games.find(x=>x.live);if(g)pushLive(g)});if('serviceWorker'in navigator)navigator.serviceWorker.register('service-worker.js')})();
