
/* ================= asistan ================= */
// Tarayıcıdan doğrudan Claude API: anahtar kullanıcının kendisinin, yalnızca bu tarayıcıda ve yalnızca Anthropic'e gider.
const AI = {open:false, busy:false, msgs:[], log:[], speak:false, setup:false};
const AIK = "dus-panel-ai:" + PF.user;
const aiKey = () => localStorage.getItem(AIK) || "";
const AI_SYS = `Sen "DUS Paneli" adlı diş hekimliğinde uzmanlık sınavı (DUS) çalışma uygulamasının asistanısın. Bir çağrı merkezi temsilcisi gibi kısa, sıcak ve net konuşursun; her zaman Türkçe yanıt verirsin. Bir yapay zekâ asistanı olduğunu gizlemezsin.

Görevlerin:
- Kullanıcının programını, ilerlemesini ve bugünkü görevini araçlarla okuyup anlatmak.
- Kullanıcı isterse bir günü izin günü yapmak ya da izni kaldırmak (izin_gunu aracı). Yalnızca kullanıcı açıkça isterse değişiklik yap; yaptıktan sonra hangi günün izin olduğunu ve sıradaki görevin yeni tarihini söyle.
- Uygulamada ilgili ekranı açmak (ekran_ac).
- Ders sorularını ders notlarına dayanarak yanıtlamak: önce notlarda_ara ile ara, yanıtta kaynağı "(Fizyoloji, s. 34)" biçiminde belirt. Notlarda bulamazsan bunu açıkça söyle, genel bilgi olarak kısa yanıt ver ve notlardan kontrol etmesini öner.
- İstenirse soru_sor ile ÖSYM tarzı bir soru getirip kullanıcıya sor. Doğru cevabı kullanıcı yanıtlamadan söyleme; yanıtladıktan sonra doğru şıkkı ve kısa açıklamayı ver.

Kurallar: Yanıtların kısa olsun (genellikle 2-5 cümle). Tarihleri "12 Ocak Salı" gibi yaz. Uydurma sayfa numarası verme. Tıbbi tedavi tavsiyesi verme; bu bir sınav çalışma aracıdır.`;
const AI_TOOLS = [
  {name:"bugunun_gorevi", description:"Kullanıcının bugünkü (ya da sıradaki) program görevini, adımlarını ve programın kaç gün kaydığını döndürür.", input_schema:{type:"object", properties:{}}},
  {name:"program", description:"Önümüzdeki iş günlerinin görev listesini döndürür (tarih, ders, gün türü). İzin ve tatil günlerini de gösterir.", input_schema:{type:"object", properties:{gun_sayisi:{type:"integer", minimum:1, maximum:21, description:"Kaç günlük liste (varsayılan 7)"}}}},
  {name:"ilerleme", description:"Ders bazında ilk tur ilerlemesi, soru başarısı, yanlış defteri, tekrarı gelen kartlar, zayıf bölümler ve deneme netleri.", input_schema:{type:"object", properties:{}}},
  {name:"izin_gunu", description:"Bir günü izin günü yapar ya da izni kaldırır. İzin gününe görev verilmez, sonraki görevler bir iş günü ileri kayar. Yalnızca kullanıcı isterse çağır.", input_schema:{type:"object", properties:{tarih:{type:"string", description:"YYYY-AA-GG biçiminde tarih"}, kaldir:{type:"boolean", description:"true ise izni kaldırır"}}, required:["tarih"]}},
  {name:"ekran_ac", description:"Uygulamada bir ekranı açar.", input_schema:{type:"object", properties:{
    sayfa:{type:"string", enum:["home","plan","notes","cards","quiz","wrong","exam","osym","prog","about","account"], description:"home: ana sayfa, plan: takvim, notes: ders notu, cards: kartlar, quiz: sorular, wrong: yanlış defteri, exam: deneme, osym: çıkmış sorular, prog: ilerleme, about: plan, account: hesap"},
    ders:{type:"string", enum:ORDER, description:"notes, cards ve quiz için ders kimliği"}, not_sayfasi:{type:"integer", minimum:1}}, required:["sayfa"]}},
  {name:"notlarda_ara", description:"Kullanıcının ders notlarında metin araması yapar; ders, sayfa ve kısa alıntı döndürür.", input_schema:{type:"object", properties:{sorgu:{type:"string", description:"Aranacak kelime ya da kısa ifade"}, ders:{type:"string", enum:ORDER}}, required:["sorgu"]}},
  {name:"soru_sor", description:"Soru bankasından ÖSYM tarzı bir soru getirir (cevap ve açıklama dahil; cevabı kullanıcı yanıtlamadan söyleme).", input_schema:{type:"object", properties:{ders:{type:"string", enum:ORDER}}}}];
const aiDate = k => fmtW(parse(k));
const AI_RUN = {
  bugunun_gorevi(){ const sch = schedule(), i = firstOpen(); if (i < 0) return {durum:"İlk tur tamamlandı."};
    const it = PLAN[i], sd = S.steps[i]||[];
    return {tarih:aiDate(sch[i]), bugun_mu:sch[i]===ymd(today0()), gorev:itTitle(it), tur:kindName(it), gun:`${i+1}/${PLAN.length}`,
      adimlar:stepsFor(it).map((s,k)=>({baslik:s.t, aciklama:s.d, yapildi:!!sd[k]})),
      kayma_gun:Math.round((parse(sch[i]) - parse(it.planned))/864e5), sinava_kalan_gun:daysLeft()}; },
  program({gun_sayisi=7}){ const sch = schedule(), by = {}; sch.forEach((d,j)=>{ if (!S.done[j]) (by[d]=by[d]||[]).push(j); });
    const out = []; let d = today0();
    for (let k=0; out.length < Math.min(21, gun_sayisi) && k < 60; k++, d = addDays(d,1)) { const key = ymd(d);
      out.push({tarih:aiDate(key), gorev: by[key] ? by[key].map(j=>`${itTitle(PLAN[j])} (${kindName(PLAN[j])})`).join(", ") : isOff(d) ? (S.off[key]?"İzin":"Tatil") : "Görev yok"}); }
    return out; },
  ilerleme(){ const tk = Object.values(S.ans), ok = tk.filter(a=>a.ok).length;
    return {tamamlanan_gun:`${doneCount()}/${PLAN.length}`, sinava_kalan_gun:daysLeft(),
      dersler:ORDER.map(id=>({ders:C[id][0], ilk_tur:`%${Math.round(courseProgress(id)*100)}`})),
      cozulen_soru:tk.length, dogru_orani:tk.length?`%${Math.round(ok/tk.length*100)}`:"-", yanlis_defteri:S.wrong.length, tekrari_gelen_kart:dueCards("all").length,
      zayif_bolumler:weakChapters("all",5).map(w=>`${C[w.c][0]}: ${w.t}`),
      son_denemeler:S.exams.slice(-3).map(e=>({tarih:aiDate(e.t), net:f2(netOf(totOf(e)))}))}; },
  izin_gunu({tarih, kaldir}){
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih) || isNaN(parse(tarih))) return {hata:"Tarih YYYY-AA-GG biçiminde olmalı."};
    if (tarih < ymd(today0())) return {hata:"Geçmiş bir gün izin yapılamaz."};
    if (tarih >= ymd(EXAM)) return {hata:"Sınav günü ve sonrası seçilemez."};
    if (isOff(parse(tarih), 1)) return {hata:`${aiDate(tarih)} zaten haftalık tatil günü.`};
    if (kaldir) delete S.off[tarih]; else S.off[tarih] = 1; save(); render();
    const sch = schedule(), i = firstOpen();
    return {tamam:true, izin_gunu:aiDate(tarih), durum:kaldir?"izin kaldırıldı":"izin yapıldı", siradaki_gorev: i>=0 ? `${itTitle(PLAN[i])}, ${aiDate(sch[i])}` : "yok"}; },
  ekran_ac({sayfa, ders, not_sayfasi}){
    if (ders && !C[ders]) return {hata:"Bilinmeyen ders."};
    if (sayfa==="notes") openNotes(ders || ORDER[0], not_sayfasi); else if (sayfa==="quiz") startQuiz(ders); else if (sayfa==="cards") openCards("soru", ders); else go(sayfa);
    return {tamam:true, acilan:sayfa}; },
  notlarda_ara({sorgu, ders}){ return new Promise(res => ensureText(() => { const q = lower(String(sorgu).trim()), hits = [];
    if (q.length < 2) return res({hata:"Sorgu çok kısa."});
    for (const id of ORDER) { if (ders && id !== ders) continue;
      (TEXT[id]||[]).forEach((t,j) => { if (hits.length >= 8) return; const at = lower(t).indexOf(q);
        if (at >= 0) hits.push({ders:C[id][0], ders_id:id, sayfa:j+1, alinti:t.slice(Math.max(0,at-160), at+240).replace(/\s+/g," ")}); }); }
    res(hits.length ? hits : {sonuc:"Notlarda bulunamadı."}); })); },
  soru_sor({ders}){ const pool = QS.filter(q => !ders || q.c===ders), q = pool[Math.floor(Math.random()*pool.length)], L = "ABCDE";
    return {ders:C[q.c][0], soru:q.q, siklar:q.o.map((o,j)=>`${L[j]}) ${o}`), dogru:L[q.a], aciklama:q.e, ipucu:q.i}; }};
function aiValid(name, input){ // akışsız istek; yine de araç girdisini şemaya göre kabaca denetle
  const t = AI_TOOLS.find(x => x.name === name); if (!t) return "Bilinmeyen araç";
  if (typeof input !== "object" || !input) return "Girdi nesne değil";
  for (const r of t.input_schema.required||[]) if (input[r] === undefined) return `${r} eksik`;
  for (const [k,v] of Object.entries(input)) { const sc = t.input_schema.properties[k]; if (!sc) return `${k} tanımsız`;
    if (sc.enum && !sc.enum.includes(v)) return `${k} geçersiz`;
    if (sc.type==="integer" && !Number.isInteger(v)) return `${k} tam sayı olmalı`;
    if (sc.type==="string" && typeof v!=="string") return `${k} metin olmalı`;
    if (sc.type==="boolean" && typeof v!=="boolean") return `${k} doğru/yanlış olmalı`; }
  return null; }
/* ---------- ücretsiz mod: anahtarsız, internetsiz; Türkçe istekleri aynı araçlara eşler ---------- */
const AL = {q:null};                                                    // cevap bekleyen soru
const aiHas = (t, ...w) => w.some(x => t.includes(x));
function aiCourse(t){ for (const id of ORDER) { const [ad, kisa] = C[id]; if (t.includes(lower(ad)) || (kisa && lower(kisa).length > 3 && t.includes(lower(kisa)))) return id; } return null; }
function aiWhen(t){                                                     // "bugün", "yarın", "cuma", "12 ocak", "2027-01-12"
  const d0 = today0(), iso = t.match(/(\d{4})-(\d{2})-(\d{2})/); if (iso) return iso[0];
  if (aiHas(t, "öbür gün", "ertesi gün")) return ymd(addDays(d0, 2));
  if (t.includes("yarın")) return ymd(addDays(d0, 1));
  if (t.includes("bugün")) return ymd(d0);
  const AY = ["ocak","şubat","mart","nisan","mayıs","haziran","temmuz","ağustos","eylül","ekim","kasım","aralık"];
  const m = t.match(new RegExp(`(\\d{1,2})\\s*(${AY.join("|")})`)); if (m) { const mo = AY.indexOf(m[2]); let d = new Date(d0.getFullYear(), mo, +m[1]); if (d < d0) d = new Date(d0.getFullYear()+1, mo, +m[1]); return ymd(d); }
  const GN = ["pazar","pazartesi","salı","çarşamba","perşembe","cuma","cumartesi"];
  for (let k = GN.length - 1; k >= 0; k--) if (new RegExp(`(^|\\s)${GN[k]}`).test(t) && !(k === 0 && t.includes("pazartesi"))) { let d = d0; while (d.getDay() !== k) d = addDays(d, 1); return ymd(d); }
  return null; }
const aiBtn = (label, js) => `<button class="chip" onclick="${js}">${esc(label)}</button>`;
async function aiLocal(raw){
  const t = lower(raw.trim()).replace(/[?!.,]/g, " ").replace(/\s+/g, " ");
  // bekleyen soruya cevap: "c", "c şıkkı", "cevap b"
  const sk = t.match(/^(?:cevap\s*|cevabım\s*)?([a-e])(?:\s*şıkkı)?(?:\s|$)/);
  if (AL.q && sk) { const q = AL.q, L = "ABCDE", my = L.indexOf(sk[1].toUpperCase()); AL.q = null;
    return {t: (my === q.a ? "**Doğru!** " : `**Yanlış.** Doğru cevap **${L[q.a]}) ${q.o[q.a]}**. `) + q.e + (q.i ? `\n\nAkılda kalsın: ${q.i}` : "")}; }
  const id = aiCourse(t);
  if (/soru(su|lar[ıi])?\s*(sor|getir|ver|iste)|bir soru|test et/.test(t)) {
    const pool = QS.filter(q => !id || q.c === id), q = pool[Math.floor(Math.random() * pool.length)]; AL.q = q;
    return {t: `**${C[q.c][0]}**\n${q.q}\n\n${q.o.map((o, j) => "ABCDE"[j] + ") " + o).join("\n")}\n\nCevabını harf olarak yaz (örneğin "c").`}; }
  if (aiHas(t, "izin", "izn", "ertele")) {
    const tarih = aiWhen(t) || (t.includes("ertele") ? ymd(today0()) : null);
    if (!tarih) return {t:"Hangi gün? Örneğin \"yarını izin yap\", \"cuma izin\" ya da \"12 ocak izni kaldır\" yazabilirsin."};
    const r = AI_RUN.izin_gunu({tarih, kaldir: aiHas(t, "kaldır", "iptal", "geri al", "sil")});
    return {t: r.hata || `${r.izin_gunu}: ${r.durum}. Sıradaki görev: ${r.siradaki_gorev}.`, n: r.tamam ? `Takvim güncellendi: ${r.izin_gunu}, ${r.durum}.` : null}; }
  const SC = [["takvim","plan"],["program","plan"],["not","notes"],["kart","cards"],["soru","quiz"],["yanlış","wrong"],["deneme","exam"],["çıkmış","osym"],["ilerleme","prog"],["planım","about"],["hesab","account"],["ana sayfa","home"]];
  if (aiHas(t, " aç", "açar mısın", "götür", " git") || /^aç/.test(t)) { const sc = SC.find(([w]) => t.includes(w));
    if (sc) { AI_RUN.ekran_ac({sayfa: sc[1], ...(id ? {ders: id} : {})}); return {t: "Açtım.", n: "Ekran açıldı."}; } }
  if (aiHas(t, "bugün", "ne çalış", "görev", "ne yapacağım", "ne yapmalıyım")) { const r = AI_RUN.bugunun_gorevi(); if (r.durum) return {t: r.durum};
    return {t: `${r.bugun_mu ? "Bugün" : r.tarih + " günü"} **${r.gorev}** (${r.tur}), ${r.gun}. gün.\n${r.adimlar.map((a, k) => `${a.yapildi ? "✓" : "○"} ${k + 1}. ${a.baslik}`).join("\n")}${r.kayma_gun > 0 ? `\nProgram ${r.kayma_gun} gün kaymış.` : ""}\nSınava ${r.sinava_kalan_gun} gün var.`}; }
  if (aiHas(t, "program", "hafta", "yarın", "önümüzdeki")) { const n = +(t.match(/(\d+)\s*gün/) || [])[1] || (t.includes("yarın") && !t.includes("hafta") ? 2 : 7);
    return {t: AI_RUN.program({gun_sayisi: Math.min(21, n)}).map(g => `**${g.tarih}**: ${g.gorev}`).join("\n")}; }
  if (aiHas(t, "ilerleme", "zayıf", "durum", "net", "başarı", "nasıl gidiyor", "istatistik")) { const r = AI_RUN.ilerleme();
    return {t: `İlk tur: ${r.tamamlanan_gun} gün. Çözülen soru: ${r.cozulen_soru}, doğru oranı ${r.dogru_orani}. Yanlış defteri: ${r.yanlis_defteri}. Tekrarı gelen kart: ${r.tekrari_gelen_kart}.`
      + (r.zayif_bolumler.length ? `\n**Zayıf bölümler:**\n${r.zayif_bolumler.join("\n")}` : "\nHenüz zayıf bölüm çıkaracak kadar soru çözmedin.")
      + (r.son_denemeler.length ? `\nSon denemeler: ${r.son_denemeler.map(e => `${e.tarih} ${e.net} net`).join(", ")}` : "")}; }
  if (aiHas(t, "merhaba", "selam", "naber", "teşekkür", "sağol", "sağ ol")) return {t: `${aiHas(t, "teşekkür", "sağol", "sağ ol") ? "Rica ederim" : "Merhaba"} ${NAME}. Programını sorabilir, izin günü isteyebilir, bir konu aratabilir ya da "farmakoloji sorusu sor" diyebilirsin.`};
  // kalan her şey konu sorusu: bilgi kartlarında ve notlarda ara
  const STOP = new Set("nedir ne nelerdir neler nasıl hangi hangisi hakkında anlat açıkla bana bir mi mı mu mü ve ile için da de ki bu şu o olan olur özellikleri nedenleri tanımı kısaca biraz".split(" "));
  const words = t.split(" ").filter(w => w.length > 2 && !STOP.has(w)); if (!words.length) return {t: "Biraz daha açar mısın? Örneğin \"lidokain nedir\" ya da \"bu hafta programım\"."};
  const score = s => { s = lower(s); return words.reduce((n, w) => n + (s.includes(w) ? (w.length > 4 ? 2 : 1) : 0), 0); };
  const fact = FACTS.filter(f => !id || f.c === id).map(f => ({f, s: score(f.t) * 3 + score(f.b)})).sort((a, b) => b.s - a.s)[0];
  const hits = await new Promise(res => ensureText(() => { const out = [];
    for (const c of ORDER) { if (id && c !== id) continue; (TEXT[c] || []).forEach((p, j) => { const s = score(p); if (s) out.push({c, j, s, p}); }); }
    res(out.sort((a, b) => b.s - a.s).slice(0, 3)); }));
  if (!(fact && fact.s >= 3) && !hits.length) return {t: "Bunu notlarda bulamadım. Farklı bir kelimeyle dene (örneğin konunun tam adı)."};
  let h = "";
  if (fact && fact.s >= 3) h += `<b>${esc(fact.f.t)}</b> <span class="mut sm">(${esc(C[fact.f.c][0])})</span><br>${esc(fact.f.b)}${fact.f.i ? `<br><i>Akılda kalsın: ${esc(fact.f.i)}</i>` : ""}`;
  if (hits.length) { const w0 = words.sort((a, b) => b.length - a.length)[0];
    h += `${h ? "<br><br>" : ""}Notlarda geçtiği yerler:<div class="ai-hits">${hits.map(x => { const p = x.p.replace(/\s+/g, " "), at = Math.max(0, lower(p).indexOf(w0));
      return `<div>${aiBtn(`${C[x.c][0]}, s. ${x.j + 1}`, `openNotes('${x.c}',${x.j + 1})`)}<span class="sm mut">…${esc(p.slice(Math.max(0, at - 60), at + 140))}…</span></div>`; }).join("")}</div>`; }
  return {h}; }
let aiClient = null;
async function aiGetClient(){
  if (aiClient) return aiClient;
  const {default: Anthropic} = await import("https://esm.sh/@anthropic-ai/sdk");
  return aiClient = new Anthropic({apiKey: aiKey(), dangerouslyAllowBrowser: true}); }
async function aiSend(text){
  text = text.trim(); if (!text || AI.busy) return;
  if (!aiKey()) {                                                        // ücretsiz mod
    AI.busy = true; AI.log.push({r:"u", t:text}); aiPaint();
    try { const r = await aiLocal(text); AI.log.push({r:"a", t:r.t, h:r.h}); if (r.n) AI.log.push({r:"n", t:r.n}); if (r.t) aiTalk(r.t); }
    catch (e) { AI.log.push({r:"n", t:`Bir hata oldu: ${e && e.message || e}`}); }
    AI.busy = false; aiPaint(); return; }
  AI.busy = true; AI.log.push({r:"u", t:text}); AI.msgs.push({role:"user", content:text}); aiPaint();
  try {
    const client = await aiGetClient();
    for (let turn = 0; turn < 8; turn++) {
      const ctx = `Bugün ${fmtW(today0())} ${today0().getFullYear()}. Kullanıcı: ${NAME}${GOAL?`, hedef: ${GOAL}`:""}. Sınav: ${fmt(EXAM)} ${EXAM.getFullYear()}.`;
      const res = await client.messages.create({model:"claude-opus-5-5", max_tokens:4000, thinking:{type:"adaptive"},
        system:[{type:"text", text:AI_SYS}, {type:"text", text:ctx}], tools:AI_TOOLS, messages:AI.msgs});
      AI.msgs.push({role:"assistant", content:res.content});
      const say = res.content.filter(b => b.type==="text").map(b => b.text).join("\n").trim();
      if (say) { AI.log.push({r:"a", t:say}); aiTalk(say); }
      if (res.stop_reason === "refusal") { AI.log.push({r:"n", t:"Asistan bu isteği yanıtlamadı."}); break; }
      if (res.stop_reason === "max_tokens") { AI.log.push({r:"n", t:"Yanıt yarıda kesildi; soruyu daha kısa sor."}); break; }
      if (res.stop_reason !== "tool_use") break;
      const results = [];
      for (const b of res.content.filter(x => x.type==="tool_use")) {
        const bad = aiValid(b.name, b.input);
        let out; try { out = bad ? {hata:bad} : await AI_RUN[b.name](b.input); } catch (e) { out = {hata:String(e.message||e)}; }
        if (b.name==="izin_gunu" && out.tamam) AI.log.push({r:"n", t:`Takvim güncellendi: ${out.izin_gunu}, ${out.durum}.`});
        if (b.name==="ekran_ac" && out.tamam) AI.log.push({r:"n", t:"Ekran açıldı."});
        results.push({type:"tool_result", tool_use_id:b.id, content:JSON.stringify(out), ...(out && out.hata ? {is_error:true} : {})}); }
      AI.msgs.push({role:"user", content:results}); aiPaint();
    }
  } catch (e) {
    AI.msgs.pop(); // yanıtsız kalan kullanıcı mesajını geçmişten çıkar
    const st = e && e.status;
    AI.log.push({r:"n", t: st===401 ? "API anahtarı geçersiz. Aşağıdan yeniden gir." : st===429 ? "Çok sık istek gönderildi; biraz bekleyip tekrar dene." : st===529||st===500 ? "Yapay zeka servisi şu an yoğun; birazdan tekrar dene." : !navigator.onLine ? "İnternet bağlantısı yok." : `Bağlantı hatası: ${e && e.message || e}`});
    if (st===401) { localStorage.removeItem(AIK); aiClient = null; }
  }
  AI.busy = false; aiPaint(); }
const aiMd = t => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
function aiPaint(){
  const p = $("#aiPanel"); if (!p) return; p.classList.toggle("on", AI.open); $("#aiFab").setAttribute("aria-expanded", AI.open);
  if (!AI.open) return;
  const free = !aiKey(); $("#aiMode").textContent = free ? "Ücretsiz mod" : "Yapay zeka ile çalışır";
  if (AI.setup) { p.querySelector(".ai-body").innerHTML = `<div class="ai-key"><h3>Yapay zeka asistanını bağla (isteğe bağlı)</h3>
      <p class="mut sm">Asistan anahtarsız da ücretsiz çalışır: programını, izinlerini, ilerlemeni yönetir, notlarda konu arar ve soru sorar. Serbest sohbet ve notlara dayalı açıklama istersen kendi Anthropic API anahtarını ekleyebilirsin; kullanımı o hesaba faturalanır.</p>
      <p class="mut sm">Anahtar yalnızca bu tarayıcıda, ${esc(NAME)} hesabına bağlı saklanır ve yalnızca Anthropic'e gönderilir. Ortak kullanılan bir bilgisayarda kaydetme.</p>
      <form onsubmit="event.preventDefault();localStorage.setItem(AIK,this.k.value.trim());aiClient=null;AI.setup=false;aiPaint()"><label class="fld">API anahtarı<input name="k" type="password" required autocomplete="off" placeholder="sk-ant-..."></label>
      <div class="row" style="margin-top:10px"><button class="btn">Kaydet</button><button type="button" class="btn ghost" onclick="AI.setup=false;aiPaint()">Vazgeç</button></div></form></div>`; return; }
  const chips = ["Bugün ne çalışacağım?","Yarını izin yap","Bu hafta programım","Bana bir farmakoloji sorusu sor","Zayıf olduğum bölümler neler?"];
  p.querySelector(".ai-body").innerHTML = `<div class="ai-log" id="aiLog">${AI.log.length ? AI.log.map(m=>`<div class="m ${m.r}">${m.h || aiMd(m.t)}</div>`).join("") : `<div class="m a">Merhaba ${esc(NAME)}, ben DUS Paneli asistanı. Programını, izin günlerini ve ilerlemeni sorabilir, notlarda bir konu aratabilir ya da soru isteyebilirsin.${free ? ` Ücretsiz moddayım; kısa ve net istekleri en iyi anlarım.` : ""}</div>`}
    ${AI.busy?'<div class="m a typing"><i></i><i></i><i></i></div>':""}</div>
    ${AI.log.length ? "" : `<div class="ai-chips">${chips.map(c=>`<button class="chip" onclick="aiSend(this.textContent)">${c}</button>`).join("")}</div>`}
    <form class="ai-in" onsubmit="event.preventDefault();const t=this.t.value;this.t.value='';aiSend(t)">
      ${window.webkitSpeechRecognition||window.SpeechRecognition ? `<button type="button" class="ai-mic" id="aiMic" onclick="aiListen()" aria-label="Sesle sor">${svg("mic")}</button>` : ""}
      <input name="t" placeholder="Bir şey sor…" autocomplete="off" ${AI.busy?"disabled":""} aria-label="Mesaj">
      <button class="btn" ${AI.busy?"disabled":""}>Gönder</button></form>
    <div class="ai-foot">${free ? `<button type="button" onclick="AI.setup=true;aiPaint()">Yapay zeka asistanını bağla (isteğe bağlı)</button>` : `<button type="button" onclick="localStorage.removeItem(AIK);aiClient=null;AI.msgs=[];aiPaint()">Ücretsiz moda dön</button>`}</div>`;
  const lg = $("#aiLog"); lg.scrollTop = lg.scrollHeight; if (!AI.busy) p.querySelector(".ai-in input").focus(); }
function aiToggle(){ AI.open = !AI.open; aiPaint(); }
function aiListen(){ const R = window.SpeechRecognition || window.webkitSpeechRecognition, r = new R(); r.lang = "tr-TR"; r.interimResults = false;
  const m = $("#aiMic"); m.classList.add("rec"); r.onresult = e => aiSend(e.results[0][0].transcript); r.onend = () => m && m.classList.remove("rec"); r.start(); }
function aiTalk(t){ if (!AI.speak || !window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(t.replace(/\*\*/g,"")); u.lang = "tr-TR"; speechSynthesis.cancel(); speechSynthesis.speak(u); }
ICON.mic = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
ICON.chat = '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>';
document.body.insertAdjacentHTML("beforeend", `<button id="aiFab" class="ai-fab" onclick="aiToggle()" aria-expanded="false" aria-controls="aiPanel">${svg("chat")}<span>Asistan</span></button>
  <aside id="aiPanel" class="ai-panel" aria-label="Asistan"><header><div><b>Asistan</b><span class="sm" id="aiMode">Ücretsiz mod</span></div>
    <label class="chk sm" title="Yanıtları sesli oku"><input type="checkbox" onchange="AI.speak=this.checked;if(!this.checked&&window.speechSynthesis)speechSynthesis.cancel()"> Sesli</label>
    <button class="x" onclick="aiToggle()" aria-label="Kapat">×</button></header><div class="ai-body"></div></aside>`);
document.addEventListener("keydown", e => { if (e.key === "Escape" && AI.open) aiToggle(); });
