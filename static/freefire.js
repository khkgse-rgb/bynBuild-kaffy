/* FREE FIRE ID SEARCH - standalone module; plugs into KADER OS via TABS/T only */
Object.assign(T.en,{ff:"Free Fire ID",ffid:"Player ID (digits only)",ffsearch:"SEARCH",ffprov:"Data provider",ffurl:"Provider URL (https, must contain {uid}, optional {region})",ffkey:"API key (if required)",ffhint:"Garena has no official public lookup API. Use a provider you are authorized to use; only fields it returns are shown. Never enter a player's password.",ffsaved:"Provider saved",ffscan:"Searching account…",ffmiss:"Not provided by the source: ",
 ffe:{invalid_id:"Invalid ID: use 6–12 digits.",invalid_region:"Invalid region.",no_provider:"No data provider configured. Open “Data provider” and add one.",not_found:"Account not found, or the source has no data for it.",auth:"The provider rejected the API key.",rate:"Provider rate limit reached. Try again later.",unavailable:"Data source unavailable. Try again later.",bad_response:"The provider returned an unreadable response.",unsafe_host:"Provider host is not allowed.",bad_url:"URL must start with https:// and contain {uid}."},
 ffl:{nickname:"Name",level:"Level",rank:"Rank",region:"Region",skins:"Skins",characters:"Characters",stats:"Statistics",avatar:"Avatar",banner:"Banner"}});
Object.assign(T.ar,{ff:"بحث Free Fire",ffid:"Player ID (أرقام فقط)",ffsearch:"SEARCH",ffprov:"مزوّد البيانات",ffurl:"رابط المزوّد (https ويحتوي {uid} واختيارياً {region})",ffkey:"مفتاح API (إن لزم)",ffhint:"لا توجد API عامة رسمية من Garena للبحث. استخدم مزوّداً مصرّحاً لك؛ تُعرض الحقول التي يعيدها فقط. لا تُدخل كلمة مرور أي لاعب.",ffsaved:"تم حفظ المزوّد",ffscan:"جارٍ البحث عن الحساب…",ffmiss:"غير متوفر من المصدر: ",
 ffe:{invalid_id:"المعرّف غير صالح: استخدم من 6 إلى 12 رقماً.",invalid_region:"منطقة غير صالحة.",no_provider:"لم يتم إعداد مزوّد بيانات. افتح «مزوّد البيانات» وأضف واحداً.",not_found:"الحساب غير موجود أو لا يملك المصدر بيانات عنه.",auth:"رفض المزوّد مفتاح API.",rate:"تم بلوغ حد الطلبات. حاول لاحقاً.",unavailable:"مصدر البيانات غير متاح. حاول لاحقاً.",bad_response:"أعاد المزوّد استجابة غير مقروءة.",unsafe_host:"عنوان المزوّد غير مسموح.",bad_url:"يجب أن يبدأ الرابط بـ https:// ويحتوي {uid}."},
 ffl:{nickname:"الاسم",level:"المستوى",rank:"الرتبة",region:"المنطقة",skins:"الملابس",characters:"الشخصيات",stats:"الإحصائيات",avatar:"الصورة",banner:"البانر"}});
TABS.push(["ff","🔥"]);
(()=>{
const s=document.createElement("section");s.id="ff";
s.innerHTML=`<h2 data-i="ff"></h2>
<div class="row"><input id="ffid" inputmode="numeric" maxlength="12" data-p="ffid" dir="ltr"><select id="ffreg" style="max-width:110px"></select></div>
<div class="row"><button id="ffgo" data-i="ffsearch"></button></div>
<div id="ffload"><span data-i="ffscan"></span></div><div id="ffres"></div>
<details><summary data-i="ffprov"></summary><p class="hint" data-i="ffhint"></p>
<input id="ffurl" data-p="ffurl" dir="ltr"><div class="row"><select id="ffauth"><option value="header">Header X-API-Key</option><option value="bearer">Bearer</option><option value="query">?key=</option></select>
<input id="ffkey" type="password" data-p="ffkey" dir="ltr"></div><button id="ffsave" data-i="save"></button></details>`;
document.querySelector("main").append(s);
const L=()=>T[lang],ffe=c=>(L().ffe[c]||c);
const row=(l,v)=>`<div><b>${esc(v)}</b><small>${esc(l)}</small></div>`;
const chips=a=>`<div class="ffchips">${a.map(x=>`<span>${x.image?`<img src="${esc(x.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:""}${esc(x.name)}</span>`).join("")}</div>`;
function card(p){const l=L().ffl,miss=["avatar","banner","rank","skins","characters","stats"].filter(k=>!p[k]).map(k=>l[k]);
 return `<div class="ffc"><div class="ffb" ${p.banner?`style="background-image:url('${esc(p.banner)}')"`:""}></div>
 <div class="ffh">${p.avatar?`<img src="${esc(p.avatar)}" alt="" referrerpolicy="no-referrer">`:`<div class="ffav"></div>`}<div><h3>${esc(p.nickname||"—")}</h3><small dir="ltr">ID ${esc(p.uid)}${p.region?" · "+esc(p.region):""}</small></div>${p.level?`<span class="ffbadge">Lv ${esc(p.level)}</span>`:""}</div>
 ${p.rank?`<div class="ffs">${row(l.rank,p.rank)}</div>`:""}
 ${p.characters?`<h4>${l.characters}</h4>${chips(p.characters)}`:""}${p.skins?`<h4>${l.skins}</h4>${chips(p.skins)}`:""}
 ${p.stats?`<h4>${l.stats}</h4><div class="ffs">${Object.entries(p.stats).map(([k,v])=>row(k,v)).join("")}</div>`:""}
 ${miss.length?`<div class="ffmiss">${L().ffmiss}${miss.join(", ")}</div>`:""}</div>`}
async function go(){const id=$("#ffid").value.trim();$("#ffres").innerHTML="";
 if(!/^\d{6,12}$/.test(id))return toast(ffe("invalid_id"));
 $("#ffload").classList.add("on");$("#ffgo").disabled=true;
 const r=await api("/api/ff/search",{method:"POST",body:{uid:id,region:$("#ffreg").value}});
 $("#ffload").classList.remove("on");$("#ffgo").disabled=false;if(!r)return;
 if(r.error)return $("#ffres").innerHTML=`<p class="hi">${esc(ffe(r.error))}</p>`;
 $("#ffres").innerHTML=card(r.player)}
$("#ffid").oninput=e=>e.target.value=e.target.value.replace(/\D/g,"");
$("#ffid").onkeydown=e=>e.key=="Enter"&&go();$("#ffgo").onclick=go;
$("#ffsave").onclick=async()=>{const r=await api("/api/ff/config",{method:"POST",body:{url:$("#ffurl").value,auth:$("#ffauth").value,key:$("#ffkey").value}});
 if(r&&r.ok){toast(L().ffsaved);$("#ffkey").value=""}else if(r)toast(ffe(r.error))};
(async()=>{const c=await api("/api/ff/config");if(!c)return;$("#ffreg").innerHTML=c.regions.map(x=>`<option>${x}</option>`).join("");$("#ffurl").value=c.url;$("#ffauth").value=c.auth})();
})();
