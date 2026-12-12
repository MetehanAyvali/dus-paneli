"use strict";
/* DUS Paneli sunucusu
   Hesaplar, şifre özetleri, oturumlar ve herkesin ilerlemesi sunucu/kayitlar/dus-paneli.db dosyasında durur.
   Tarayıcı bu dosyayı hiçbir yoldan okuyamaz; her kullanıcı yalnızca kendi verisini alır, yönetim uçları yalnızca adminlere açıktır.
   Bağımlılık yok: Node 22.5+ (node:sqlite).  Çalıştırma: node sunucu/sunucu.js [--ag] [--port 8790]  */
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"), os = require("node:os");
const {DatabaseSync} = require("node:sqlite");

const ARG = process.argv.slice(2), AG = ARG.includes("--ag");
// --vekil: önünde HTTPS sağlayan Caddy var. Çerez yalnızca HTTPS ile gider, istemci IP'si Caddy'nin X-Forwarded-For başlığından okunur.
const VEKIL = ARG.includes("--vekil"), GUVENLI = VEKIL ? "; Secure" : "";
const istemciIP = req => VEKIL ? String(req.headers["x-forwarded-for"] || "").split(",").pop().trim() || req.socket.remoteAddress : req.socket.remoteAddress;
const PORT = +(ARG[ARG.indexOf("--port") + 1] || 0) || 8790;
const KOK = path.resolve(__dirname, ".."), VERI = path.join(KOK, "veri"), SAYFA = path.join(KOK, "DUS Paneli.html");
const KAYIT = process.env.DUS_KAYIT_DIZINI || path.join(__dirname, "kayitlar");
fs.mkdirSync(KAYIT, {recursive: true});

/* ---------- veritabanı ---------- */
const db = new DatabaseSync(path.join(KAYIT, "dus-paneli.db"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(u TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0,
  goal TEXT DEFAULT '', exam TEXT NOT NULL, start TEXT NOT NULL, offw TEXT NOT NULL DEFAULT '[0]', created INTEGER NOT NULL, last INTEGER);
CREATE TABLE IF NOT EXISTS data(u TEXT PRIMARY KEY REFERENCES users(u) ON DELETE CASCADE, json TEXT NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(tok TEXT PRIMARY KEY, u TEXT NOT NULL REFERENCES users(u) ON DELETE CASCADE, exp INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(at INTEGER NOT NULL, actor TEXT, action TEXT NOT NULL, target TEXT);`);
const q = sql => db.prepare(sql);
const ayar = (k, d) => { const r = q("SELECT v FROM settings WHERE k=?").get(k); return r ? JSON.parse(r.v) : d; };
const ayarYaz = (k, v) => v === null ? q("DELETE FROM settings WHERE k=?").run(k) : q("INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(k, JSON.stringify(v));
const iz = (actor, action, target = null) => q("INSERT INTO audit VALUES(?,?,?,?)").run(Date.now(), actor, action, target);

/* ---------- şifre ve oturum ---------- */
const SCRYPT = {N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024};
const ozet = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, Buffer.from(salt, "base64"), 32, SCRYPT, (e, k) => e ? no(e) : ok(k.toString("base64"))));
const esit = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const tokOzet = t => crypto.createHash("sha256").update(t).digest("base64url");
const GUN = 864e5, OTURUM_UZUN = 30 * GUN, OTURUM_KISA = 12 * 3600e3;
function oturumAc(res, u, uzun){
  const t = crypto.randomBytes(32).toString("base64url");
  q("INSERT INTO sessions VALUES(?,?,?)").run(tokOzet(t), u, Date.now() + (uzun ? OTURUM_UZUN : OTURUM_KISA));
  q("UPDATE users SET last=? WHERE u=?").run(Date.now(), u);
  res.setHeader("Set-Cookie", `dp_oturum=${t}; HttpOnly; SameSite=Strict; Path=/${GUVENLI}${uzun ? `; Max-Age=${OTURUM_UZUN / 1000}` : ""}`); }
function oturum(req){
  const m = /(?:^|;\s*)dp_oturum=([A-Za-z0-9_-]{20,})/.exec(req.headers.cookie || ""); if (!m) return null;
  const s = q("SELECT u, exp FROM sessions WHERE tok=?").get(tokOzet(m[1]));
  if (!s || s.exp < Date.now()) return null;
  return q("SELECT * FROM users WHERE u=?").get(s.u) || null; }
setInterval(() => q("DELETE FROM sessions WHERE exp<?").run(Date.now()), 3600e3).unref();

// kaba kuvvet koruması: kullanıcı adı + adres başına 15 dakikada 8 hatalı giriş
const DENEME = new Map();
const kilitli = k => { const d = DENEME.get(k); return d && d.n >= 8 && Date.now() - d.t < 15 * 60e3; };
const hatali = k => { const d = DENEME.get(k); DENEME.set(k, d && Date.now() - d.t < 15 * 60e3 ? {n: d.n + 1, t: d.t} : {n: 1, t: Date.now()}); };

/* ---------- doğrulama ---------- */
const TARIH = /^\d{4}-\d{2}-\d{2}$/, KADI = /^[a-z0-9._-]{3,24}$/;
function profilHatasi(b, yeni){
  if (typeof b.name !== "string" || !b.name.trim() || b.name.length > 40) return "Ad 1-40 karakter olmalı.";
  if (yeni && (typeof b.u !== "string" || !KADI.test(b.u))) return "Kullanıcı adı 3-24 karakter olmalı: küçük harf, rakam, nokta, tire.";
  if (b.goal !== undefined && (typeof b.goal !== "string" || b.goal.length > 60)) return "Hedef branş en fazla 60 karakter.";
  if (!TARIH.test(b.exam) || !TARIH.test(b.start) || b.start >= b.exam) return "Başlangıç tarihi sınav tarihinden önce olmalı.";
  if (!Array.isArray(b.offw) || b.offw.length > 6 || !b.offw.every(d => Number.isInteger(d) && d >= 0 && d <= 6)) return "Tatil günleri geçersiz.";
  return null; }
const sifreHatasi = p => typeof p !== "string" || p.length < 8 || p.length > 200 ? "Şifre en az 8 karakter olmalı." : null;
const disari = r => ({u: r.u, name: r.name, goal: r.goal || "", admin: !!r.admin, exam: r.exam, start: r.start, offw: JSON.parse(r.offw), created: r.created, last: r.last});
const veriOku = u => { const r = q("SELECT json FROM data WHERE u=?").get(u); return r ? JSON.parse(r.json) : {}; };
const ozetBilgi = u => ({kullanici: disari(q("SELECT * FROM users WHERE u=?").get(u)), veri: veriOku(u), duyuru: ayar("duyuru", null)});
async function hesapAc(b, admin){
  const salt = crypto.randomBytes(16).toString("base64"), hash = await ozet(b.p, salt);
  q("INSERT INTO users(u,name,salt,hash,admin,goal,exam,start,offw,created) VALUES(?,?,?,?,?,?,?,?,?,?)")
    .run(b.u, b.name.trim(), salt, hash, admin ? 1 : 0, (b.goal || "").trim(), b.exam, b.start, JSON.stringify(b.offw), Date.now()); }
const yarinPazartesi = () => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return d.toISOString().slice(0, 10); };

/* ---------- HTTP ---------- */
const GUVENLIK = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://esm.sh; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://api.anthropic.com https://esm.sh; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'",
  "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", "Cross-Origin-Opener-Policy": "same-origin"};
const TUR = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg"};
class Hata extends Error { constructor(kod, mesaj){ super(mesaj); this.kod = kod; } }
const json = (res, kod, o) => { res.writeHead(kod, {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store"}); res.end(JSON.stringify(o)); };
function govde(req, sinir = 4 * 1024 * 1024){
  return new Promise((ok, no) => { let n = 0; const p = [];
    req.on("data", c => { n += c.length; if (n > sinir) { no(new Hata(413, "İstek çok büyük.")); req.destroy(); } else p.push(c); });
    req.on("end", () => { if (!n) return ok({}); try { const v = JSON.parse(Buffer.concat(p).toString("utf8")); ok(v && typeof v === "object" ? v : {}); } catch (_) { no(new Hata(400, "Geçersiz istek.")); } });
    req.on("error", no); }); }

const API = {
  "GET /api/oturum": async (req, res, me) => me ? ozetBilgi(me.u) : {ilk: !q("SELECT 1 FROM users LIMIT 1").get(), kayitAcik: ayar("kayitAcik", true), varsayilan: {exam: "2027-10-24", start: yarinPazartesi()}},
  "POST /api/kayit": async (req, res, me, b) => {
    const ilk = !q("SELECT 1 FROM users LIMIT 1").get();
    if (!ilk && !ayar("kayitAcik", true)) throw new Hata(403, "Yeni hesap açmak kapalı. Hesabını admin açmalı.");
    const h = profilHatasi(b, true) || sifreHatasi(b.p); if (h) throw new Hata(400, h);
    if (q("SELECT 1 FROM users WHERE u=?").get(b.u)) throw new Hata(409, "Bu kullanıcı adı alınmış.");
    await hesapAc(b, ilk); iz(b.u, ilk ? "ilk hesap, admin" : "kayıt"); oturumAc(res, b.u, true); return ozetBilgi(b.u); },
  "POST /api/giris": async (req, res, me, b) => {
    const u = String(b.u || "").trim().toLowerCase(), k = u + "|" + istemciIP(req);
    if (kilitli(k)) throw new Hata(429, "Çok fazla hatalı deneme. 15 dakika sonra tekrar dene.");
    const r = KADI.test(u) && q("SELECT * FROM users WHERE u=?").get(u);
    const h = await ozet(String(b.p || ""), r ? r.salt : "AAAAAAAAAAAAAAAAAAAAAA=="); // kullanıcı yoksa da aynı süre harca
    if (!r || !esit(h, r.hash)) { hatali(k); throw new Hata(401, "Kullanıcı adı ya da şifre yanlış."); }
    DENEME.delete(k); oturumAc(res, u, !!b.keep); iz(u, "giriş"); return ozetBilgi(u); },
  "POST /api/cikis": async (req, res) => {
    const m = /(?:^|;\s*)dp_oturum=([A-Za-z0-9_-]+)/.exec(req.headers.cookie || ""); if (m) q("DELETE FROM sessions WHERE tok=?").run(tokOzet(m[1]));
    res.setHeader("Set-Cookie", "dp_oturum=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" + GUVENLI); return {tamam: true}; },
  "PUT /api/veri": async (req, res, me, b) => { girisli(me);
    if (typeof b.done !== "object" || !b.done) throw new Hata(400, "Geçersiz ilerleme verisi.");
    q("INSERT INTO data VALUES(?,?,?) ON CONFLICT(u) DO UPDATE SET json=excluded.json, updated=excluded.updated").run(me.u, JSON.stringify(b), Date.now()); return {tamam: true}; },
  "PUT /api/profil": async (req, res, me, b) => { girisli(me);
    const h = profilHatasi(b); if (h) throw new Hata(400, h);
    q("UPDATE users SET name=?, goal=?, exam=?, start=?, offw=? WHERE u=?").run(b.name.trim(), (b.goal || "").trim(), b.exam, b.start, JSON.stringify(b.offw), me.u); return {tamam: true}; },
  "POST /api/sifre": async (req, res, me, b) => { girisli(me);
    if (!esit(await ozet(String(b.old || ""), me.salt), me.hash)) throw new Hata(400, "Mevcut şifre yanlış.");
    const h = sifreHatasi(b.nw); if (h) throw new Hata(400, h);
    const salt = crypto.randomBytes(16).toString("base64"); q("UPDATE users SET salt=?, hash=? WHERE u=?").run(salt, await ozet(b.nw, salt), me.u);
    q("DELETE FROM sessions WHERE u=?").run(me.u); oturumAc(res, me.u, true); iz(me.u, "şifre değiştirdi"); return {tamam: true}; },

  // yönetim: her istekte adminlik veritabanından yeniden okunur
  "GET /api/yonetim": async (req, res, me) => { admin(me);
    return {kullanicilar: q("SELECT * FROM users ORDER BY created").all().map(r => ({...disari(r), veri: veriOku(r.u)})),
      kayitAcik: ayar("kayitAcik", true), duyuru: ayar("duyuru", null),
      kayitlar: q("SELECT * FROM audit ORDER BY at DESC LIMIT 60").all()}; },
  "POST /api/yonetim/kullanici": async (req, res, me, b) => { admin(me);
    const yeni = {...b, exam: b.exam || "2027-10-24", start: b.start || yarinPazartesi(), offw: b.offw || [0]};
    const h = profilHatasi(yeni, true) || sifreHatasi(b.p); if (h) throw new Hata(400, h);
    if (q("SELECT 1 FROM users WHERE u=?").get(b.u)) throw new Hata(409, "Bu kullanıcı adı alınmış.");
    await hesapAc(yeni, false); iz(me.u, "hesap açtı", b.u); return {tamam: true}; },
  "POST /api/yonetim/sifre": async (req, res, me, b) => { admin(me); hedef(b.u);
    const h = sifreHatasi(b.nw); if (h) throw new Hata(400, h);
    const salt = crypto.randomBytes(16).toString("base64"); q("UPDATE users SET salt=?, hash=? WHERE u=?").run(salt, await ozet(b.nw, salt), b.u);
    q("DELETE FROM sessions WHERE u=?").run(b.u); iz(me.u, "şifre verdi", b.u); return {tamam: true}; },
  "POST /api/yonetim/rol": async (req, res, me, b) => { admin(me); hedef(b.u);
    if (!b.admin && q("SELECT COUNT(*) n FROM users WHERE admin=1").get().n < 2 && q("SELECT admin FROM users WHERE u=?").get(b.u).admin) throw new Hata(400, "En az bir admin kalmalı.");
    q("UPDATE users SET admin=? WHERE u=?").run(b.admin ? 1 : 0, b.u); iz(me.u, b.admin ? "admin yaptı" : "adminliği aldı", b.u); return {tamam: true}; },
  "POST /api/yonetim/sifirla": async (req, res, me, b) => { admin(me); hedef(b.u);
    q("DELETE FROM data WHERE u=?").run(b.u); iz(me.u, "ilerlemeyi sıfırladı", b.u); return {tamam: true}; },
  "POST /api/yonetim/sil": async (req, res, me, b) => { admin(me); hedef(b.u);
    if (b.u === me.u) throw new Hata(400, "Kendi hesabını buradan silemezsin.");
    q("DELETE FROM users WHERE u=?").run(b.u); iz(me.u, "hesabı sildi", b.u); return {tamam: true}; },
  "PUT /api/yonetim/duyuru": async (req, res, me, b) => { admin(me);
    const t = String(b.t || "").trim().slice(0, 400);
    ayarYaz("duyuru", t ? {t, at: Date.now(), by: me.name} : null); iz(me.u, t ? "duyuru yayınladı" : "duyuruyu kaldırdı"); return {tamam: true}; },
  "PUT /api/yonetim/ayar": async (req, res, me, b) => { admin(me);
    ayarYaz("kayitAcik", !!b.kayitAcik); iz(me.u, b.kayitAcik ? "kaydı açtı" : "kaydı kapattı"); return {tamam: true}; },
  "GET /api/yonetim/yedek": async (req, res, me) => { admin(me); iz(me.u, "yedek indirdi"); // şifre özetleri yedeğe girmez
    return {tarih: new Date().toISOString(), hesaplar: q("SELECT * FROM users ORDER BY created").all().map(r => ({...disari(r), veri: veriOku(r.u)}))}; }};
function girisli(me){ if (!me) throw new Hata(401, "Oturum kapanmış. Yeniden giriş yap."); }
function admin(me){ girisli(me); if (!me.admin) throw new Hata(403, "Bu işlem için admin olmalısın."); }
function hedef(u){ if (typeof u !== "string" || !q("SELECT 1 FROM users WHERE u=?").get(u)) throw new Hata(404, "Kullanıcı bulunamadı."); }

function dosya(res, f, ek = {}){
  fs.stat(f, (e, st) => { if (e || !st.isFile()) { res.writeHead(404, {"Content-Type": "text/plain; charset=utf-8"}); return res.end("Bulunamadı"); }
    res.writeHead(200, {"Content-Type": TUR[path.extname(f).toLowerCase()] || "application/octet-stream", "Content-Length": st.size, ...ek});
    fs.createReadStream(f).pipe(res); }); }

const sunucu = http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(GUVENLIK)) res.setHeader(k, v);
  let yol; try { yol = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch (_) { res.writeHead(400); return res.end(); }
  try {
    if (yol.startsWith("/api/")) {
      const f = API[req.method + " " + yol]; if (!f) throw new Hata(404, "Böyle bir işlem yok.");
      // başka bir siteden gelen istekleri reddet: tarayıcılar bu başlığı sitelerarası istekte izinsiz koyamaz
      if (req.method !== "GET" && req.headers["x-dus-paneli"] !== "1") throw new Hata(403, "İstek reddedildi.");
      const b = req.method === "GET" ? {} : await govde(req);
      return json(res, 200, await f(req, res, oturum(req), b)); }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
    if (yol === "/" || yol === "/index.html") return dosya(res, SAYFA, {"Cache-Control": "no-cache"});
    if (yol.startsWith("/veri/")) {                       // ders notları ve soru verisi yalnızca giriş yapanlara
      if (!oturum(req)) { res.writeHead(401, {"Content-Type": "text/plain; charset=utf-8"}); return res.end("Giriş gerekli"); }
      const f = path.resolve(VERI, "." + yol.slice(5));
      if (!f.startsWith(VERI + path.sep)) { res.writeHead(403); return res.end(); }
      return dosya(res, f, {"Cache-Control": "private, max-age=3600"}); }
    res.writeHead(404, {"Content-Type": "text/plain; charset=utf-8"}); res.end("Bulunamadı");
  } catch (e) {
    if (e instanceof Hata) return json(res, e.kod, {hata: e.message});
    console.error(e); json(res, 500, {hata: "Sunucuda bir hata oldu."}); }
});
sunucu.listen(PORT, AG ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`DUS Paneli çalışıyor:  http://localhost:${PORT}`);
  if (AG) for (const l of Object.values(os.networkInterfaces()).flat()) if (l && l.family === "IPv4" && !l.internal) console.log(`Aynı ağdaki cihazlardan: http://${l.address}:${PORT}  (bağlantı şifrelenmez; yalnızca güvendiğin ev ağında kullan)`);
  console.log(`Kayıtlar: ${path.join(KAYIT, "dus-paneli.db")}   Durdurmak için bu pencereyi kapat.`);
});
module.exports = sunucu;
