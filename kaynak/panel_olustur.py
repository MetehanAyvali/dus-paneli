# kaynak/temel.html (tek kişilik ilk sürüm) dosyasından çok kullanıcılı "DUS Paneli.html" üretir.
# temel.html değişmez; panel ayrı dosyadır. Çalıştır: python kaynak/panel_olustur.py
import io, os, sys
K = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = io.open(os.path.join(K, "kaynak", "temel.html"), encoding="utf8").read()
s = src

def rep(a, b, n=1):
    global s
    c = s.count(a)
    if c != n: sys.exit(f"beklenen {n}, bulunan {c}: {a[:70]!r}")
    s = s.replace(a, b)

# ---------- başlık, marka ----------
rep("<title>DUS Çalışma Masası</title>", "<title>DUS Paneli</title>\n"
    '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="DUS Paneli"><meta name="apple-mobile-web-app-status-bar-style" content="black"><meta name="theme-color" content="#0A0717">\n'
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&family=Onest:wght@400..700&display=swap">')
rep('<div><b>DUS Çalışma Masası</b><span>DUS 2027 çalışma masası</span></div>', '<div><b id="brandName">DUS Paneli</b><span id="brandSub"></span></div>')
rep('<div class="sm" style="color:var(--steel)">gün kaldı, 24 Ekim 2027</div>', '<div class="sm" style="color:var(--steel)" id="railExam"></div>\n      <div class="who"><button id="whoBtn" onclick="go(\'account\')"></button><button class="out" onclick="logout()">Çıkış</button></div>')

# ---------- uygulama betiği girişten sonra yüklenir ----------
rep('<script src="veri/icerik.js"></script>\n<script>\n"use strict";', '<!--AUTH-->\n<script type="text/plain" id="app">\n"use strict";')  # icerik.js girişten sonra yüklenir
# ilerleme sunucudan gelir ve sunucuya yazılır
rep('JSON.parse(localStorage.getItem(KEY)||"{}"));', 'window.PROFILE_DATA || {});')
rep('const save = () => localStorage.setItem(KEY, JSON.stringify(S));', 'const save = () => AUTH.saveData(S);')
rep('localStorage.setItem(KEY,JSON.stringify(d)); location.reload();', 'AUTH.saveData(d, true).then(() => location.reload());')

# ---------- profil ----------
rep('const EXAM = new Date(2027, 9, 24), START = new Date(2026, 11, 7);',
    'const PF = window.PROFILE, NAME = PF.name, GOAL = PF.goal || "", OFFW = PF.offw || [0];\n'
    'const EXAM = new Date(PF.exam + "T00:00:00"), START = new Date(PF.start + "T00:00:00");\n'
    'const dz = n => { const x = new Date(EXAM); x.setDate(x.getDate()+n); return x.getFullYear()+"-"+String(x.getMonth()+1).padStart(2,"0")+"-"+String(x.getDate()).padStart(2,"0"); };')
rep('"Bugün attığın her adım seni 24 Ekim 2027\'ye bir adım daha yaklaştırıyor."', '"Bugün attığın her adım seni sınav gününe bir adım daha yaklaştırıyor."')
rep('"DUS Çalışma Masası bir hayal değil, bir takvim. Takvim işliyor."', '"Hedefin bir hayal değil, bir takvim. Takvim işliyor."')
rep('from:"2027-04-05", to:"2027-06-30"', 'from:"", to:dz(-116)')
rep('from:"2027-07-01", to:"2027-09-30"', 'from:dz(-115), to:dz(-24)')
rep('from:"2027-10-01", to:"2027-10-23"', 'from:dz(-23), to:dz(-1)')
rep('{id:1, t:"İlk tur", from:"2026-12-07", to:null', '{id:1, t:"İlk tur", from:PF.start, to:null')

# ---------- tatil günleri ve izinler ----------
rep('const nextWorkDay = d => { while (d.getDay() === 0) d = addDays(d,1); return d; }; // pazar tatil',
    '// haftalık tatil günleri + izin günleri (S.off). base=1: yalnızca haftalık tatil (asıl plan tarihleri için)\n'
    'const isOff = (d, base) => OFFW.includes(d.getDay()) || (!base && !!S.off[ymd(d)]);\n'
    'const nextWorkDay = (d, base) => { for (let k=0; k<400 && isOff(d, base); k++) d = addDays(d,1); return d; };')
rep('const KEY = "dus-masa-v1"; // v1 ile aynı anahtar: eski ilerleme korunur', 'const KEY = PF.key;')
rep('osym:{}},', 'osym:{}, off:{}},')
rep('let d = START; items.forEach((it,i) => { it.i = i; d = nextWorkDay(d); it.planned',
    'let d = START; items.forEach((it,i) => { it.i = i; d = nextWorkDay(d, 1); it.planned')
rep('d.getDay()===0 && S.active[ymd(addDays(d,-1))]', 'isOff(d) && S.active[ymd(addDays(d,-1))]')
rep('if (d.getDay()===0) return `<div class="d off"><div class="top"><span>${fmt(d,{weekday:"short"})} ${d.getDate()}</span></div><div class="mut sm">Tatil</div></div>`;',
    'if (isOff(d)) return `<div class="d off" onclick="openDay(\'${key}\')"><div class="top"><span>${fmt(d,{weekday:"short"})} ${d.getDate()}</span></div><div class="mut sm">${S.off[key]?"İzin":"Tatil"}</div></div>`;')
rep('const cls = [d.getMonth()!==mo?"out":"", d.getDay()===0?"sun":""', 'const cls = [d.getMonth()!==mo?"out":"", isOff(d)?"sun":""')
rep("${!list.length && d.getDay()===0 && d>=START && key<=end ? '<div class=\"ph\">Tatil</div>' : \"\"}",
    "${!list.length && isOff(d) && d>=START && key<=end ? `<div class=\"ph\">${S.off[key]?\"İzin\":\"Tatil\"}</div>` : \"\"}")
rep('${!list.length && ph && d.getDay()!==0 ?', '${!list.length && ph && !isOff(d) ?')
rep(': sd.getDay()===0 ? `<p class="mut">Pazar: dinlenme günü. Hafif bir yürüyüş, bol uyku.</p>`',
    ': isOff(sd) ? `<p class="mut">${S.off[Cal.sel]?"İzin günü: bu güne görev verilmez, kalan günler ileri kaydı.":"Haftalık tatil günü. Hafif bir yürüyüş, bol uyku."}</p>`')
# seçili gün paneline izin düğmesi
rep('     : Cal.sel < ymd(START) ? `<p class="mut">Program 7 Aralık 2026 Pazartesi başlıyor.</p>` : `<p class="mut">Bu güne görev düşmüyor.</p>`}\n  </div>`;',
    '     : Cal.sel < ymd(START) ? `<p class="mut">Program ${fmtW(START)} başlıyor.</p>` : `<p class="mut">Bu güne görev düşmüyor.</p>`}\n'
    '    ${Cal.sel >= tk && Cal.sel < ymd(EXAM) && !isOff(sd, 1) && !sl.some(j => S.done[j]) ? `<div class="row" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--grid)"><button class="btn ghost sm" onclick="toggleOff(\'${Cal.sel}\')">${S.off[Cal.sel]?"İzni kaldır":"Bu günü izin yap"}</button><span class="mut sm">${S.off[Cal.sel]?"Görevler bu güne geri döner.":"Bu günün görevi ve sonrası bir iş günü ileri kayar."}</span></div>` : ""}\n  </div>`;')
rep('function selDay(k){ Cal.sel = k; render(); }',
    'function selDay(k){ Cal.sel = k; render(); }\n'
    'function toggleOff(k){ if (S.off[k]) delete S.off[k]; else S.off[k] = 1; save(); toast(S.off[k] ? `${fmt(parse(k))} izin günü yapıldı. Program kaydırıldı.` : "İzin kaldırıldı. Program geri alındı."); render(); }')
rep('<p class="mut sm" style="margin:8px 0 0">Bir günü kaçırırsan kalan günler otomatik olarak ileri kayar; pazarlar tatil.',
    '<p class="mut sm" style="margin:8px 0 0">Bir günü kaçırırsan kalan günler otomatik olarak ileri kayar. Önceden bildiğin boş günler için takvimde günü seçip “Bu günü izin yap” de.')
# ana sayfada bugünü ertele
rep('<button class="btn ghost" onclick="startPomo(\'${it.id||""}\')">${svg("pomo")} Pomodoro başlat</button></div>`;',
    '<button class="btn ghost" onclick="startPomo(\'${it.id||""}\')">${svg("pomo")} Pomodoro başlat</button>${isToday && !doneToday.length ? `<button class="btn ghost" onclick="toggleOff(\'${tk}\')">Bugünü ertele</button>` : ""}</div>`;')

# ---------- takvimde sürükle-bırak ----------
rep('return `<div class="c ${cls}" onclick="selDay(\'${key}\')">',
    'return `<div class="c ${cls}" onclick="selDay(\'${key}\')" ondragover="dragOver(event)" ondragleave="this.classList.remove(\'drop\')" ondrop="dropTask(event,\'${key}\')">')
rep('return `<div class="t ${it.kind} ${S.done[j]?"done":""}">',
    'return `<div class="t ${it.kind} ${S.done[j]?"done":""}" ${S.done[j]?"":`draggable="true" ondragstart="dragTask(event,${j})" ondragend="DRAG=null" title="Başka bir güne sürükle"`}>')
rep('function selDay(k){ Cal.sel = k; render(); }',
    'function selDay(k){ Cal.sel = k; render(); }\n'
    '// görev sıralı ilerler: ileri taşımak aradaki iş günlerini izin yapar, geri taşımak aradaki izinleri kaldırır\n'
    'let DRAG = null;\n'
    'function dragTask(e, j){ DRAG = j; e.dataTransfer.setData("text/plain", String(j)); e.dataTransfer.effectAllowed = "move"; }\n'
    'function dragOver(e){ if (DRAG === null) return; e.preventDefault(); e.currentTarget.classList.add("drop"); }\n'
    'function dropTask(e, key){ e.preventDefault(); e.currentTarget.classList.remove("drop"); const j = DRAG; DRAG = null; if (j !== null) moveTask(j, key); }\n'
    'function moveTask(j, key){ const from = schedule()[j], tk = ymd(today0());\n'
    '  if (S.done[j]) return toast("Tamamlanan gün taşınamaz");\n'
    '  if (key === from) return;\n'
    '  if (key < tk) return toast("Geçmiş bir güne taşınamaz");\n'
    '  if (key >= ymd(EXAM)) return toast("Sınav gününe ya da sonrasına taşınamaz");\n'
    '  if (isOff(parse(key), 1)) return toast("Haftalık tatil gününe taşınamaz");\n'
    '  if (key > from) { for (let d = parse(from); ymd(d) < key; d = addDays(d,1)) if (!isOff(d,1)) S.off[ymd(d)] = 1; }\n'
    '  else for (let d = parse(key); ymd(d) < from; d = addDays(d,1)) delete S.off[ymd(d)];\n'
    '  save(); const now = schedule()[j];\n'
    '  toast(now === key ? `${itTitle(PLAN[j])}, ${fmt(parse(key))} gününe taşındı; sonraki görevler de kaydı.` : `Bu görev en erken ${fmt(parse(now))} gününe gelebilir; önceki görevler sırada.`);\n'
    '  Cal.sel = now; render(); }')
rep('Önceden bildiğin boş günler için takvimde günü seçip “Bu günü izin yap” de.',
    'Önceden bildiğin boş günler için takvimde günü seçip “Bu günü izin yap” de ya da görevi sürükleyip başka bir güne bırak.')

# ---------- isim ve tarihler ----------
rep('toast(firstOpen()<0 ? "İlk tur tamamlandı. Tebrikler!"', 'toast(firstOpen()<0 ? `İlk tur tamamlandı. Tebrikler ${NAME}!`')
rep('${head(`${greet()}`,', '${head(`${greet()} ${esc(NAME)}`,')
rep('`<p>DUS sınav günü. Başarılar.</p>`', '`<p>DUS sınav günü. Başarılar ${esc(NAME)}.</p>`')
rep('tarihinde bitiyor (plan: 1 Nisan 2027).`', 'tarihinde bitiyor (plan: ${fmt(parse(PLAN[PLAN.length-1].planned))}).`')
rep('"odak":"mola"}, DUS Çalışma Masası` : "DUS Çalışma Masası";', '"odak":"mola"}, DUS Paneli` : "DUS Paneli";')
rep('new Notification("DUS Çalışma Masası", {body})', 'new Notification("DUS Paneli", {body})')
rep('Planına göre ilk tur bitince (Nisan 2027) haftada', 'Planına göre ilk tur bitince haftada')
rep('a.download=`dus-masa-yedek-', 'a.download=`dus-paneli-${PF.user}-yedek-')
rep('const months = []; for (let d = new Date(2026,11,1);', 'const months = []; for (let d = new Date(START.getFullYear(), START.getMonth(), 1);')
rep('${head("Planım", "DUS 2027 hazırlık stratejisi")}', '${head("Planım", `DUS ${EXAM.getFullYear()} hazırlık stratejisi`)}')
rep("<p class=\"lead\">24 Ekim 2027 DUS'ta ortodonti kontenjanına yetecek puan.",
    "<p class=\"lead\">${fmt(EXAM)} ${EXAM.getFullYear()} DUS'ta ${GOAL ? esc(lower(GOAL))+\" kontenjanına\" : \"hedeflediğin branşa\"} yetecek puan.")
rep('Pazar tatil. Bir gün kaçarsa program kendiliğinden kayar.', '${offNames()} tatil. Bir gün kaçarsa program kendiliğinden kayar.')
rep('<li><b>Pazar tatil.</b> Seri pazar yüzünden bozulmaz; dinlenmek planın parçası.</li>', '<li><b>${offNames()} tatil.</b> Seri tatil günleri yüzünden bozulmaz; dinlenmek planın parçası.</li>')
rep('<small>Pazarlar seriyi bozmaz</small>', '<small>Tatil günleri seriyi bozmaz</small>')
rep('Asıl plan 7 Aralık 2026 – 1 Nisan 2027, 100 çalışma günü.', 'Asıl plan ${fmt(START)} ${START.getFullYear()} – ${fmt(parse(PLAN[PLAN.length-1].planned))}, ${PLAN.length} çalışma günü.')
rep('<div class="sheet" style="margin-top:16px"><details><summary>Planın çıktığı ilk mesajım</summary>', '${PF.legacy ? `<div class="sheet" style="margin-top:16px"><details><summary>Planın çıktığı ilk mesajım</summary>')
rep('1. Grup recall</pre></details></div>\n  <div class="sheet flat"', '1. Grup recall</pre></details></div>` : ""}\n  <div class="sheet flat"')
# not: ilk mesaj bloğu içinde ` yoksa template literal güvenli
assert s.count("1. Grup recall</pre>") == 1

# ---------- hesap sayfası ----------
rep('["prog","İlerleme"],["about","Planım"]];', '["prog","İlerleme"],["about","Planım"],["account","Hesabım"]];\nif (PF.admin) TABS.push(["users","Admin paneli"]);')
rep("  ext:'<path d=\"M14 4h6v6M20 4l-9 9M18 14v6H4V6h6\"/>'};",
    "  ext:'<path d=\"M14 4h6v6M20 4l-9 9M18 14v6H4V6h6\"/>',\n  users:'<circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .7 3 2.6 3.5 5.5\"/>',\n  account:'<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6\"/>'};")
ACCOUNT = r'''
/* ================= hesap ================= */
const DAYN = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
function offNames(){ return OFFW.length ? OFFW.map(d => DAYN[d]).join(", ") : "Hiçbir gün"; }
VIEWS.account = () => {
  const offs = Object.keys(S.off).filter(k => k >= ymd(today0())).sort();
  $("#main").innerHTML = `${head("Hesabım", `${esc(NAME)} olarak giriş yaptın (kullanıcı adı: ${esc(PF.user)}).`)}
  <div class="grid g2">
    <form class="sheet stack" onsubmit="event.preventDefault();saveProfile(this)">
      <h2>Profil ve program</h2>
      <label class="fld">Adın<input name="name" required maxlength="40" value="${esc(NAME)}"></label>
      <label class="fld">Hedef branş<input name="goal" maxlength="60" value="${esc(GOAL)}" list="branslar"></label>
      <div class="grid g2"><label class="fld">Sınav tarihi<input type="date" name="exam" required value="${PF.exam}"></label>
        <label class="fld">Program başlangıcı<input type="date" name="start" required value="${PF.start}"></label></div>
      <fieldset class="fld"><legend>Haftalık tatil günleri</legend><div class="row">${[1,2,3,4,5,6,0].map(d=>`<label class="chk"><input type="checkbox" name="off" value="${d}" ${OFFW.includes(d)?"checked":""}> ${DAYN[d]}</label>`).join("")}</div></fieldset>
      <p class="mut sm">Başlangıç tarihi veya tatil günleri değişirse yapılmamış günler yeniden dizilir; tamamladığın günler korunur.</p>
      <div class="row"><button class="btn">Kaydet</button></div>
    </form>
    <div class="stack">
      <div class="sheet"><h2>İzin günleri</h2>
        ${offs.length ? `<ul class="plain">${offs.map(k=>`<li class="row between"><span>${fmtW(parse(k))}</span><button class="btn ghost sm" onclick="toggleOff('${k}');">Kaldır</button></li>`).join("")}</ul>` : `<p class="mut">Önümüzdeki günlerde izin yok. Takvimde bir gün seçip “Bu günü izin yap” diyebilirsin.</p>`}
      </div>
      <form class="sheet stack" onsubmit="event.preventDefault();changePass(this)">
        <h2>Şifre değiştir</h2>
        <label class="fld">Mevcut şifre<input type="password" name="old" required autocomplete="current-password"></label>
        <label class="fld">Yeni şifre (en az 8 karakter)<input type="password" name="nw" required minlength="8" autocomplete="new-password"></label>
        <div class="row"><button class="btn ghost">Şifreyi değiştir</button></div>
      </form>
      <div class="sheet flat"><h4>Kayıtların nerede?</h4><p class="mut sm">Hesabın ve ilerlemen DUS Paneli sunucusunun veritabanında, yalnızca senin hesabına bağlı saklanır. Şifren geri çevrilemeyecek biçimde özetlenir; kimse göremez.</p>
        <div class="row" style="margin-top:8px"><button class="btn ghost" onclick="logout()">Çıkış yap</button></div></div>
    </div>
  </div>`;
};
/* ---------- admin paneli (veriler sunucudan; sunucu her işlemde adminliği denetler) ---------- */
const ADM = {sel:null, q:"", data:null, busy:false};
// bir kullanıcının ham verisinden özet: ilk tur, soru, deneme, aktiflik
function admStats(r){ const d = r.veri || {}, done = d.done || {}, ans = Object.values(d.ans || {}), ok = ans.filter(a => a.ok).length;
  const act = Object.keys(d.active || {}).sort(), ex = d.exams || [], wk = ymd(addDays(today0(), -6));
  return {...r, done:Object.keys(done).length, ans:ans.length, ok, pct: ans.length ? Math.round(ok/ans.length*100) : null,
    exams:ex.length, net: ex.length ? f2(netOf(totOf(ex[ex.length-1]))) : "-", lastAct: act[act.length-1] || null, week: act.filter(k => k >= wk).length,
    wrong:(d.wrong || []).length, off:Object.keys(d.off || {}).length,
    course: id => { const ds = courseDays(id); return ds.filter(i => done[i]).length / ds.length; }}; }
async function admLoad(){ try { ADM.data = await AUTH.admin(); } catch (e) { ADM.data = {hata:e.message}; } if (location.hash === "#users") render(); }
VIEWS.users = () => { if (!PF.admin) return go("home");
  if (!ADM.data) { $("#main").innerHTML = `${head("Admin paneli", "Yükleniyor…")}`; admLoad(); return; }
  if (ADM.data.hata) { $("#main").innerHTML = `${head("Admin paneli", esc(ADM.data.hata))}`; ADM.data = null; return; }
  const all = ADM.data.kullanicilar.map(admStats), wk = Date.now() - 7*864e5, note = ADM.data.duyuru;
  const tot = sum(all.map(r => r.ans)), okAll = sum(all.map(r => r.ok)), avg = all.length ? Math.round(sum(all.map(r => r.done))/all.length/PLAN.length*100) : 0;
  const sel = all.find(r => r.u === ADM.sel), dtt = t => fmt(new Date(t),{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
  $("#main").innerHTML = `${head("Admin paneli", `Hesapları yönet, duyuru yayınla, ilerlemeyi izle. Kayıtlar bu bilgisayardaki sunucuda; bu sayfayı yalnızca adminler görür.`,
    `<button class="btn ghost" onclick="admExport()">Yedek indir</button>`)}
  <div class="grid g4">
    <div class="sheet flat kv"><small>Kullanıcı</small><span class="num">${all.length}</span><small>${all.filter(r=>r.admin).length} admin</small></div>
    <div class="sheet flat kv"><small>Son 7 günde giren</small><span class="num">${all.filter(r => (r.last||0) > wk).length}</span><small>${all.filter(r => r.week).length} kişi bu hafta çalıştı</small></div>
    <div class="sheet flat kv"><small>Ortalama ilk tur</small><span class="num">%${avg}</span><div class="bar occ"><i style="width:${avg}%"></i></div></div>
    <div class="sheet flat kv"><small>Çözülen soru</small><span class="num">${tot}</span><small>${tot ? `Doğru oranı %${Math.round(okAll/tot*100)}` : "Henüz soru çözülmedi"}</small></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <form class="sheet stack" onsubmit="event.preventDefault();admNotice(this.t.value)">
      <div class="row between"><h2>Duyuru</h2>${note ? `<span class="mut sm">${fmtW(new Date(note.at))}, ${esc(note.by)}</span>` : ""}</div>
      <p class="mut sm">Tüm kullanıcıların ana sayfasında, sınav sayacının hemen altında görünür. Kullanıcı kapatana kadar kalır.</p>
      <textarea name="t" rows="3" maxlength="400" placeholder="Örnek: Cumartesi 10.00'da ortak deneme sınavı var.">${note ? esc(note.t) : ""}</textarea>
      <div class="row"><button class="btn">${note ? "Güncelle" : "Yayınla"}</button>${note ? `<button type="button" class="btn ghost" onclick="admNotice('')">Duyuruyu kaldır</button>` : ""}</div>
    </form>
    <form class="sheet stack" onsubmit="event.preventDefault();admCreate(this)">
      <div class="row between"><h2>Yeni kullanıcı</h2>
        <label class="chk sm"><input type="checkbox" ${ADM.data.kayitAcik?"checked":""} onchange="admOpen(this.checked)"> Herkes kendi hesabını açabilsin</label></div>
      <p class="mut sm">${ADM.data.kayitAcik ? "Giriş ekranında “Hesap oluştur” açık." : "Giriş ekranında hesap açmak kapalı; hesapları yalnızca sen açarsın."} Açtığın hesaba geçici bir şifre ver; kişi girince Hesabım'dan değiştirebilir.</p>
      <div class="grid g2"><label class="fld">Ad<input name="name" required maxlength="40"></label><label class="fld">Kullanıcı adı<input name="u" required pattern="[a-z0-9._\\-]{3,24}" autocapitalize="none"></label></div>
      <label class="fld">Geçici şifre (en az 8 karakter)<input name="p" type="text" required minlength="8" autocomplete="off"></label>
      <div class="row"><button class="btn">Hesabı aç</button></div>
    </form>
  </div>
  ${sel ? admDetail(sel) : ""}
  <div class="sheet" style="margin-top:16px">
    <div class="row between"><h2>Kullanıcılar</h2><input type="search" placeholder="Ad ya da kullanıcı adı ara" value="${esc(ADM.q)}" oninput="ADM.q=this.value;admTable()" style="max-width:260px" aria-label="Kullanıcı ara"></div>
    <div id="admTable" style="overflow-x:auto;margin-top:12px">${admRows()}</div>
  </div>
  <div class="sheet" style="margin-top:16px"><h2>İşlem kaydı</h2><p class="mut sm">Girişler ve yönetim işlemleri; son 60 kayıt.</p>
    <ul class="plain adm-log">${ADM.data.kayitlar.map(k => `<li><span class="mut sm">${dtt(k.at)}</span> <b>${esc(k.actor||"-")}</b> ${esc(k.action)}${k.target?` <b>${esc(k.target)}</b>`:""}</li>`).join("") || "<li class='mut'>Kayıt yok.</li>"}</ul></div>`;
};
function admRows(){ const q = lower(ADM.q), dt = t => t ? fmt(new Date(t),{day:"numeric",month:"short"}) : "-";
  const L = ADM.data.kullanicilar.map(admStats).filter(r => !q || lower(r.name + " " + r.u).includes(q));
  if (!L.length) return `<p class="mut">Aramaya uyan kullanıcı yok.</p>`;
  return `<table class="adm"><tr><th>Kullanıcı</th><th>Rol</th><th>İlk tur</th><th>Soru</th><th>Deneme</th><th>Son giriş</th><th></th></tr>
  ${L.map(r => `<tr class="${ADM.sel===r.u?"on":""}"><td><b>${esc(r.name)}</b>${r.u===PF.user?' <span class="chip">sen</span>':""}<div class="mut sm">${esc(r.u)}${r.goal?` / ${esc(r.goal)}`:""}</div></td>
    <td>${r.admin?'<span class="chip soru">Admin</span>':'Kullanıcı'}</td>
    <td><div class="sm">${r.done}/${PLAN.length}</div><div class="bar occ" style="width:90px"><i style="width:${r.done/PLAN.length*100}%"></i></div></td>
    <td>${r.ans}${r.pct!==null?`<div class="mut sm">%${r.pct} doğru</div>`:""}</td><td>${r.exams}${r.exams?`<div class="mut sm">son ${r.net} net</div>`:""}</td><td>${dt(r.last)}</td>
    <td><div class="row" style="flex-wrap:nowrap">
      <button class="btn ghost sm" onclick="ADM.sel=ADM.sel==='${r.u}'?null:'${r.u}';render()">${ADM.sel===r.u?"Kapat":"Detay"}</button>
      <button class="btn ghost sm" onclick="admPass('${r.u}')">Şifre ver</button>
      ${r.u===PF.user?"":`<button class="btn ghost sm" onclick="admRole('${r.u}',${!r.admin})">${r.admin?"Adminliği al":"Admin yap"}</button><button class="btn ghost sm" onclick="admDel('${r.u}')">Sil</button>`}</div></td></tr>`).join("")}</table>`; }
function admTable(){ $("#admTable").innerHTML = admRows(); }
function admDetail(r){ return `<div class="sheet adm-detail" style="margin-top:16px">
  <div class="row between"><div><h2>${esc(r.name)}</h2><p class="mut sm">${esc(r.u)}${r.goal?`, hedef ${esc(r.goal)}`:""}. Kayıt ${r.created?fmtW(new Date(r.created)):"-"}. Sınav ${r.exam?fmtW(parse(r.exam)):"-"}.</p></div>
    <div class="row"><button class="btn ghost sm" onclick="admReset('${r.u}')">İlerlemeyi sıfırla</button><button class="btn ghost sm" onclick="ADM.sel=null;render()">Kapat</button></div></div>
  <div class="grid g4" style="margin-top:12px">
    <div class="kv"><small>Bu hafta çalıştığı gün</small><span class="num">${r.week}</span><small>Son çalışma ${r.lastAct?fmtW(parse(r.lastAct)):"yok"}</small></div>
    <div class="kv"><small>Soru başarısı</small><span class="num">${r.pct!==null?"%"+r.pct:"-"}</span><small>${r.ok}/${r.ans} doğru</small></div>
    <div class="kv"><small>Yanlış defteri</small><span class="num">${r.wrong}</span><small>soru</small></div>
    <div class="kv"><small>İzin günü</small><span class="num">${r.off}</span><small>gün</small></div>
  </div>
  <h4 style="margin-top:18px">Ders bazında ilk tur</h4>
  <div class="adm-courses">${ORDER.map(id => { const p = Math.round(r.course(id)*100); return `<div><span class="sm">${esc(C[id][0])}</span><div class="bar ${p>=100?"occ":""}"><i style="width:${p}%"></i></div><span class="sm mut">%${p}</span></div>`; }).join("")}</div>
</div>`; }
// her yönetim işlemi: sunucuya yaz, sonucu söyle, listeyi sunucudan yeniden al
async function admRun(what, body, okMsg){ if (ADM.busy) return; ADM.busy = true;
  try { await AUTH.adminDo(what, body); toast(okMsg); return true; } catch (e) { toast(e.message); return false; }
  finally { ADM.busy = false; ADM.data = null; render(); } }
const admNotice = t => admRun("duyuru", {t:t.trim()}, t.trim() ? "Duyuru yayınlandı" : "Duyuru kaldırıldı");
const admOpen = on => admRun("ayar", {kayitAcik:on}, on ? "Herkes hesap açabilir" : "Hesap açmak kapatıldı");
const admCreate = f => admRun("kullanici", {name:f.name.value.trim(), u:f.u.value.trim().toLowerCase(), p:f.p.value}, `${f.u.value.trim()} hesabı açıldı. Şifresini kendisine ilet.`);
async function admPass(u){ const nw = prompt(`${u} için yeni şifre (en az 8 karakter). Açık oturumları kapanır:`); if (nw === null) return;
  if (nw.length < 8) return toast("Şifre en az 8 karakter olmalı");
  admRun("sifre", {u, nw}, `${u} için yeni şifre kaydedildi. Şifreyi kendisine ilet.`); }
const admRole = (u, on) => admRun("rol", {u, admin:on}, on ? `${u} artık admin` : `${u} artık kullanıcı`);
function admDel(u){ if (!confirm(`${u} hesabı ve tüm ilerlemesi kalıcı olarak silinecek. Bu geri alınamaz. Silinsin mi?`)) return;
  if (ADM.sel === u) ADM.sel = null; admRun("sil", {u}, `${u} silindi`); }
async function admReset(u){ if (!confirm(`${u} kullanıcısının tüm ilerlemesi (tamamlanan günler, çözülen sorular, kartlar, denemeler, izinler) kalıcı olarak silinecek. Hesap ve şifre kalır. Bu geri alınamaz. Sıfırlansın mı?`)) return;
  if (await admRun("sifirla", {u}, `${u} kullanıcısının ilerlemesi sıfırlandı`) && u === PF.user) location.reload(); }
async function admExport(){ try { const d = await AUTH.backup(), b = new Blob([JSON.stringify(d, null, 1)], {type:"application/json"}), a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = `dus-paneli-tum-kullanicilar-${ymd(today0())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast("Yedek indirildi (şifreler dahil değil)"); }
  catch (e) { toast(e.message); } }
// duyuru: tüm kullanıcıların ana sayfasında, kapatılana kadar
function noticeHTML(){ const n = AUTH.notice(); if (!n || S.noticeSeen === n.at) return "";
  return `<div class="notice" role="status"><div><small>Duyuru, ${esc(n.by)}</small><p>${esc(n.t)}</p></div><button class="btn ghost sm" onclick="S.noticeSeen=${n.at};save();render()">Tamam</button></div>`; }
async function saveProfile(f){ const fd = new FormData(f), exam = fd.get("exam"), start = fd.get("start");
  if (start >= exam) return toast("Başlangıç tarihi sınavdan önce olmalı");
  try { await AUTH.update({name: fd.get("name").trim(), goal: fd.get("goal").trim(), exam, start, offw: fd.getAll("off").map(Number)});
    await AUTH.saveData(S, true); location.reload(); } catch (e) { toast(e.message); } }
async function changePass(f){ const fd = new FormData(f);
  const r = await AUTH.changePass(fd.get("old"), fd.get("nw")); toast(r === true ? "Şifre değiştirildi. Diğer cihazlardaki oturumların kapandı." : r); if (r === true) f.reset(); }
function logout(){ AUTH.logout(); }
$("#brandName").textContent = "DUS Paneli"; $("#brandSub").textContent = `${NAME} · DUS ${EXAM.getFullYear()}`;
$("#railExam").textContent = `gün kaldı, ${fmt(EXAM)} ${EXAM.getFullYear()}`; $("#whoBtn").textContent = NAME;
'''
rep('/* ================= başlat ================= */\nrender();\n</script>',
    ACCOUNT + '/* ASISTAN */\n/* ================= başlat ================= */\nrender();\n</script>')

# ---------- ana sayfa kavsi: gece paneli, parlayan tel, renkli lastikli braketler ----------
rep('<svg class="arch ${enter?"anim":""}" viewBox="0 0 440 290"', '<svg class="arch night ${enter?"anim":""}" viewBox="0 0 440 290"')
rep('const now = cur === id, fill = pr>=1 ? "#1F9D74" : "#14213D";', 'const now = cur === id, fill = pr>=1 ? "#3FD0A4" : "#7FA7FF", lig = ["#E8467C","#3FD0A4","#F2B632","#7FA7FF"][k%4];')
rep('rx="${7+3*mol}" fill="#fff" stroke="${now?"#E8467C":"#8A97A8"}" stroke-width="${now?2.4:1.4}"/>',
    'rx="${7+3*mol}" fill="rgba(233,239,247,.06)" stroke="${now?"#E8467C":"rgba(201,213,230,.4)"}" stroke-width="${now?2.4:1.2}"/>')
rep('<rect x="-4.5" y="-4" width="9" height="8" rx="1.5" fill="${now?"#E8467C":"#C6CFDA"}" stroke="#fff" stroke-width="1"/>',
    '<rect x="-4.5" y="-4" width="9" height="8" rx="1.5" fill="#DCE4EC"/><circle class="lg" r="6" fill="none" stroke="${now?"#E8467C":lig}" stroke-width="2.2"/>')
rep('<path class="wire" d="${wire}" fill="none" stroke="#8A97A8" stroke-width="2"/>',
    '<defs><linearGradient id="hw" x1="0" x2="1"><stop offset="0" stop-color="#8FA3BF"/><stop offset=".5" stop-color="#F4F7FB"/><stop offset="1" stop-color="#8FA3BF"/></linearGradient><filter id="hg" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
    '<path class="wire" d="${wire}" fill="none" stroke="url(#hw)" stroke-width="2.6" filter="url(#hg)"/>')
rep('<text x="${cx}" y="168" text-anchor="middle" style="font-size:56px;fill:#14213D;font-weight:600">${daysLeft()}</text>',
    '<text x="${cx}" y="170" text-anchor="middle" class="big">${daysLeft()}</text>')
rep('<div class="arch-legend"><span><i style="background:#14213D"></i>Devam eden</span><span><i style="background:#1F9D74"></i>İlk tur bitti</span>',
    '<div class="arch-legend"><span><i style="background:#7FA7FF"></i>Devam eden</span><span><i style="background:#3FD0A4"></i>İlk tur bitti</span>')
rep('<p class="mut sm" style="text-align:center;margin-top:8px">Her diş bir ders.', '<p class="sm arch-note">Her diş bir ders.')
rep("${head(`${greet()} ${esc(NAME)}`, `${fmtW(today0())}. ${esc(pick(QUOTES))}`)}", "${head(`${greet()} ${esc(NAME)}`, `${fmtW(today0())}. ${esc(pick(QUOTES))}`)}${noticeHTML()}")  # başlık sonra xhero olur; duyuru açılışın hemen altında

# ---------- yeni ana sayfa: koyu açılış + taş zeminde bugünün görevi ----------
rep('${head(`${greet()} ${esc(NAME)}`, `${fmtW(today0())}. ${esc(pick(QUOTES))}`)}', '${xhero()}')
rep('<div class="hero">\n    <div class="sheet today-task">${task}</div>\n    <div class="sheet arch-wrap">',
    '<section class="xtoday">${task}</section>\n  <div class="hide">')
rep('<button class="btn" onclick="openNotes(\'${last.c}\',${last.p})">Okumaya devam et</button></div>`:""}`;\n};',
    '<button class="btn" onclick="openNotes(\'${last.c}\',${last.p})">Okumaya devam et</button></div>`:""}`;\n  kavisStart();\n};')
rep('<h2>${itTitle(it)}</h2>', '<h2 class="serif">${itTitle(it)}</h2>')
rep('${svg("pomo")} Pomodoro başlat</button>', 'Pomodoro başlat</button>')
rep("${TICK.replace('<svg','<svg style=\"width:16px;height:16px;stroke:#fff;stroke-width:2.6;fill:none\"')} Günü tamamla</button>", "Günü tamamla</button>")
rep('/* ASISTAN */', '/* ASISTAN */\n' + io.open(os.path.join(K, "kaynak", "panel_kavis.js"), encoding="utf8").read())
rep('family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&family=Onest:wght@400..700',
    'family=Archivo:wdth,wght@62..125,400..900&family=Instrument+Serif:ital@0;1&family=Geist:wght@400..700&family=Geist+Mono:wght@400..600')
# iç sayfa başlıkları: ana sayfa açılışının küçük kardeşi (koyu bant, noktalı kavis, ışık izi)
rep('const head = (title, sub, right="") => `<div class="page-head"><div><h1>${title}</h1>',
    'const head = (title, sub, right="") => `<div class="page-head"><i class="streak s1"></i><div class="ph-in"><div class="eyebrow">Sınava ${daysLeft()} gün</div><h1>${title}</h1>')
rep('${sub?`<p class="mut">${sub}</p>`:""}</div>${right}</div>`;', '${sub?`<p class="mut">${sub}</p>`:""}</div>${right?`<div class="ph-r">${right}</div>`:""}</div>`;')

# ---------- giriş ekranı ----------
AUTH_HTML = io.open(os.path.join(K, "kaynak", "panel_giris.html"), encoding="utf8").read()
rep('<!--AUTH-->', AUTH_HTML)
AI = io.open(os.path.join(K, "kaynak", "panel_asistan.js"), encoding="utf8").read()
rep('/* ASISTAN */', AI)
CSS = io.open(os.path.join(K, "kaynak", "panel_stil.css"), encoding="utf8").read()
rep('</style>', CSS + '\n</style>')

io.open(os.path.join(K, "DUS Paneli.html"), "w", encoding="utf8", newline="\n").write(s)
print("DUS Paneli.html yazıldı,", len(s), "karakter")
