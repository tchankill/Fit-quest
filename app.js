const $=id=>document.getElementById(id);
const KEY="fitquest_v1";
const BACKUP_KEY="fitquest_backup_meta_v1";
const TYPES={"CrossFit":"🏋️","Hyrox":"🔥","Course à pied":"🏃","Renforcement":"💪","Mobilité":"🧘","Marche":"🚶","Vélo":"🚴","Natation":"🏊","Autre":"⚡"};
let db=load(), offset=0;
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{sessions:[],xp:0,created:new Date().toISOString()}}catch(e){return {sessions:[],xp:0}}}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render()}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function dateOnly(d){return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function iso(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
function parse(s){let [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)}
function monday(d){let x=dateOnly(d);x.setDate(x.getDate()-(x.getDay()+6)%7);return x}
function weekRange(){let m=monday(new Date());m.setDate(m.getDate()+offset*7);let e=new Date(m);e.setDate(e.getDate()+6);return [m,e]}
function fmt(d,opt={day:"numeric",month:"short"}){return d.toLocaleDateString("fr-BE",opt)}
function weekKey(d){return iso(monday(d))}
function xpLevel(xp){return Math.floor(xp/500)+1}
function xpNext(xp){return xp%500}
function toast(t){let el=$("toast");el.textContent=t;el.style.display="block";clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.style.display="none",2600)}
function currentWeek(){let [a,b]=weekRange();return db.sessions.filter(s=>s.date>=iso(a)&&s.date<=iso(b))}
function completed(s){return s.status==="done"}
function getStreak(){let weeks=[...new Set(db.sessions.filter(completed).map(s=>weekKey(parse(s.date))))].sort().reverse();if(!weeks.length)return 0;let count=0, cursor=monday(new Date());let current=iso(cursor);if(!weeks.includes(current)){cursor.setDate(cursor.getDate()-7);current=iso(cursor)}for(let w of weeks){if(w===current){count++;cursor.setDate(cursor.getDate()-7);current=iso(cursor)}else if(w<current)break}return count}
function render(){
 let xp=db.xp||0, lvl=xpLevel(xp), rem=xpNext(xp);$("levelTag").textContent="NIVEAU "+lvl;$("xpText").textContent=rem+" / 500 XP";$("xpBar").style.width=(rem/5)+"%";$("totalXp").textContent=xp+" XP";$("nextLevel").textContent="Encore "+(500-rem)+" XP avant le niveau "+(lvl+1)+".";
 let list=currentWeek(), done=list.filter(completed), mins=done.reduce((a,s)=>a+(+s.actual||+s.duration),0);$("weekDone").textContent=done.length+"/"+list.length;$("weekMins").textContent=mins;$("streak").textContent=getStreak();
 let [a,b]=weekRange();$("weekLabel").textContent=fmt(a,{day:"numeric",month:"short"})+" – "+fmt(b,{day:"numeric",month:"short",year:"numeric"});
 let sorted=list.slice().sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time));$("weekSessions").innerHTML=sorted.map(s=>{let d=parse(s.date);return `<div class="session ${completed(s)?"done":""}"><div class="day">${d.toLocaleDateString("fr-BE",{weekday:"short"}).toUpperCase()}<b>${d.getDate()}</b></div><div class="typeicon">${TYPES[s.type]||"⚡"}</div><div class="grow"><div class="session-title">${esc(s.type)}</div><div class="muted small">${esc(s.place)} · ${s.duration} min ${s.time?"· "+s.time:""}</div><div class="status">${completed(s)?"✓ Réalisée · "+(s.actual||s.duration)+" min":s.status==="missed"?"Non réalisée":s.status==="moved"?"Reportée":"À faire"}</div></div><div class="actions">${completed(s)?`<button class="secondary" onclick="undo('${s.id}')">↶</button>`:`<button onclick="markDone('${s.id}')">✓</button>`}<button class="ghost" onclick="editSession('${s.id}')">✎</button></div></div>`}).join("");
 $("weekEmpty").classList.toggle("hidden",list.length>0);
 let pct=list.length?Math.round(done.length/list.length*100):0;$("challengeTitle").textContent=list.length?`${done.length} / ${list.length} séances réalisées`:"Planifie ta semaine";$("challengeSub").textContent=list.length?`${pct}% de ton objectif hebdomadaire · ${pct>=80?"Défi réussi !": "Chaque séance compte."}`:"Ajoute tes séances pour définir ton défi."; $("challengeBar").style.width=pct+"%";
 renderStats();renderRewards();
}
function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function markDone(id){let s=db.sessions.find(x=>x.id===id);if(!s||completed(s))return;let actual=prompt("Durée réellement effectuée en minutes ?",s.duration);if(actual===null)return;actual=Math.max(1,Math.min(600,parseInt(actual)||s.duration));s.status="done";s.actual=actual;let points=({CrossFit:60,Hyrox:60,"Course à pied":50,Renforcement:50,Mobilité:30,Marche:25,Vélo:40,Natation:45,Autre:35})[s.type]||35;s.points=points;db.xp=(db.xp||0)+points;let wk=currentWeek();if(wk.length&&wk.every(completed))db.xp+=100;save();toast("Séance validée ! +"+points+" XP 🎉")}
function undo(id){let s=db.sessions.find(x=>x.id===id);if(!s)return;db.xp=Math.max(0,(db.xp||0)-(s.points||0));s.status="todo";delete s.actual;delete s.points;save();toast("Validation annulée")}
function editSession(id){let s=db.sessions.find(x=>x.id===id);if(!s)return;$("editId").value=id;$("date").value=s.date;$("type").value=s.type;$("duration").value=s.duration;$("place").value=s.place;$("time").value=s.time||"";$("remind").value=s.remind||0;$("notes").value=s.notes||"";$("formTitle").textContent="Modifier la séance";$("saveBtn").textContent="Enregistrer";$("cancelEdit").classList.remove("hidden");switchTab("plan")}
$("sessionForm").addEventListener("submit",e=>{e.preventDefault();let id=$("editId").value;let obj={id:id||uid(),date:$("date").value,type:$("type").value,duration:+$("duration").value,place:$("place").value,time:$("time").value,remind:+$("remind").value,notes:$("notes").value,status:"todo"};if(id){let old=db.sessions.find(s=>s.id===id);if(old&&old.status==="done"){obj.status="done";obj.actual=old.actual;obj.points=old.points}db.sessions=db.sessions.map(s=>s.id===id?obj:s)}else db.sessions.push(obj);save();resetForm();toast(id?"Séance modifiée":"Séance ajoutée")});
function resetForm(){$("sessionForm").reset();$("editId").value="";$("date").value=iso(new Date());$("duration").value=45;$("formTitle").textContent="Planifier une séance";$("saveBtn").textContent="Ajouter la séance";$("cancelEdit").classList.add("hidden")}
$("cancelEdit").onclick=resetForm;
$("quickAdd").onclick=()=>{resetForm();$("date").value=iso(new Date());switchTab("plan")};
$("prevWeek").onclick=()=>{offset--;render()};$("nextWeek").onclick=()=>{offset++;render()};
function switchTab(id){document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id===id));document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===id));if(id==="stats")renderStats();if(id==="rewards")renderRewards();window.scrollTo(0,0)}
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
function renderStats(){let days=+$("period").value, cutoff=new Date();cutoff.setDate(cutoff.getDate()-days);let relevant=db.sessions.filter(s=>parse(s.date)>=dateOnly(cutoff)&&parse(s.date)<=dateOnly(new Date()));let done=relevant.filter(completed),mins=done.reduce((a,s)=>a+(+s.actual||+s.duration),0),past=relevant.filter(s=>s.status==="done"||s.status==="missed");$("statSessions").textContent=done.length;$("statMinutes").textContent=(mins/60).toFixed(1)+" h";$("statAvg").textContent=(past.length?Math.round(done.length/past.length*100):0)+"%";$("statWeeks").textContent=new Set(done.map(s=>weekKey(parse(s.date)))).size;
 let groups={};done.forEach(s=>groups[s.type]=(groups[s.type]||0)+(+s.actual||+s.duration));let total=Object.values(groups).reduce((a,b)=>a+b,0);$("typeBreakdown").innerHTML=total?Object.entries(groups).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="barrow"><span>${TYPES[k]||"⚡"} ${esc(k)}</span><div class="bar"><i style="width:${v/total*100}%"></i></div><b>${Math.round(v/total*100)}%</b></div>`).join(""):"Pas encore de séances réalisées sur cette période.";
 let top=Object.entries(groups).sort((a,b)=>b[1]-a[1])[0];$("analysisText").textContent=done.length?`Sur les ${days} derniers jours, tu as réalisé ${done.length} séance(s), soit ${(mins/60).toFixed(1)} heures d'activité. ${top?`Ton activité principale est ${top[0]} (${Math.round(top[1]/total*100)}% du temps).`:""} ${past.length?`Ton taux de réalisation des séances planifiées arrivées à échéance est de ${Math.round(done.length/past.length*100)}%.`:"Planifie davantage de séances pour obtenir un taux de réalisation."}`:"Ton bilan apparaîtra après tes premières séances validées."}
$("period").onchange=renderStats;
function renderRewards(){let done=db.sessions.filter(completed),weeks=new Set(done.map(s=>weekKey(parse(s.date)))).size,st=getStreak();let b=[["🌱","Premier pas",done.length>=1],["🔥","5 séances",done.length>=5],["🏅","10 séances",done.length>=10],["💯","25 séances",done.length>=25],["🗓️","3 semaines actives",weeks>=3],["⚡","Série de 2 semaines",st>=2],["🚀","Série de 4 semaines",st>=4],["⏱️","10 heures de sport",done.reduce((a,s)=>a+(+s.actual||+s.duration),0)>=600],["🌈","3 sports différents",new Set(done.map(s=>s.type)).size>=3]];$("badges").innerHTML=b.map(x=>`<div class="badgeitem ${x[2]?"unlocked":""}"><div class="emoji">${x[0]}</div><b>${x[1]}</b><span class="small">${x[2]?"Débloqué":"À débloquer"}</span></div>`).join("");let wk=currentWeek(),count=wk.filter(completed).length;$("quests").innerHTML=`<div class="session"><div class="typeicon">🎯</div><div class="grow"><b>Défi de la semaine</b><div class="muted small">Réaliser 80 % des séances planifiées</div></div><span class="pill">${wk.length?Math.round(count/wk.length*100):0}%</span></div><div class="session"><div class="typeicon">🧭</div><div class="grow"><b>Explorateur</b><div class="muted small">Pratiquer 3 activités différentes</div></div><span class="pill">${new Set(done.map(s=>s.type)).size}/3</span></div>`}
async function exportCalendarFile(name,content){
 // iOS Safari / écran d’accueil : privilégier la feuille de partage plutôt que
 // le téléchargement HTML5, qui échoue parfois avec les URL blob.
 const blob=new Blob([content],{type:"text/calendar;charset=utf-8"});
 const file=new File([blob],name,{type:"text/calendar"});
 if(navigator.share && (!navigator.canShare || navigator.canShare({files:[file]}))){
  try{await navigator.share({files:[file],title:"Rappels Fit Quest",text:"Enregistre ce calendrier puis ouvre le fichier pour ajouter les séances à Calendrier."});toast("Choisis Enregistrer dans Fichiers, puis ouvre le .ics pour l’ajouter à Calendrier.");return}
  catch(err){if(err && err.name==="AbortError")return;}
 }
 // Repli Safari : ouvrir le fichier dans un onglet au lieu de forcer son téléchargement.
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";a.style.display="none";document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
 toast("Fichier calendrier ouvert. Utilise Partager ou Enregistrer dans Fichiers si nécessaire.");
}
function backupMeta(){try{return JSON.parse(localStorage.getItem(BACKUP_KEY))||{}}catch(e){return {}}}
function renderBackupStatus(){let m=backupMeta(),el=$("backupStatus");if(!el)return;el.textContent=m.lastExport?"Dernière sauvegarde téléchargée : "+new Date(m.lastExport).toLocaleString("fr-BE")+(Date.now()-new Date(m.lastExport).getTime()>30*86400000?" · Pense à en refaire une.":""):"Aucune sauvegarde exportée depuis cette version."}
$("exportData").onclick=()=>{let stamp=new Date().toISOString();let payload={...db,fitQuestBackupVersion:1,exportedAt:stamp};exportFile("fitquest-sauvegarde-"+stamp.slice(0,10)+".json",JSON.stringify(payload,null,2),"application/json");localStorage.setItem(BACKUP_KEY,JSON.stringify({lastExport:stamp}));renderBackupStatus();toast("Sauvegarde téléchargée")};
$("importBtn").onclick=()=>$("importFile").click();$("importFile").onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let x=JSON.parse(await f.text());if(!x||!Array.isArray(x.sessions)||!Number.isFinite(Number(x.xp||0)))throw Error("format");let valid=x.sessions.every(s=>s&&typeof s.id==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&typeof s.type==="string"&&Number.isFinite(Number(s.duration)));if(!valid)throw Error("sessions");if(!confirm("Restaurer cette sauvegarde ? Les données actuellement présentes sur cet appareil seront remplacées.")){e.target.value="";return}db={sessions:x.sessions,xp:Number(x.xp)||0,created:x.created||new Date().toISOString()};save();toast("Sauvegarde restaurée")}catch(err){toast("Fichier invalide ou incompatible. Aucune donnée remplacée.")}e.target.value="";renderBackupStatus()};
$("resetData").onclick=()=>{if(confirm("Supprimer définitivement toutes les séances et la progression de cet appareil ?")){db={sessions:[],xp:0};save();toast("Données réinitialisées")}};
$("calendarExport").onclick=async()=>{
 let escI=s=>String(s).replace(/\\/g,"\\\\").replace(/,/g,"\\,").replace(/;/g,"\\;").replace(/\r?\n/g,"\\n");
 let today=iso(new Date());
 let planned=db.sessions.filter(s=>s.status!=="done"&&s.status!=="missed"&&s.date>=today&&s.time).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 if(!planned.length){toast("Aucune séance future avec une heure définie à exporter");return}
 let lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Fit Quest//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
 planned.forEach(s=>{
  let dt=s.date.replace(/-/g,"")+s.time.replace(":","")+"00";
  let start=new Date(s.date+"T"+s.time+":00"),end=new Date(start.getTime()+s.duration*60000);
  let endstr=iso(end).replace(/-/g,"")+String(end.getHours()).padStart(2,"0")+String(end.getMinutes()).padStart(2,"0")+"00";
  lines.push("BEGIN:VEVENT","UID:"+escI(s.id)+"@fitquest","DTSTAMP:"+new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/, "Z"),"DTSTART:"+dt,"DTEND:"+endstr,"SUMMARY:"+escI(s.type+" — "+s.place),"DESCRIPTION:"+escI(s.duration+" minutes. "+(s.notes||"")));
  let mins=Math.max(0,Number(s.remind)||0);
  if(mins>0)lines.push("BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:"+escI("Rappel Fit Quest : "+s.type),"TRIGGER:-PT"+mins+"M","END:VALARM");
  lines.push("END:VEVENT");
 });
 lines.push("END:VCALENDAR");
 await exportCalendarFile("fitquest-rappels-calendrier.ics",lines.join("\r\n"));
 toast(planned.length+" séance(s) préparée(s) pour Calendrier");
};
$("date").value=iso(new Date());
if("serviceWorker"in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("sw.js").catch(()=>{});
renderBackupStatus();
render();