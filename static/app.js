const T={en:{ai:"AI Core",net:"Network Radar",srv:"Server Control",fil:"File Manager",gam:"Game Center",sec:"Security Center",mon:"Device Monitor",set:"Settings",send:"Send",clear:"Clear",ask:"Ask KADER AI...",scan:"Scan",name:"Name",cmd:"Command (e.g. python -m http.server 8000)",add:"Add",up:"Upload",mkdir:"New folder",newfile:"New file",score:"Score",best:"Best",play:"Play",target:"Private IP (blank = this device)",lang:"Language",save:"Save",offline:"Server unreachable. Run: python app.py",start:"Start",stop:"Stop",logs:"Logs",del:"Delete",open:"Open",edit:"Edit",dl:"Download",keyset:"API key saved",nokey:"No API key set",nodev:"No devices found. Android may block ARP table access (no root) — use Scan or run on a PC/Termux.",cpu:"CPU",ram:"Memory",disk:"Storage",bat:"Battery",nobat:"Battery data unavailable in this environment",safe:"No risky open ports found",risk:"Risk",gameover:"Game over",conf:"Delete?",fname:"File name",content:"Content",score2:"Security score",empty:"Empty"},
ar:{ai:"نواة الذكاء الاصطناعي",net:"رادار الشبكة",srv:"التحكم بالسيرفرات",fil:"مدير الملفات",gam:"مركز الألعاب",sec:"مركز الأمان",mon:"مراقب الجهاز",set:"الإعدادات",send:"إرسال",clear:"مسح",ask:"اسأل KADER AI...",scan:"فحص",name:"الاسم",cmd:"الأمر (مثال: python -m http.server 8000)",add:"إضافة",up:"رفع",mkdir:"مجلد جديد",newfile:"ملف جديد",score:"النتيجة",best:"الأفضل",play:"ابدأ",target:"IP خاص (فارغ = هذا الجهاز)",lang:"اللغة",save:"حفظ",offline:"تعذر الاتصال بالخادم. شغّل: python app.py",start:"تشغيل",stop:"إيقاف",logs:"السجل",del:"حذف",open:"فتح",edit:"تعديل",dl:"تنزيل",keyset:"تم حفظ المفتاح",nokey:"لا يوجد مفتاح API",nodev:"لا أجهزة. قد يمنع أندرويد قراءة جدول ARP بدون صلاحيات root — جرّب الفحص أو شغّل على حاسوب/Termux.",cpu:"المعالج",ram:"الذاكرة",disk:"التخزين",bat:"البطارية",nobat:"بيانات البطارية غير متاحة في هذه البيئة",safe:"لا منافذ خطرة مفتوحة",risk:"الخطورة",gameover:"انتهت اللعبة",conf:"حذف؟",fname:"اسم الملف",content:"المحتوى",score2:"درجة الأمان",empty:"فارغ"}};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
let lang="ar",cwd="";
const t=k=>T[lang][k]||k;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function toast(m){const e=$("#toast");e.textContent=m;e.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove("on"),3500)}
async function api(u,o={}){try{if(o.body&&!(o.body instanceof FormData)){o={...o,headers:{"Content-Type":"application/json"},body:JSON.stringify(o.body)}}
 const r=await fetch(u,o);const j=await r.json();if(j.error&&!j.message)toast(j.error);return j}catch(e){toast(t("offline"));return null}}
const fmt=b=>b>1e9?(b/1e9).toFixed(1)+" GB":b>1e6?(b/1e6).toFixed(1)+" MB":(b/1e3).toFixed(0)+" KB";
const TABS=[["ai","🧠"],["net","📡"],["srv","🖥"],["fil","📁"],["gam","🎮"],["sec","🛡"],["mon","📊"],["set","⚙"]];
function applyLang(){document.documentElement.lang=lang;document.documentElement.dir=lang=="ar"?"rtl":"ltr";
 $$("[data-i]").forEach(e=>e.textContent=t(e.dataset.i));$$("[data-p]").forEach(e=>e.placeholder=t(e.dataset.p));
 $("#nav").innerHTML=TABS.map(([id,ic])=>`<button data-t="${id}"><span>${ic}</span>${t(id)}</button>`).join("");
 $$("#nav button").forEach(b=>b.onclick=()=>show(b.dataset.t));show(cur);keyState()}
let cur="ai",monT;
function show(id){cur=id;$$("section").forEach(s=>s.classList.toggle("on",s.id==id));$$("#nav button").forEach(b=>b.classList.toggle("on",b.dataset.t==id));
 clearInterval(monT);if(id=="ai")loadChat();if(id=="net")scan(0);if(id=="srv")loadSrv();if(id=="fil")loadFiles();if(id=="gam")loadScores();if(id=="mon"){mon();monT=setInterval(mon,2500)}}
setInterval(()=>$("#clock").textContent=new Date().toLocaleTimeString(),1000);
// AI
function bubble(r,x){const d=document.createElement("div");d.className="m "+r;d.textContent=x;$("#msgs").append(d);$("#msgs").scrollTop=1e9}
async function loadChat(){const h=await api("/api/chat");$("#msgs").innerHTML="";(h||[]).forEach(m=>bubble(m.role,m.text))}
async function send(){const q=$("#q").value.trim();if(!q)return;$("#q").value="";bubble("user",q);const r=await api("/api/chat",{method:"POST",body:{text:q}});
 if(!r)return;if(r.reply)bubble("assistant",r.reply);else{$("#msgs").lastChild.remove();toast(r.message||r.error)}}
$("#send").onclick=send;$("#q").onkeydown=e=>e.key=="Enter"&&send();
$("#clr").onclick=async()=>{await api("/api/chat",{method:"DELETE"});loadChat()};
// Network
async function scan(full){$("#devs").textContent="...";const r=await api("/api/network"+(full?"?scan=1":""));if(!r)return;
 $("#netinfo").textContent=`${r.hostname} · ${r.local_ip}`;
 $("#devs").innerHTML=r.devices.length?r.devices.map(d=>`<div class="item"><span>${esc(d.ip)}<br><small>${esc(d.name)}</small></span><small dir="ltr">${d.mac}</small></div>`).join(""):t("nodev")}
$("#scan").onclick=()=>scan(1);
// Servers
async function loadSrv(){const l=await api("/api/servers");if(!l)return;$("#slist").innerHTML=l.map(s=>`<div class="card item"><span><b>${esc(s.name)}</b> <small class="${s.running?"ok":"hi"}">●</small><br><small dir="ltr">${esc(s.cmd)}</small></span><div>
 <button data-a="${s.running?"stop":"start"}" data-id="${s.id}">${t(s.running?"stop":"start")}</button><button class="ghost" data-a="logs" data-id="${s.id}">${t("logs")}</button><button class="red" data-a="delete" data-id="${s.id}">${t("del")}</button></div></div>`).join("");
 $$("#slist button").forEach(b=>b.onclick=async()=>{const r=await api(`/api/servers/${b.dataset.id}/${b.dataset.a}`,{method:"POST"});if(b.dataset.a=="logs")$("#slog").textContent=r.log||t("empty");else loadSrv()})}
$("#sadd").onclick=async()=>{await api("/api/servers",{method:"POST",body:{name:$("#sn").value,cmd:$("#sc").value}});$("#sn").value=$("#sc").value="";loadSrv()};
// Files
async function loadFiles(){const r=await api("/api/files?path="+encodeURIComponent(cwd));if(!r||r.error)return;$("#path").textContent="/"+cwd;
 const up=cwd?`<div class="item"><button class="ghost" id="back">..</button></div>`:"";
 $("#flist").innerHTML=up+(r.items.map(f=>`<div class="item"><span>${f.dir?"📁":"📄"} ${esc(f.name)} <small>${f.dir?"":fmt(f.size)}</small></span><div>
 ${f.dir?`<button data-a="open" data-n="${esc(f.name)}">${t("open")}</button>`:`<button data-a="edit" data-n="${esc(f.name)}">${t("edit")}</button><button class="ghost" data-a="dl" data-n="${esc(f.name)}">${t("dl")}</button>`}
 <button class="red" data-a="del" data-n="${esc(f.name)}">${t("del")}</button></div></div>`).join("")||t("empty"));
 const bk=$("#back");if(bk)bk.onclick=()=>{cwd=cwd.split("/").slice(0,-1).join("/");loadFiles()};
 $$("#flist [data-a]").forEach(b=>b.onclick=()=>fileAct(b.dataset.a,b.dataset.n))}
const join=n=>cwd?cwd+"/"+n:n;
async function fileAct(a,n){if(a=="open"){cwd=join(n);return loadFiles()}
 if(a=="dl")return location.href="/api/files/download?path="+encodeURIComponent(join(n));
 if(a=="del"){if(!confirm(t("conf")))return;await api("/api/files/delete",{method:"POST",body:{path:cwd,name:n}})}
 if(a=="edit"){const r=await api("/api/files/read",{method:"POST",body:{path:cwd,name:n}});const x=prompt(t("content"),r.text);if(x!==null)await api("/api/files/write",{method:"POST",body:{path:cwd,name:n,text:x}})}
 loadFiles()}
$("#mk").onclick=async()=>{const n=prompt(t("name"));if(n){await api("/api/files/mkdir",{method:"POST",body:{path:cwd,name:n}});loadFiles()}};
$("#nf").onclick=async()=>{const n=prompt(t("fname"));if(n){await api("/api/files/write",{method:"POST",body:{path:cwd,name:n,text:""}});loadFiles()}};
$("#up").onclick=()=>$("#fin").click();
$("#fin").onchange=async e=>{const f=new FormData();f.append("path",cwd);[...e.target.files].forEach(x=>f.append("file",x));await api("/api/files/upload",{method:"POST",body:f});e.target.value="";loadFiles()};
// Games: Snake
async function loadScores(){const r=await api("/api/scores");const s=(r||[]).find(x=>x.game=="snake");$("#best").textContent=s?s.best:0}
const cv=$("#cv"),cx=cv.getContext("2d"),N=20,S=cv.width/N;let sn,dir,food,sc,tm;
function draw(){cx.fillStyle="#05050a";cx.fillRect(0,0,cv.width,cv.height);cx.fillStyle="#ff2bd6";cx.fillRect(food[0]*S,food[1]*S,S-2,S-2);cx.fillStyle="#00e5ff";sn.forEach(p=>cx.fillRect(p[0]*S,p[1]*S,S-2,S-2))}
function step(){const h=[sn[0][0]+dir[0],sn[0][1]+dir[1]];if(h[0]<0||h[1]<0||h[0]>=N||h[1]>=N||sn.some(p=>p[0]==h[0]&&p[1]==h[1]))return end();
 sn.unshift(h);if(h[0]==food[0]&&h[1]==food[1]){sc++;food=[Math.random()*N|0,Math.random()*N|0]}else sn.pop();$("#sco").textContent=sc;draw()}
async function end(){clearInterval(tm);toast(t("gameover")+" "+sc);await api("/api/scores",{method:"POST",body:{game:"snake",score:sc}});loadScores()}
function turn(x,y){if(x+dir[0]||y+dir[1])dir=[x,y]}
$("#play").onclick=()=>{clearInterval(tm);sn=[[10,10]];dir=[1,0];food=[5,5];sc=0;draw();tm=setInterval(step,130)};
$$("[data-d]").forEach(b=>b.onclick=()=>turn(...b.dataset.d.split(",").map(Number)));
addEventListener("keydown",e=>{const m={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];if(m&&dir&&cur=="gam"){e.preventDefault();turn(...m)}});
let tx,ty;cv.ontouchstart=e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY};
cv.ontouchend=e=>{if(!dir)return;const dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;Math.abs(dx)>Math.abs(dy)?turn(dx>0?1:-1,0):turn(0,dy>0?1:-1)};
// Security
$("#sscan").onclick=async()=>{$("#sres").textContent="...";const r=await api("/api/security/scan",{method:"POST",body:{target:$("#tg").value.trim()}});if(!r||r.error){$("#sres").textContent="";return}
 $("#sres").innerHTML=`<p>${r.target} — ${t("score2")}: <b class="${r.score<70?"hi":"ok"}">${r.score}/100</b></p>`+(r.open.length?r.open.map(o=>`<div class="item"><span>${o.port} · ${o.service}</span><b class="${o.risk=="high"?"hi":""}">${t("risk")}: ${o.risk}</b></div>`).join(""):`<p class="ok">${t("safe")}</p>`)};
// Monitor
async function mon(){const r=await api("/api/monitor");if(!r)return;const rows=[[t("cpu"),r.cpu,Math.round(r.cpu||0)+"%"],[t("ram"),r.mem_used/r.mem_total*100,fmt(r.mem_used)+" / "+fmt(r.mem_total)],[t("disk"),r.disk_used/r.disk_total*100,fmt(r.disk_used)+" / "+fmt(r.disk_total)]];
 let b=r.battery;if(!b&&navigator.getBattery){try{const x=await navigator.getBattery();b={percent:x.level*100,charging:x.charging}}catch(e){}}
 if(b)rows.push([t("bat")+(b.charging?" ⚡":""),b.percent,Math.round(b.percent)+"%"]);$("#monnote").textContent=b?"":t("nobat");
 $("#bars").innerHTML=rows.map(([n,p,l])=>`<div>${n} <small>${l}</small><div class="bar"><i style="width:${Math.min(100,p||0)}%"></i></div></div>`).join("")}
// Settings
async function keyState(){const s=await api("/api/settings");if(s)$("#keystate").textContent=t(s.has_key?"keyset":"nokey")}
$("#lang").onchange=async e=>{lang=e.target.value;await api("/api/settings",{method:"POST",body:{lang}});applyLang()};
$("#savekey").onclick=async()=>{await api("/api/settings",{method:"POST",body:{api_key:$("#key").value.trim()}});$("#key").value="";keyState()};
(async()=>{const s=await api("/api/settings");if(s){lang=s.lang;$("#lang").value=lang}applyLang()})();
