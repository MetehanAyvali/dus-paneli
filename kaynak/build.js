// Uygulama verisini üretir:  node kaynak/build.js
//   veri/icerik.js : DECK (kartlar, sorular) + META (ders bölümleri) + QP (soru → not sayfaları) + OSYM (kitapçık listesi)
//   veri/metin.js  : TEXT (sayfa metinleri, yalnızca arama için; gerektiğinde yüklenir)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), V = p => path.join(ROOT, "veri", p);
const notes = JSON.parse(fs.readFileSync(path.join(ROOT, "notes.json"), "utf8"));
const low = s => s.toLocaleLowerCase("tr");

const dir = path.join(__dirname, "icerik");
const deckSrc = "var DECK={};\n" + fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort().map(f => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
const DECK = new Function(deckSrc + "\nreturn DECK;")();

const meta = notes.map(c => {
  const n = fs.readdirSync(V("sayfalar/" + c.id)).filter(f => f.endsWith(".webp")).length;
  if (n !== c.pages.length) throw new Error(`${c.id}: ${n} görsel, ${c.pages.length} metin sayfası`);
  return {id: c.id, name: c.name, pdf: c.pdf, pages: c.pages.length, chapters: c.chapters};
});

// her sorunun anahtar kelimesinin geçtiği not sayfaları
const QP = {}; let miss = 0;
for (const c of notes) {
  const pages = c.pages.map(low), d = DECK[c.id]; if (!d) continue;
  d.soru.forEach((q, i) => { const k = low(q.k), hit = [];
    pages.forEach((t, j) => { if (t.includes(k) && hit.length < 40) hit.push(j + 1); });
    if (!hit.length) { miss++; console.warn("notta yok:", c.id, q.k); }
    QP[`${c.id}#q${i}`] = hit; });
}

// ÖSYM kitapçıkları: veri/osym/<klasör>/NNN.webp (kaynak/osym_render.py üretir)
const OSYM = fs.existsSync(V("osym")) ? fs.readdirSync(V("osym")).filter(d => fs.statSync(V("osym/" + d)).isDirectory()).sort().map(d => {
  const pages = fs.readdirSync(V("osym/" + d)).filter(f => f.endsWith(".webp")).length;
  const title = (fs.existsSync(V(`osym/${d}/baslik.txt`)) ? fs.readFileSync(V(`osym/${d}/baslik.txt`), "utf8") : d).trim();
  return {id: d, title, pages};
}).filter(b => b.pages) : [];

const J = o => JSON.stringify(o);
fs.writeFileSync(V("icerik.js"), `${deckSrc}\nvar META=${J(meta)};\nvar QP=${J(QP)};\nvar OSYM=${J(OSYM)};\n`);
fs.writeFileSync(V("metin.js"), `var TEXT=${J(Object.fromEntries(notes.map(c => [c.id, c.pages])))};\n`);
const nq = Object.values(DECK).reduce((a, d) => a + d.soru.length, 0);
console.log(`ok: ${meta.reduce((a, m) => a + m.pages, 0)} not sayfası, ${nq} soru (${miss} anahtarı notta yok), ${OSYM.length} ÖSYM kitapçığı`);
