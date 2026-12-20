"use strict";
/* ============================================================
   FIT QUEST — V1.4
   Données : localStorage (clé fitquest_v1, inchangée) + copie de
   secours IndexedDB. Aucune donnée n'est envoyée sur un serveur.
   ============================================================ */
const VERSION = "1.4.0";
const KEY = "fitquest_v1";
const BACKUP_KEY = "fitquest_backup_meta_v1";
const IDB_NAME = "fitquest_mirror";
const SCHEMA = 3;

const $ = id => document.getElementById(id);
const TYPES = {"CrossFit":"🏋️","Hyrox":"🔥","Course à pied":"🏃","Renforcement":"💪","Mobilité":"🧘","Marche":"🚶","Vélo":"🚴","Natation":"🏊","Autre":"⚡"};
const BASE_XP = {"CrossFit":60,"Hyrox":65,"Course à pied":50,"Renforcement":50,"Mobilité":30,"Marche":25,"Vélo":40,"Natation":45,"Autre":35};
const BASE_LOAD = {"CrossFit":22,"Hyrox":30,"Renforcement":15,"Mobilité":5,"Marche":6,"Vélo":12,"Natation":13,"Autre":12};
const RPE = {1:{l:"Facile",e:"😌",f:.85},2:{l:"Normal",e:"🙂",f:1},3:{l:"Dur",e:"😤",f:1.15},4:{l:"Très dur",e:"🥵",f:1.3}};
const DEFAULT_SETTINGS = {weeklyGoal:4, gymGoal:2, homeGoal:2};
const GOAL_BONUS = 100, BALANCE_BONUS = 40, COMEBACK_BONUS = 25, PR_BONUS = 25, ENERGY_START = 80;
const SUGGESTED_WEEK = [
  {dow:0,type:"CrossFit",place:"Salle",duration:60,time:"18:30"},
  {dow:1,type:"Renforcement",place:"Maison",duration:40,time:"19:00"},
  {dow:3,type:"Hyrox",place:"Salle",duration:60,time:"18:30"},
  {dow:5,type:"Renforcement",place:"Maison",duration:40,time:"10:00"}
];
const REC_KINDS = {time:{better:-1},weight:{better:1},reps:{better:1},distance:{better:1}};
const REC_SUGGEST = [["Hyrox complet","time"],["SkiErg 1000 m","time"],["Rameur 1000 m","time"],["Course 5 km","time"],["Course 10 km","time"],["Murph","time"],["Fran","time"],["Back squat 1RM","weight"],["Soulevé de terre 1RM","weight"],["Développé couché 1RM","weight"],["Tractions max","reps"]];

/* ---------- Utilitaires ---------- */
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const pad = n => String(n).padStart(2, "0");
function esc(s){return (s==null?"":String(s)).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function safeId(id){return typeof id==="string"&&/^[\w-]+$/.test(id)?id:uid()}
function dateOnly(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function iso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
function parse(s){const [y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)}
function addDays(d,n){const x=dateOnly(d);x.setDate(x.getDate()+n);return x}
function monday(d){const x=dateOnly(d);x.setDate(x.getDate()-(x.getDay()+6)%7);return x}
function weekKey(d){return iso(monday(d))}
function fmt(d,opt={day:"numeric",month:"short"}){return d.toLocaleDateString("fr-BE",opt)}
const todayIso = () => iso(new Date());
const xpLevel = xp => Math.floor(xp/500)+1;
const xpNext = xp => xp%500;

/* ---------- Stockage ---------- */
function freshDb(){return {schemaVersion:SCHEMA,sessions:[],xp:0,created:new Date().toISOString()}}

function migrate(d){
  if(!d||typeof d!=="object")d=freshDb();
  if(!Array.isArray(d.sessions))d.sessions=[];
  d.sessions=d.sessions.filter(s=>s&&typeof s==="object"&&typeof s.date==="string");
  d.sessions.forEach(s=>{s.id=safeId(s.id);if(!s.status)s.status="todo"});
  d.xp=Math.max(0,Number(d.xp)||0);
  d.created=d.created||new Date().toISOString();
  d.gamificationStart=d.gamificationStart||todayIso();
  d.levelChoices=(Array.isArray(d.levelChoices)?d.levelChoices:[]).filter(x=>x&&Number.isInteger(x.level)&&(x.choice===0||x.choice===1)).map(x=>({level:x.level,choice:x.choice,label:String(x.label||"")}));
  d.records=(Array.isArray(d.records)?d.records:[]).filter(r=>r&&typeof r.name==="string"&&REC_KINDS[r.kind]&&Number.isFinite(Number(r.value))).map(r=>({...r,id:safeId(r.id),value:Number(r.value)}));
  d.template=(Array.isArray(d.template)?d.template:[]).filter(t=>t&&Number.isInteger(t.dow)&&t.dow>=0&&t.dow<=6&&typeof t.type==="string");
  d.restDays=(Array.isArray(d.restDays)?d.restDays:[]).filter(x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x));
  if(!d.bonuses||typeof d.bonuses!=="object"||Array.isArray(d.bonuses))d.bonuses={};
  d.settings={...DEFAULT_SETTINGS,...(d.settings&&typeof d.settings==="object"?d.settings:{})};
  ["weeklyGoal","gymGoal","homeGoal"].forEach(k=>{d.settings[k]=clamp(parseInt(d.settings[k])||0,k==="weeklyGoal"?1:0,14)});
  d.schemaVersion=SCHEMA;
  return d;
}

function readStorage(){
  let raw=null;
  try{raw=localStorage.getItem(KEY)}catch(e){return {db:freshDb(),status:"unavailable"}}
  if(raw===null)return {db:freshDb(),status:"empty"};
  try{
    const x=JSON.parse(raw);
    if(!x||typeof x!=="object"||!Array.isArray(x.sessions))throw new Error("shape");
    return {db:x,status:"ok"};
  }catch(e){
    // On garde une copie du contenu illisible au lieu de l'écraser en silence.
    try{localStorage.setItem(KEY+"_corrupt_"+Date.now(),raw)}catch(_){}
    return {db:freshDb(),status:"corrupt"};
  }
}

const initial = readStorage();
let db = migrate(initial.db);
let offset = 0;

function idbOpen(){return new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error("no idb"));const r=indexedDB.open(IDB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function idbSet(v){try{const d=await idbOpen();await new Promise((res,rej)=>{const t=d.transaction("kv","readwrite");t.objectStore("kv").put(v,"db");t.oncomplete=res;t.onerror=()=>rej(t.error)});d.close()}catch(e){}}
async function idbGet(){try{const d=await idbOpen();const v=await new Promise((res,rej)=>{const q=d.transaction("kv").objectStore("kv").get("db");q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});d.close();return v}catch(e){return null}}

function persistLocal(){
  try{localStorage.setItem(KEY,JSON.stringify(db));return true}
  catch(e){toast("⚠️ Enregistrement impossible sur cet appareil. Fais une sauvegarde JSON maintenant.");return false}
}
function save(){persistLocal();idbSet(JSON.stringify(db));render()}

async function recoverFromMirror(){
  const raw=await idbGet();
  if(!raw)return;
  try{
    const x=JSON.parse(raw);
    if(x&&Array.isArray(x.sessions)&&(x.sessions.length||Number(x.xp))){
      db=migrate(x);persistLocal();render();
      toast("Données restaurées depuis la copie interne de secours");
    }
  }catch(e){}
}

/* ---------- Séances : helpers ---------- */
const byId = id => db.sessions.find(s=>s.id===id);
const completed = s => s.status==="done";
const sessionWeek = s => weekKey(parse(s.date));
function weekRange(){const m=addDays(monday(new Date()),offset*7);return [m,addDays(m,6)]}
function weekSessions(key){return db.sessions.filter(s=>sessionWeek(s)===key)}
function currentWeek(){const [a]=weekRange();return weekSessions(iso(a))}
function sessionMinutes(s){return Number(s.actual)||Number(s.duration)||0}

function weekProgress(list){
  const done=list.filter(completed);
  return {planned:list.length,done:done.length,gym:done.filter(s=>s.place==="Salle").length,home:done.filter(s=>s.place==="Maison").length,mins:done.reduce((a,s)=>a+sessionMinutes(s),0)};
}
const goalMet = p => p.done>=db.settings.weeklyGoal;
const balanceMet = p => {const g=db.settings;return (g.gymGoal+g.homeGoal)>0&&p.gym>=g.gymGoal&&p.home>=g.homeGoal};
const weekMet = key => goalMet(weekProgress(weekSessions(key)));

function getStreak(){
  let cur=monday(new Date());
  if(!weekMet(iso(cur)))cur=addDays(cur,-7);
  let n=0;
  while(n<520&&weekMet(iso(cur))){n++;cur=addDays(cur,-7)}
  return n;
}

/* ---------- Forme (énergie) ---------- */
function sessionLoad(s){
  let base=BASE_LOAD[s.type];
  if(s.type==="Course à pied")base=s.runIntensity==="hard"?25:s.runIntensity==="moderate"?17:10;
  if(base==null)base=12;
  const mins=Math.max(5,sessionMinutes(s)||45);
  const f=(RPE[s.rpe]||RPE[2]).f;
  return Math.min(42,base*Math.sqrt(mins/45)*f);
}
/* Simule 14 jours se terminant à endDate. Si endDayRest est faux, le dernier
   jour sans séance ne compte pas encore comme récupération (la journée n'est pas finie). */
function energyModel(endDate,endDayRest){
  const end=dateOnly(endDate),start=addDays(end,-13),sIso=iso(start),eIso=iso(end);
  const byDay={};
  db.sessions.forEach(s=>{if(completed(s)&&s.date>=sIso&&s.date<=eIso)(byDay[s.date]=byDay[s.date]||[]).push(s)});
  const rest=new Set(db.restDays);
  let e=ENERGY_START;
  for(let i=0;i<14;i++){
    const k=iso(addDays(start,i)),list=byDay[k]||[];
    if(list.length)e+=10-list.reduce((n,s)=>n+sessionLoad(s),0);
    else if(i<13||endDayRest)e+=15+(rest.has(k)?5:0);
    e=clamp(e,0,100);
  }
  return Math.round(e);
}
const energyNow = () => energyModel(new Date(),false);
const energyBefore = dateIso => energyModel(addDays(parse(dateIso),-1),true);
function xpMultiplier(e){return e>=60?1:e>=40?.9:e>=20?.75:.6}
function energyMessage(e){
  return e>=70?"Tu es en forme : c'est le bon moment pour une séance exigeante."
   :e>=50?"Bon niveau. Alterne efforts et récupération pour rester frais."
   :e>=30?"Réserve moyenne : privilégie une séance modérée, de la mobilité ou un jour de repos."
   :"Réserve basse : un repos ou une activité douce te fera du bien. Les XP restent à 60 % minimum, rien n'est perdu.";
}

/* ---------- Bonus hebdomadaires ---------- */
function syncWeekBonus(key){
  const list=weekSessions(key);
  if(list.some(s=>s.weekBonus))return {delta:0,want:{goal:0,balance:0}}; // semaine gérée par l'ancien système
  const p=weekProgress(list);
  const want={goal:goalMet(p)?GOAL_BONUS:0,balance:(goalMet(p)&&balanceMet(p))?BALANCE_BONUS:0};
  const old=db.bonuses[key]||{goal:0,balance:0};
  const delta=want.goal+want.balance-(old.goal||0)-(old.balance||0);
  db.xp=Math.max(0,db.xp+delta);
  if(want.goal||want.balance)db.bonuses[key]=want;else delete db.bonuses[key];
  return {delta,want};
}

/* ---------- Actions sur les séances ---------- */
function completeSession(s,actual,rpe){
  const e=energyBefore(s.date),mult=xpMultiplier(e);
  const base=s.type==="Course à pied"?(s.runIntensity==="easy"?45:s.runIntensity==="hard"?58:50):(BASE_XP[s.type]||35);
  const pts=Math.max(5,Math.round(base*mult));
  const prev=db.sessions.filter(x=>completed(x)&&x.id!==s.id&&x.date<s.date).map(x=>x.date).sort().slice(-1)[0];
  let comeback=0;
  if(prev&&Math.round((parse(s.date)-parse(prev))/86400000)>=8)comeback=COMEBACK_BONUS;
  s.status="done";s.actual=actual;s.rpe=rpe;s.energyAtCompletion=e;s.comeback=comeback;s.points=pts+comeback;
  db.xp+=s.points;
  const b=syncWeekBonus(sessionWeek(s));
  return {pts,comeback,e,bonus:b.delta};
}

function undo(id){
  const s=byId(id);if(!s)return;
  if(completed(s))db.xp=Math.max(0,db.xp-(s.points||0)-(s.weekBonus||0));
  s.status="todo";
  ["actual","points","weekBonus","energyAtCompletion","rpe","comeback"].forEach(k=>delete s[k]);
  syncWeekBonus(sessionWeek(s));
  save();toast("Validation annulée");
}

function deleteSession(id){
  const s=byId(id);if(!s)return;
  if(!confirm("Supprimer cette séance ?"+(completed(s)?" Les XP gagnés seront retirés.":"")))return;
  if(completed(s))db.xp=Math.max(0,db.xp-(s.points||0)-(s.weekBonus||0));
  db.sessions=db.sessions.filter(x=>x.id!==id);
  syncWeekBonus(sessionWeek(s));
  resetForm();save();toast("Séance supprimée");
}

function openDialog(d){if(d.showModal)d.showModal();else d.setAttribute("open","")}
function closeDialog(d){if(d.close)d.close();else d.removeAttribute("open")}
function syncRunRow(){$("doneRunRow").classList.toggle("hidden",$("doneType").value!=="Course à pied")}

function openDone(id,quick){
  const s=id?byId(id):null;
  if(s&&s.date>todayIso()){toast("Cette séance est prévue plus tard : valide-la le jour J.");return}
  $("doneId").value=id||"";
  $("doneQuickRows").classList.toggle("hidden",!quick);
  $("doneTitle").textContent=quick?"Enregistrer une séance déjà faite":"Valider la séance";
  $("doneDuration").value=s?s.duration:45;
  $("doneRpe").value="2";
  if(quick){$("doneDate").value=todayIso();$("doneDate").max=todayIso();$("doneType").value="CrossFit";$("donePlace").value="Salle";$("doneRun").value="easy";syncRunRow()}
  openDialog($("doneDialog"));
  $("doneDuration").focus();
}

$("doneForm").addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("doneId").value;
  const actual=clamp(parseInt($("doneDuration").value)||0,1,600);
  const rpe=+$("doneRpe").value||2;
  let s;
  if(id){s=byId(id);if(!s||completed(s)){closeDialog($("doneDialog"));return}}
  else{
    const date=$("doneDate").value||todayIso();
    if(date>todayIso()){toast("Choisis un jour passé ou aujourd'hui.");return}
    s={id:uid(),date,type:$("doneType").value,duration:actual,place:$("donePlace").value,time:"",remind:0,runIntensity:$("doneRun").value||"easy",notes:"",status:"todo"};
    db.sessions.push(s);
  }
  const r=completeSession(s,actual,rpe);
  closeDialog($("doneDialog"));
  save();
  let msg="Séance validée ! +"+(r.pts+r.comeback)+" XP (forme "+r.e+"%)";
  if(r.comeback)msg+=" · reprise +"+r.comeback;
  if(r.bonus>0)msg+=" · objectif de la semaine +"+r.bonus;
  toast(msg);
});
$("doneCancel").onclick=()=>closeDialog($("doneDialog"));
$("doneType").onchange=syncRunRow;

function markMissed(id){
  const s=byId(id);if(!s)return;
  s.status="missed";syncWeekBonus(sessionWeek(s));save();toast("Séance marquée comme non réalisée");
}

/* ---------- Formulaire de planification ---------- */
function syncRunWrap(){$("runWrap").classList.toggle("hidden",$("type").value!=="Course à pied")}
$("type").onchange=syncRunWrap;

function editSession(id){
  const s=byId(id);if(!s)return;
  $("editId").value=id;$("date").value=s.date;$("type").value=s.type;$("duration").value=s.duration;$("place").value=s.place||"Salle";
  $("time").value=s.time||"";$("remind").value=String(s.remind||0);$("runIntensity").value=s.runIntensity||"easy";$("notes").value=s.notes||"";
  $("formTitle").textContent="Modifier la séance";$("saveBtn").textContent="Enregistrer";
  $("cancelEdit").classList.remove("hidden");$("deleteSession").classList.remove("hidden");
  syncRunWrap();switchTab("plan");
}

$("sessionForm").addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("editId").value,old=id?byId(id):null;
  const fields={date:$("date").value,type:$("type").value,duration:clamp(+$("duration").value||45,5,300),place:$("place").value,time:$("time").value,remind:+$("remind").value,runIntensity:$("runIntensity").value,notes:$("notes").value};
  if(old){
    const oldWeek=sessionWeek(old);
    Object.assign(old,fields);                // on conserve statut, XP, ressenti, etc.
    syncWeekBonus(oldWeek);syncWeekBonus(sessionWeek(old));
  }else db.sessions.push({id:uid(),status:"todo",...fields});
  save();resetForm();toast(old?"Séance modifiée":"Séance ajoutée");
});
function resetForm(){
  $("sessionForm").reset();$("editId").value="";$("date").value=todayIso();$("duration").value=45;
  $("formTitle").textContent="Planifier une séance";$("saveBtn").textContent="Ajouter la séance";
  $("cancelEdit").classList.add("hidden");$("deleteSession").classList.add("hidden");syncRunWrap();
}
$("cancelEdit").onclick=resetForm;
$("deleteSession").onclick=()=>deleteSession($("editId").value);
$("quickAdd").onclick=()=>{resetForm();switchTab("plan")};
$("quickLog").onclick=()=>openDone(null,true);
$("prevWeek").onclick=()=>{offset--;render()};
$("nextWeek").onclick=()=>{offset++;render()};

/* ---------- Outils de planification ---------- */
function newSessionFrom(t,date){
  return {id:uid(),date,type:t.type,duration:t.duration||45,place:t.place||"Salle",time:t.time||"",remind:t.remind==null?30:t.remind,runIntensity:t.runIntensity||"easy",notes:t.notes||"",status:"todo"};
}
function copyPrevWeek(){
  const [a]=weekRange(),src=weekSessions(iso(addDays(a,-7))),cur=weekSessions(iso(a));
  if(!src.length){toast("Aucune séance à copier la semaine précédente");return}
  let n=0;
  src.forEach(s=>{
    const date=iso(addDays(parse(s.date),7));
    if(cur.some(c=>c.date===date&&c.type===s.type&&(c.time||"")===(s.time||"")))return;
    db.sessions.push(newSessionFrom(s,date));n++;
  });
  save();toast(n?n+" séance(s) copiée(s)":"Tout était déjà planifié");
}
function applyTemplate(){
  const [a]=weekRange(),cur=weekSessions(iso(a));
  const tpl=db.template.length?db.template:SUGGESTED_WEEK;
  let n=0;
  tpl.forEach(t=>{
    const date=iso(addDays(a,t.dow));
    if(cur.some(c=>c.date===date&&c.type===t.type&&(c.time||"")===(t.time||"")))return;
    db.sessions.push(newSessionFrom(t,date));n++;
  });
  save();
  toast(db.template.length?n+" séance(s) ajoutée(s) depuis ta semaine type":"Semaine suggérée (2 salle + 2 maison) ajoutée : adapte-la à ton goût");
}
function saveTemplate(){
  const list=currentWeek();
  if(!list.length){toast("Planifie d'abord quelques séances cette semaine");return}
  db.template=list.map(s=>({dow:(parse(s.date).getDay()+6)%7,type:s.type,duration:s.duration,place:s.place,time:s.time||"",remind:s.remind||0,runIntensity:s.runIntensity||"easy",notes:s.notes||""}));
  save();toast("Semaine type enregistrée ("+db.template.length+" séances)");
}
function toggleRest(){
  const t=todayIso(),i=db.restDays.indexOf(t);
  if(i>=0)db.restDays.splice(i,1);else db.restDays.push(t);
  db.restDays=db.restDays.slice(-120);
  save();toast(i>=0?"Jour de repos retiré":"Repos noté : tu récupères un peu plus vite 😴");
}

/* ---------- Personnage ---------- */
const TRAITS={2:["Brassard du bâtisseur","Aura de l'aube"],3:["Cape du coureur","Compagnon renard"],4:["Gants du stratège","Lueur du sommet"],5:["Bottes d'explorateur","Compagnon hibou"],6:["Armure du gardien","Halo des sommets"],7:["Bandeau du marathonien","Compagnon loup"],8:["Manteau du champion","Aura boréale"],9:["Insigne de maîtrise","Compagnon faucon"],10:["Armure légendaire","Ailes de phénix"]};
function traitOptions(level){return TRAITS[level]||["Étoile d'élite "+level,"Anneau rare "+level]}
function chooseTrait(level,index){
  if(db.levelChoices.some(x=>x.level===level)||level>xpLevel(db.xp)||(index!==0&&index!==1))return;
  const label=traitOptions(level)[index];
  db.levelChoices.push({level,choice:index,label});
  save();toast("Évolution débloquée : "+label);
}
function starPts(cx,cy,R,r){const p=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rad=i%2?r:R;p.push((cx+rad*Math.cos(a)).toFixed(1)+","+(cy+rad*Math.sin(a)).toFixed(1))}return p.join(" ")}

function avatarSVG(tag){
  const lvl=xpLevel(db.xp),ch=db.levelChoices;
  const has=(n,i)=>ch.some(x=>x.level===n&&x.choice===i);
  let extraStars=0,rings=0;
  ch.forEach(x=>{if(x.level>10){if(x.choice===0)extraStars++;else rings++}});
  const skin="#f0c8a0",wing="M92 118 Q20 70 12 152 Q48 140 62 178 Q72 150 94 152Z";
  let back="",cape="",boots="",armor="",gloves="",band="",armband="",pads="",medal="",halo="",pets="",sparks="",stars="";
  if(has(2,1))back+=`<circle cx="120" cy="130" r="108" fill="url(#aw${tag})"/>`;
  if(has(8,1))back+=`<g opacity=".55"><path d="M0 40 Q60 10 120 40 T240 40 L240 80 Q180 55 120 80 T0 80Z" fill="url(#ag${tag})"/><path d="M0 85 Q60 60 120 88 T240 85 L240 108 Q180 92 120 110 T0 108Z" fill="#9ad9c4"/></g>`;
  if(has(10,1))back+=`<path d="${wing}" fill="url(#wg${tag})"/><g transform="translate(240 0) scale(-1 1)"><path d="${wing}" fill="url(#wg${tag})"/></g>`;
  for(let i=0;i<Math.min(rings,6);i++)back+=`<circle cx="120" cy="130" r="${100+i*4}" fill="none" stroke="#b7e3bb" stroke-width="2" opacity=".7"/>`;
  if(has(3,0))cape=`<path d="M92 106 Q58 172 68 226 Q120 208 172 226 Q182 172 148 106Z" fill="#e78b85"/><path d="M92 106 Q120 118 148 106 L148 114 Q120 126 92 114Z" fill="#d2706a"/>`;
  if(has(5,0))boots=`<rect x="97" y="214" width="20" height="14" rx="4" fill="#7a5636"/><rect x="123" y="214" width="20" height="14" rx="4" fill="#7a5636"/><ellipse cx="105" cy="232" rx="17" ry="8" fill="#5f432a"/><ellipse cx="135" cy="232" rx="17" ry="8" fill="#5f432a"/>`;
  if(has(6,0)||has(10,0)){const g=has(10,0);armor=`<rect x="92" y="108" width="56" height="46" rx="14" fill="${g?"#e8c35a":"#9fb3b8"}" stroke="${g?"#b8902e":"#6d7d82"}" stroke-width="2"/><path d="M120 110 V152 M100 126 H140" stroke="${g?"#b8902e":"#6d7d82"}" stroke-width="2" fill="none"/>`}
  if(has(2,0))armband=`<rect x="69" y="124" width="19" height="9" rx="3" fill="#f2bd78"/>`;
  if(has(4,0))gloves=`<circle cx="78" cy="170" r="10.5" fill="#f2bd78"/><circle cx="162" cy="170" r="10.5" fill="#f2bd78"/>`;
  if(has(7,0))band=`<rect x="92" y="62" width="56" height="9" rx="4" fill="#e78b85"/>`;
  if(has(8,0))pads=`<circle cx="84" cy="114" r="13" fill="#f2bd78" stroke="#c98f3f" stroke-width="2"/><circle cx="156" cy="114" r="13" fill="#f2bd78" stroke="#c98f3f" stroke-width="2"/>`;
  if(has(9,0))medal=`<polygon points="${starPts(120,134,9,4)}" fill="#f2d06b" stroke="#c98f3f" stroke-width="1.5"/>`;
  if(has(6,1))halo=`<ellipse cx="120" cy="36" rx="26" ry="7" fill="none" stroke="#f2d06b" stroke-width="5"/>`;
  if(has(3,1))pets+=`<g><path d="M26 222 Q4 214 8 196 Q22 204 28 214Z" fill="#e9873b"/><path d="M8 196 Q10 202 15 205 Q8 206 6 200Z" fill="#fff"/><ellipse cx="46" cy="224" rx="24" ry="13" fill="#e9873b"/><circle cx="68" cy="210" r="12" fill="#e9873b"/><polygon points="60,202 62,188 70,198" fill="#e9873b"/><polygon points="72,198 80,190 78,204" fill="#e9873b"/><circle cx="72" cy="209" r="1.8" fill="#172c35"/><circle cx="79" cy="213" r="2.4" fill="#172c35"/></g>`;
  if(has(7,1))pets+=`<g><path d="M216 222 Q238 214 236 198 Q226 204 214 214Z" fill="#8b99a0"/><ellipse cx="194" cy="224" rx="26" ry="13" fill="#8b99a0"/><circle cx="170" cy="210" r="13" fill="#8b99a0"/><polygon points="163,201 165,187 173,197" fill="#8b99a0"/><polygon points="174,197 183,189 181,203" fill="#8b99a0"/><ellipse cx="160" cy="214" rx="7" ry="5" fill="#a9b6bb"/><circle cx="155" cy="213" r="2" fill="#172c35"/><circle cx="168" cy="207" r="1.8" fill="#172c35"/></g>`;
  if(has(5,1))pets+=`<g><rect x="12" y="168" width="44" height="5" rx="2.5" fill="#6b4f33"/><ellipse cx="34" cy="150" rx="15" ry="19" fill="#8a6a4a"/><polygon points="22,136 24,128 30,134" fill="#8a6a4a"/><polygon points="46,136 44,128 38,134" fill="#8a6a4a"/><ellipse cx="34" cy="157" rx="9" ry="10" fill="#d9c3a0"/><circle cx="28" cy="143" r="6" fill="#fff"/><circle cx="40" cy="143" r="6" fill="#fff"/><circle cx="28" cy="143" r="2.5" fill="#172c35"/><circle cx="40" cy="143" r="2.5" fill="#172c35"/><polygon points="31,148 37,148 34,154" fill="#f2bd78"/></g>`;
  if(has(9,1))pets+=`<g><rect x="188" y="82" width="38" height="4" rx="2" fill="#6b4f33"/><path d="M194 72 Q180 56 166 62 Q182 74 194 78Z" fill="#5f4529"/><ellipse cx="204" cy="74" rx="13" ry="9" fill="#7a5a3a"/><circle cx="216" cy="66" r="6.5" fill="#7a5a3a"/><polygon points="221,65 230,68 221,70" fill="#f2bd78"/><circle cx="217" cy="65" r="1.5" fill="#fff"/></g>`;
  if(has(4,1))sparks=[[40,92,8],[206,118,7],[62,40,6],[176,26,7]].map(([x,y,r])=>`<polygon points="${starPts(x,y,r,r/2.6)}" fill="#f2d06b"/>`).join("");
  for(let i=0;i<Math.min(extraStars,8);i++)stars+=`<polygon points="${starPts(18+i*17,18,7,3)}" fill="#f2d06b"/>`;
  return `<svg viewBox="0 0 240 260" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ton personnage, niveau ${lvl}">
<defs><radialGradient id="aw${tag}"><stop offset="0" stop-color="#fff1b8" stop-opacity=".95"/><stop offset="1" stop-color="#f7b9a8" stop-opacity="0"/></radialGradient><linearGradient id="ag${tag}" x1="0" x2="1"><stop offset="0" stop-color="#7fe0b0"/><stop offset="1" stop-color="#9f8bf0"/></linearGradient><linearGradient id="wg${tag}" x1="0" x2="1"><stop offset="0" stop-color="#f2bd78"/><stop offset="1" stop-color="#e78b85"/></linearGradient></defs>
<ellipse cx="120" cy="238" rx="72" ry="9" fill="#172c35" opacity=".12"/>${back}${cape}
<rect x="98" y="168" width="18" height="62" rx="8" fill="#2f4a54"/><rect x="124" y="168" width="18" height="62" rx="8" fill="#2f4a54"/>
<ellipse cx="107" cy="232" rx="14" ry="7" fill="#172c35"/><ellipse cx="133" cy="232" rx="14" ry="7" fill="#172c35"/>${boots}
<rect x="88" y="104" width="64" height="72" rx="22" fill="#83b994"/>${armor}${armband}
<rect x="70" y="112" width="17" height="54" rx="8.5" fill="${skin}"/><rect x="153" y="112" width="17" height="54" rx="8.5" fill="${skin}"/>
<circle cx="78.5" cy="170" r="9" fill="${skin}"/><circle cx="161.5" cy="170" r="9" fill="${skin}"/>${gloves}
<rect x="112" y="98" width="16" height="12" fill="${skin}"/><circle cx="120" cy="78" r="28" fill="${skin}"/>
<path d="M92 74 Q92 44 120 44 Q148 44 148 74 Q138 60 120 60 Q102 60 92 74Z" fill="#3b2a20"/>${band}
<circle cx="110" cy="80" r="3" fill="#172c35"/><circle cx="130" cy="80" r="3" fill="#172c35"/><path d="M110 91 Q120 99 130 91" stroke="#172c35" stroke-width="2.5" fill="none" stroke-linecap="round"/>
${pads}${medal}${halo}${pets}${sparks}${stars}</svg>`;
}

function renderCharacter(){
  const lvl=xpLevel(db.xp),choices=db.levelChoices.slice().sort((a,b)=>a.level-b.level);
  const pending=[];for(let n=2;n<=lvl;n++)if(!choices.some(x=>x.level===n))pending.push(n);
  let html=choices.map(x=>`<div class="session"><div class="typeicon">✨</div><div class="grow"><b>Niveau ${x.level} · ${esc(x.label)}</b><div class="muted small">Évolution choisie</div></div></div>`).join("");
  html+=pending.map(n=>{const o=traitOptions(n);return `<div class="trait"><b>Choix du niveau ${n}</b><div class="muted small">Choisis une évolution pour ton personnage.</div><div class="traitgrid"><button data-action="trait" data-level="${n}" data-index="0">${esc(o[0])}</button><button class="secondary" data-action="trait" data-level="${n}" data-index="1">${esc(o[1])}</button></div></div>`}).join("");
  if(!html)html='<p class="muted small">Atteins le niveau 2 pour choisir ta première évolution.</p>';
  $("characterChoices").innerHTML=html;
  $("avatarBig").innerHTML=avatarSVG("b");
  $("avatarMini").innerHTML=avatarSVG("m");
}

/* ---------- Rendu principal ---------- */
function toast(t){const el=$("toast");el.textContent=t;el.style.display="block";clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.style.display="none",3400)}

function sessionRow(s){
  const d=parse(s.date),t=todayIso(),done=completed(s),missed=s.status==="missed",rpe=RPE[s.rpe],id=esc(s.id);
  let status,cls="status";
  if(done)status="✓ Réalisée · "+(s.actual||s.duration)+" min"+(rpe?" · "+rpe.e:"")+(s.points?" · +"+s.points+" XP":"");
  else if(missed){status="Non réalisée";cls+=" miss"}
  else if(s.date<t){status="À valider";cls+=" late"}
  else status=s.status==="moved"?"Reportée":"À faire";
  const acts=(done||missed)
    ?`<button class="secondary" data-action="undo" data-id="${id}" aria-label="Annuler la validation">↶</button>`
    :`<button data-action="done" data-id="${id}" aria-label="Valider la séance">✓</button>`+(s.date<=t?`<button class="ghost" data-action="missed" data-id="${id}" aria-label="Marquer non réalisée">✗</button>`:"");
  return `<div class="session ${done?"done":""}"><div class="day">${d.toLocaleDateString("fr-BE",{weekday:"short"}).toUpperCase()}<b>${d.getDate()}</b></div><div class="typeicon">${TYPES[s.type]||"⚡"}</div><div class="grow"><div class="session-title">${esc(s.type)}</div><div class="muted small">${esc(s.place)} · ${esc(s.duration)} min${s.time?" · "+esc(s.time):""}</div><div class="${cls}">${esc(status)}</div></div><div class="actions">${acts}<button class="ghost" data-action="edit" data-id="${id}" aria-label="Modifier la séance">✎</button></div></div>`;
}

function renderEnergy(){
  const e=energyNow();
  $("energyValue").textContent=e+" / 100";$("energyBar").style.width=e+"%";
  $("energyBar").style.background=e<30?"#e78b85":e<50?"#f2bd78":"#83b994";
  $("energyAdvice").textContent=energyMessage(e);
}

function render(){
  const xp=db.xp,lvl=xpLevel(xp),rem=xpNext(xp),g=db.settings;
  renderEnergy();
  $("levelTag").textContent="NIVEAU "+lvl;$("xpText").textContent=rem+" / 500 XP";$("xpBar").style.width=(rem/5)+"%";
  $("totalXp").textContent=xp+" XP";$("nextLevel").textContent="Encore "+(500-rem)+" XP avant le niveau "+(lvl+1)+".";
  $("xpInfoText").textContent="Tu ne perds jamais d'XP en faisant une pause : après 7 jours sans séance, ta reprise rapporte +"+COMEBACK_BONUS+" XP. Une forme basse réduit les gains (jamais sous 60 %).";

  const list=currentWeek(),p=weekProgress(list),[a,b]=weekRange();
  $("weekDone").textContent=p.done+"/"+g.weeklyGoal;$("weekMins").textContent=p.mins;$("streak").textContent=getStreak();
  $("weekLabel").textContent=fmt(a)+" – "+fmt(b,{day:"numeric",month:"short",year:"numeric"});
  $("weekSessions").innerHTML=list.slice().sort((x,y)=>(x.date+(x.time||"")).localeCompare(y.date+(y.time||""))).map(sessionRow).join("");
  $("weekEmpty").classList.toggle("hidden",list.length>0);
  if(!list.length)$("toolsBox").open=true;

  const pct=Math.min(100,Math.round(p.done/g.weeklyGoal*100));
  $("challengeTitle").textContent=p.done+" / "+g.weeklyGoal+" séances réalisées";
  const missing=Math.max(0,g.weeklyGoal-p.planned);
  $("challengeSub").textContent=goalMet(p)?"Objectif de la semaine atteint, bravo !":(missing>0?"Il te manque "+missing+" séance(s) planifiée(s) pour atteindre ton objectif.":pct+"% de ton objectif · chaque séance compte.");
  $("challengeBar").style.width=pct+"%";
  const chip=(txt,ok)=>`<span class="pill ${ok?"ok":""}">${esc(txt)}</span>`;
  let chips="";
  if(g.gymGoal)chips+=chip("Salle "+p.gym+"/"+g.gymGoal,p.gym>=g.gymGoal);
  if(g.homeGoal)chips+=chip("Maison "+p.home+"/"+g.homeGoal,p.home>=g.homeGoal);
  if(goalMet(p))chips+=chip("Objectif +"+GOAL_BONUS+" XP",true);
  if(goalMet(p)&&balanceMet(p))chips+=chip("Équilibre +"+BALANCE_BONUS+" XP",true);
  if(db.restDays.includes(todayIso()))chips+=chip("😴 Repos aujourd'hui",true);
  $("challengeChips").innerHTML=chips;

  $("restBtn").textContent=db.restDays.includes(todayIso())?"😴 Repos noté (annuler)":"😴 Aujourd'hui = repos";
  $("templateInfo").textContent=db.template.length?"Semaine type enregistrée : "+db.template.length+" séance(s).":"Pas encore de semaine type : « Appliquer » te proposera 2 séances en salle + 2 à la maison, modifiables.";

  $("goalTotal").value=g.weeklyGoal;$("goalGym").value=g.gymGoal;$("goalHome").value=g.homeGoal;
  $("versionText").textContent=VERSION;
  renderStats();renderRewards();renderCharacter();renderRecords();
}

/* ---------- Analyses ---------- */
function barRows(groups,iconOf){
  const total=Object.values(groups).reduce((x,y)=>x+y,0);
  if(!total)return "Pas encore de séances réalisées sur cette période.";
  return Object.entries(groups).sort((x,y)=>y[1]-x[1]).map(([k,v])=>`<div class="barrow"><span>${iconOf(k)} ${esc(k)}</span><div class="bar"><i style="width:${v/total*100}%"></i></div><b>${Math.round(v/total*100)}%</b></div>`).join("");
}
function renderChart(){
  const goal=db.settings.weeklyGoal,start=monday(new Date()),W=8,data=[];
  for(let i=W-1;i>=0;i--){const m=addDays(start,-7*i),p=weekProgress(weekSessions(iso(m)));data.push({label:fmt(m,{day:"numeric",month:"numeric"}),n:p.done,mins:p.mins})}
  const max=Math.max(goal,...data.map(d=>d.n),1),w=320,h=176,pl=8,pt=18,pb=44,plotH=h-pt-pb,slot=(w-pl*2)/W,bw=Math.min(26,slot-8),y0=pt+plotH;
  let svg=`<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Séances réalisées par semaine sur 8 semaines">`;
  data.forEach((d,i)=>{
    const x=pl+i*slot+(slot-bw)/2,bh=d.n/max*plotH;
    svg+=`<rect x="${x}" y="${y0-bh}" width="${bw}" height="${Math.max(bh,d.n?2:0)}" rx="5" fill="${d.n>=goal?"#83b994":"#c6ddeb"}"/>`;
    svg+=`<text x="${x+bw/2}" y="${y0-bh-5}" font-size="11" font-weight="700" text-anchor="middle" fill="#172c35">${d.n}</text>`;
    svg+=`<text x="${x+bw/2}" y="${y0+14}" font-size="9" text-anchor="middle" fill="#6d7d82">${esc(d.label)}</text>`;
    svg+=`<text x="${x+bw/2}" y="${y0+27}" font-size="9" text-anchor="middle" fill="#6d7d82">${d.mins}'</text>`;
  });
  const gy=y0-goal/max*plotH;
  svg+=`<line x1="${pl}" x2="${w-pl}" y1="${gy}" y2="${gy}" stroke="#e78b85" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  $("weekChart").innerHTML=svg+"</svg>";
}
function renderStats(){
  renderChart();
  const days=+$("period").value,cutoff=addDays(new Date(),-days),t=todayIso();
  const relevant=db.sessions.filter(s=>parse(s.date)>=cutoff&&s.date<=t);
  const done=relevant.filter(completed),mins=done.reduce((a,s)=>a+sessionMinutes(s),0);
  const due=relevant.filter(s=>completed(s)||s.status==="missed"||s.date<t);
  $("statSessions").textContent=done.length;$("statMinutes").textContent=(mins/60).toFixed(1)+" h";
  $("statAvg").textContent=(due.length?Math.round(done.length/due.length*100):0)+"%";
  $("statWeeks").textContent=new Set(done.map(sessionWeek)).size;
  const byType={},byPlace={};
  done.forEach(s=>{const m=sessionMinutes(s);byType[s.type]=(byType[s.type]||0)+m;const pl=s.place||"Autre";byPlace[pl]=(byPlace[pl]||0)+m});
  $("typeBreakdown").innerHTML=barRows(byType,k=>TYPES[k]||"⚡");
  $("placeBreakdown").innerHTML=barRows(byPlace,k=>({"Salle":"🏟️","Maison":"🏠","Dehors":"🌳"}[k]||"📍"));
  const top=Object.entries(byType).sort((x,y)=>y[1]-x[1])[0],total=Object.values(byType).reduce((x,y)=>x+y,0);
  $("analysisText").textContent=done.length
    ?`Sur les ${days} derniers jours, tu as réalisé ${done.length} séance(s), soit ${(mins/60).toFixed(1)} heures d'activité. ${top?`Ton activité principale est ${top[0]} (${Math.round(top[1]/total*100)}% du temps).`:""} ${due.length?`Ton taux de réalisation des séances arrivées à échéance est de ${Math.round(done.length/due.length*100)}%.`:""}`
    :"Ton bilan apparaîtra après tes premières séances validées.";
}
$("period").onchange=renderStats;

/* ---------- Récompenses ---------- */
function renderRewards(){
  const done=db.sessions.filter(completed),g=db.settings;
  const weeks=[...new Set(done.map(sessionWeek))];
  const goalWeeks=weeks.filter(weekMet).length,balWeeks=weeks.filter(k=>{const p=weekProgress(weekSessions(k));return goalMet(p)&&balanceMet(p)}).length;
  const st=getStreak(),totalMin=done.reduce((a,s)=>a+sessionMinutes(s),0),kinds=new Set(done.map(s=>s.type)).size;
  const b=[["🌱","Premier pas",done.length>=1],["🔥","5 séances",done.length>=5],["🏅","10 séances",done.length>=10],["💯","25 séances",done.length>=25],["🗓️","3 semaines actives",weeks.length>=3],["⚡","Série de 2 semaines",st>=2],["🚀","Série de 4 semaines",st>=4],["⏱️","10 heures de sport",totalMin>=600],["🌈","3 sports différents",kinds>=3],
    ["🎯","Objectif atteint",goalWeeks>=1],["🛡️","4 objectifs atteints",goalWeeks>=4],["⚖️","Salle + maison",balWeeks>=1],["🏆","Premier record battu",db.records.some(r=>r.pr)]];
  $("badges").innerHTML=b.map(x=>`<div class="badgeitem ${x[2]?"unlocked":""}"><div class="emoji">${x[0]}</div><b>${x[1]}</b><span class="small">${x[2]?"Débloqué":"À débloquer"}</span></div>`).join("");
  const p=weekProgress(currentWeek());
  $("quests").innerHTML=`<div class="session"><div class="typeicon">🎯</div><div class="grow"><b>Défi de la semaine</b><div class="muted small">Réaliser ${g.weeklyGoal} séances</div></div><span class="pill">${p.done}/${g.weeklyGoal}</span></div>`
   +`<div class="session"><div class="typeicon">⚖️</div><div class="grow"><b>Équilibre</b><div class="muted small">${g.gymGoal} en salle + ${g.homeGoal} à la maison</div></div><span class="pill">${p.gym}/${g.gymGoal} · ${p.home}/${g.homeGoal}</span></div>`
   +`<div class="session"><div class="typeicon">🧭</div><div class="grow"><b>Explorateur</b><div class="muted small">Pratiquer 3 activités différentes</div></div><span class="pill">${Math.min(kinds,3)}/3</span></div>`;
}

/* ---------- Records ---------- */
function parseTime(str){
  const p=String(str).trim().replace(",",".").split(":").map(Number);
  if(!p.length||p.length>3||p.some(n=>!Number.isFinite(n)||n<0))return NaN;
  return p.length===1?p[0]*60:p.length===2?p[0]*60+p[1]:p[0]*3600+p[1]*60+p[2];
}
function fmtTime(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?h+":"+pad(m)+":"+pad(s):m+":"+pad(s)}
function num(v){return String(parseFloat(Number(v).toFixed(2)))}
function fmtVal(kind,v){return kind==="time"?fmtTime(v):kind==="weight"?num(v)+" kg":kind==="reps"?num(v)+" rép.":num(v)+" km"}
const betterThan=(kind,a,b)=>REC_KINDS[kind].better>0?a>b:a<b;
const bestRec=list=>list.reduce((b,r)=>!b||betterThan(r.kind,r.value,b.value)?r:b,null);
const recKey=name=>name.trim().toLowerCase();

$("recSuggest").innerHTML=REC_SUGGEST.map(([n])=>`<option value="${esc(n)}">`).join("");
$("recName").addEventListener("input",()=>{const m=REC_SUGGEST.find(([n])=>n.toLowerCase()===recKey($("recName").value));if(m)$("recKind").value=m[1]});
$("recDate").value=todayIso();

$("recordForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("recName").value.trim().slice(0,60);if(!name)return;
  const prior=db.records.filter(r=>recKey(r.name)===recKey(name));
  const kind=prior.length?prior[0].kind:$("recKind").value;
  const value=kind==="time"?parseTime($("recValue").value):parseFloat(String($("recValue").value).replace(",","."));
  if(!Number.isFinite(value)||value<=0){toast(kind==="time"?"Format attendu : mm:ss ou h:mm:ss":"Entre une valeur numérique");return}
  const date=$("recDate").value||todayIso();
  const best=bestRec(prior);
  const pr=!!best&&betterThan(kind,value,best.value);
  db.records.push({id:uid(),name:prior.length?prior[0].name:name,kind,value,date,note:$("recNote").value.trim().slice(0,120),pr,points:pr?PR_BONUS:0});
  if(pr)db.xp+=PR_BONUS;
  save();$("recordForm").reset();$("recDate").value=todayIso();
  toast(pr?"🏆 Nouveau record ! +"+PR_BONUS+" XP":best?"Mesure enregistrée":"Référence enregistrée : tu pourras la battre !");
});
function deleteRecord(id){
  const r=db.records.find(x=>x.id===id);if(!r||!confirm("Supprimer cette mesure ?"))return;
  db.xp=Math.max(0,db.xp-(r.points||0));
  db.records=db.records.filter(x=>x.id!==id);save();
}
function renderRecords(){
  if(!db.records.length){$("recordList").textContent="Aucun record enregistré.";return}
  const groups={};db.records.forEach(r=>(groups[recKey(r.name)]=groups[recKey(r.name)]||[]).push(r));
  $("recordList").innerHTML=Object.values(groups).sort((x,y)=>(y.map(r=>r.date).sort().slice(-1)[0]).localeCompare(x.map(r=>r.date).sort().slice(-1)[0])).map(list=>{
    const kind=list[0].kind,best=bestRec(list),sorted=list.slice().sort((x,y)=>y.date.localeCompare(x.date));
    const first=list.slice().sort((x,y)=>x.date.localeCompare(y.date))[0],delta=best.value-first.value;
    const prog=list.length>1&&delta!==0?`Depuis la 1re mesure : ${delta<0?"−":"+"}${kind==="time"?fmtTime(Math.abs(delta)):fmtVal(kind,Math.abs(delta))}`:"";
    return `<div class="rec"><div class="row between"><b>${esc(list[0].name)}</b><span class="pill ok">🏆 ${esc(fmtVal(kind,best.value))}</span></div><div class="muted small">${list.length} mesure(s)${prog?" · "+esc(prog):""}</div>`
      +sorted.map(r=>`<div class="recentry"><span>${esc(fmt(parse(r.date),{day:"numeric",month:"short",year:"numeric"}))} · ${esc(fmtVal(kind,r.value))}${r.pr?" ⭐":""}${r.note?" · "+esc(r.note):""}</span><button class="ghost" data-action="delRecord" data-id="${esc(r.id)}" aria-label="Supprimer cette mesure">✕</button></div>`).join("")+`</div>`;
  }).join("");
}

/* ---------- Navigation ---------- */
function switchTab(id){
  document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id===id));
  document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===id));
  window.scrollTo(0,0);
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));

const ACTIONS={
  done:id=>openDone(id,false),missed:markMissed,undo,edit:editSession,
  trait:(id,b)=>chooseTrait(+b.dataset.level,+b.dataset.index),
  delRecord:deleteRecord,copyPrev:copyPrevWeek,applyTemplate,saveTemplate,toggleRest
};
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-action]");if(!b)return;
  const fn=ACTIONS[b.dataset.action];if(fn)fn(b.dataset.id,b);
});

/* ---------- Objectif ---------- */
$("saveGoals").onclick=()=>{
  const total=clamp(parseInt($("goalTotal").value)||4,1,14),gym=clamp(parseInt($("goalGym").value)||0,0,14),home=clamp(parseInt($("goalHome").value)||0,0,14);
  db.settings={weeklyGoal:total,gymGoal:gym,homeGoal:home};
  if(gym+home>total)toast("Objectif enregistré (attention : salle + maison dépasse le total)");else toast("Objectif enregistré");
  save();
};

/* ---------- Export / import ---------- */
async function exportFile(name,content,type,opts={}){
  const blob=new Blob([content],{type}),file=new File([blob],name,{type});
  if(navigator.share&&(!navigator.canShare||navigator.canShare({files:[file]}))){
    try{await navigator.share({files:[file],title:opts.title||name,text:opts.text||""});return "shared"}
    catch(err){if(err&&err.name==="AbortError")return "cancelled"}
  }
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.rel="noopener";a.style.display="none";
  if(opts.openTab)a.target="_blank";else a.download=name;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  return "downloaded";
}
function backupMeta(){try{return JSON.parse(localStorage.getItem(BACKUP_KEY))||{}}catch(e){return {}}}
function renderBackupStatus(){
  const m=backupMeta(),el=$("backupStatus");
  el.textContent=m.lastExport?"Dernière sauvegarde téléchargée : "+new Date(m.lastExport).toLocaleString("fr-BE")+(Date.now()-new Date(m.lastExport).getTime()>30*86400000?" · Pense à en refaire une.":""):"Aucune sauvegarde exportée depuis cette version.";
}
async function renderStorageStatus(){
  let p="inconnu";
  try{if(navigator.storage&&navigator.storage.persisted)p=(await navigator.storage.persisted())?"protégé":"non garanti par le navigateur"}catch(e){}
  $("storageStatus").textContent="Stockage : "+p+" · copie interne de secours : "+(window.indexedDB?"active":"indisponible")+".";
}
$("exportData").onclick=async()=>{
  const stamp=new Date().toISOString(),payload={...db,fitQuestBackupVersion:3,exportedAt:stamp};
  const r=await exportFile("fitquest-sauvegarde-"+stamp.slice(0,10)+".json",JSON.stringify(payload,null,2),"application/json",{title:"Sauvegarde Fit Quest",text:"Enregistre ce fichier dans Fichiers."});
  if(r==="cancelled")return;
  try{localStorage.setItem(BACKUP_KEY,JSON.stringify({lastExport:stamp}))}catch(e){}
  renderBackupStatus();
  toast(r==="shared"?"Choisis « Enregistrer dans Fichiers » pour conserver la sauvegarde":"Sauvegarde téléchargée");
};
$("importBtn").onclick=()=>$("importFile").click();
$("importFile").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const x=JSON.parse(await f.text());
    if(!x||!Array.isArray(x.sessions)||!Number.isFinite(Number(x.xp||0)))throw new Error("format");
    const valid=x.sessions.every(s=>s&&typeof s.id==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&typeof s.type==="string"&&Number.isFinite(Number(s.duration)));
    if(!valid)throw new Error("sessions");
    if(!confirm("Restaurer cette sauvegarde ? Les données actuellement présentes sur cet appareil seront remplacées.")){e.target.value="";return}
    const clean={...x};delete clean.fitQuestBackupVersion;delete clean.exportedAt;
    db=migrate(clean);
    save();toast("Sauvegarde restaurée");
  }catch(err){toast("Fichier invalide ou incompatible. Aucune donnée remplacée.")}
  e.target.value="";renderBackupStatus();
};
$("resetData").onclick=()=>{
  if(confirm("Supprimer définitivement toutes les séances et la progression de cet appareil ?")){db=migrate(freshDb());save();toast("Données réinitialisées")}
};

/* ---------- Export calendrier (.ics) ---------- */
function icsFold(line){
  const cs=Array.from(line);if(cs.length<=60)return line;
  const out=[cs.slice(0,60).join("")];
  for(let i=60;i<cs.length;i+=59)out.push(" "+cs.slice(i,i+59).join(""));
  return out.join("\r\n");
}
$("calendarExport").onclick=async()=>{
  const escI=s=>String(s).replace(/\\/g,"\\\\").replace(/,/g,"\\,").replace(/;/g,"\\;").replace(/\r?\n/g,"\\n");
  const t=todayIso();
  const planned=db.sessions.filter(s=>s.status!=="done"&&s.status!=="missed"&&s.date>=t&&s.time).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  if(!planned.length){toast("Aucune séance future avec une heure définie à exporter");return}
  const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z");
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Fit Quest//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Fit Quest"];
  planned.forEach(s=>{
    const start=new Date(s.date+"T"+s.time+":00"),end=new Date(start.getTime()+(Number(s.duration)||45)*60000);
    const dt=s.date.replace(/-/g,"")+s.time.replace(":","")+"00";
    const endStr=iso(end).replace(/-/g,"")+pad(end.getHours())+pad(end.getMinutes())+"00";
    lines.push("BEGIN:VEVENT","UID:"+s.id+"@fitquest","DTSTAMP:"+stamp,"DTSTART:"+dt,"DTEND:"+endStr,"SUMMARY:"+escI(s.type+" — "+s.place),"DESCRIPTION:"+escI(s.duration+" minutes. "+(s.notes||"")));
    const mins=Math.max(0,Number(s.remind)||0);
    if(mins>0)lines.push("BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+escI("Rappel Fit Quest : "+s.type),"TRIGGER:-PT"+mins+"M","END:VALARM");
    lines.push("END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  const r=await exportFile("fitquest-rappels-calendrier.ics",lines.map(icsFold).join("\r\n"),"text/calendar;charset=utf-8",{title:"Rappels Fit Quest",text:"Enregistre ce fichier puis ouvre-le pour ajouter les séances au Calendrier.",openTab:true});
  if(r==="cancelled")return;
  toast(planned.length+" séance(s) préparée(s). Enregistre le fichier puis ouvre-le pour l'ajouter à Calendrier.");
};

/* ---------- Démarrage ---------- */
if(initial.status==="corrupt")toast("⚠️ Données illisibles : une copie du contenu a été conservée. Tentative de restauration…");
if(initial.status==="empty"||initial.status==="corrupt")recoverFromMirror();
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().then(renderStorageStatus).catch(()=>{});
if("serviceWorker" in navigator&&location.protocol.startsWith("http")){
  const hadController=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadController)toast("Nouvelle version installée : ferme puis rouvre Fit Quest.")});
}
resetForm();
renderBackupStatus();
renderStorageStatus();
render();
