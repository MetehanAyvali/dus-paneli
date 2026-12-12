"use strict";
// Sunucu güvenlik ve veri ayrımı denetimi: geçici bir veritabanıyla ayrı portta çalışır, gerçek kayıtlara dokunmaz.
//   node sunucu/test.js
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), {spawn} = require("node:child_process");
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "dus-test-")), PORT = 8799, B = `http://127.0.0.1:${PORT}`;
const srv = spawn(process.execPath, [path.join(__dirname, "sunucu.js"), "--port", String(PORT)], {env: {...process.env, DUS_KAYIT_DIZINI: DIR}, stdio: "pipe"});
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log("FAIL", m)); };
const jar = () => ({c: ""});
async function call(j, method, url, body, hdr = {}){
  const r = await fetch(B + url, {method, headers: {...(j && j.c ? {Cookie: j.c} : {}), ...(method !== "GET" ? {"Content-Type": "application/json", "X-DUS-Paneli": "1"} : {}), ...hdr},
    body: body === undefined ? undefined : JSON.stringify(body)});
  const sc = r.headers.get("set-cookie"); if (j && sc) j.c = sc.split(";")[0];
  let d = null; try { d = await r.json(); } catch (_) {} return {s: r.status, d, h: r.headers}; }
const prof = (name, u, p) => ({name, u, p, exam: "2027-10-24", start: "2026-12-07", goal: "Ortodonti", offw: [0]});
(async () => {
  for (let i = 0; i < 50; i++) { try { await fetch(B + "/api/oturum"); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
  const A = jar(), M = jar(), X = jar();
  let r = await call(X, "GET", "/api/oturum"); ok(r.s === 200 && r.d.ilk === true, "empty db says first");
  ok(/frame-ancestors 'none'/.test(r.h.get("content-security-policy") || ""), "CSP header");
  r = await call(A, "POST", "/api/kayit", prof("Ayşe", "ayse", "kisa")); ok(r.s === 400, "short password rejected");
  r = await call(A, "POST", "/api/kayit", prof("Ayşe", "ayse", "ayse-sifre-1")); ok(r.s === 200 && r.d.kullanici.admin === true, "first user admin");
  ok(/HttpOnly/.test(r.h.get("set-cookie")) && /SameSite=Strict/.test(r.h.get("set-cookie")), "cookie flags");
  ok(!JSON.stringify(r.d).includes("hash") && !JSON.stringify(r.d).includes("salt"), "no hash in response");
  r = await call(M, "POST", "/api/kayit", prof("Mehmet", "mehmet", "mehmet-sifre-1")); ok(r.s === 200 && r.d.kullanici.admin === false, "second user not admin");
  r = await call(jar(), "POST", "/api/kayit", prof("Kopya", "mehmet", "baska-sifre-1")); ok(r.s === 409, "duplicate username");
  // veri ayrımı
  r = await call(M, "PUT", "/api/veri", {done: {0: "2026-12-07"}, ans: {x: {ok: true}}}); ok(r.s === 200, "save own data");
  r = await call(A, "GET", "/api/oturum"); ok(Object.keys(r.d.veri).length === 0, "admin's own data separate");
  r = await call(M, "GET", "/api/oturum"); ok(r.d.veri.done[0] === "2026-12-07", "mehmet reads own data");
  // yetki
  r = await call(M, "GET", "/api/yonetim"); ok(r.s === 403, "non-admin blocked from admin list");
  r = await call(M, "POST", "/api/yonetim/sifre", {u: "ayse", nw: "ele-gecir-123"}); ok(r.s === 403, "non-admin cannot reset password");
  r = await call(M, "PUT", "/api/yonetim/duyuru", {t: "x"}); ok(r.s === 403, "non-admin cannot post notice");
  r = await call(X, "GET", "/api/yonetim"); ok(r.s === 401, "anonymous blocked");
  r = await call(X, "PUT", "/api/veri", {done: {}}); ok(r.s === 401, "anonymous cannot save");
  r = await call(A, "GET", "/api/yonetim"); ok(r.s === 200 && r.d.kullanicilar.length === 2 && !JSON.stringify(r.d).includes('"hash"'), "admin list, no hashes");
  // sitelerarası istek koruması: özel başlık yoksa reddedilir
  r = await call(M, "PUT", "/api/veri", {done: {}}, {"X-DUS-Paneli": ""}); ok(r.s === 403, "missing CSRF header rejected");
  // notlar yalnızca girişle
  r = await call(X, "GET", "/veri/icerik.js"); ok(r.s === 401, "notes need login");
  r = await call(M, "GET", "/veri/icerik.js"); ok(r.s === 200, "notes with login");
  r = await call(M, "GET", "/veri/..%2f..%2fsunucu%2fkayitlar%2fdus-paneli.db"); ok(r.s === 403 || r.s === 404, "path traversal blocked: " + r.s);
  r = await call(M, "GET", "/sunucu/kayitlar/dus-paneli.db"); ok(r.s === 404, "db not served");
  r = await call(X, "GET", "/"); ok(r.s === 200, "page served");
  // kaba kuvvet kilidi
  for (let i = 0; i < 8; i++) await call(jar(), "POST", "/api/giris", {u: "ayse", p: "yanlis-" + i});
  r = await call(jar(), "POST", "/api/giris", {u: "ayse", p: "ayse-sifre-1"}); ok(r.s === 429, "locked after 8 failures");
  // admin işlemleri ve oturum düşürme
  r = await call(A, "POST", "/api/yonetim/sifre", {u: "mehmet", nw: "yeni-sifre-99"}); ok(r.s === 200, "admin resets password");
  r = await call(M, "GET", "/api/yonetim"); r = await call(M, "PUT", "/api/veri", {done: {}}); ok(r.s === 401, "old session dropped after reset");
  const M2 = jar(); r = await call(M2, "POST", "/api/giris", {u: "mehmet", p: "yeni-sifre-99", keep: true}); ok(r.s === 200 && r.d.veri.done[0], "login with new password keeps data");
  r = await call(A, "POST", "/api/yonetim/rol", {u: "ayse", admin: false}); ok(r.s === 400, "last admin protected");
  r = await call(A, "POST", "/api/yonetim/sil", {u: "ayse"}); ok(r.s === 400, "cannot delete self");
  r = await call(A, "PUT", "/api/yonetim/ayar", {kayitAcik: false}); r = await call(jar(), "POST", "/api/kayit", prof("Yeni", "yeni", "yeni-sifre-1")); ok(r.s === 403, "registration closed");
  r = await call(A, "POST", "/api/yonetim/kullanici", {name: "Zeynep", u: "zeynep", p: "gecici-sifre"}); ok(r.s === 200, "admin creates user");
  r = await call(A, "PUT", "/api/yonetim/duyuru", {t: "Deneme cumartesi"}); r = await call(M2, "GET", "/api/oturum"); ok(r.d.duyuru && r.d.duyuru.t === "Deneme cumartesi", "notice reaches users");
  r = await call(A, "POST", "/api/yonetim/sil", {u: "mehmet"}); r = await call(M2, "GET", "/api/oturum"); ok(!r.d.kullanici, "deleted user's session gone");
  r = await call(A, "GET", "/api/yonetim"); ok(r.d.kayitlar.some(k => k.action === "hesabı sildi"), "audit log records actions");
  r = await call(A, "POST", "/api/cikis", {}); r = await call(A, "GET", "/api/oturum"); ok(!r.d.kullanici, "logout ends session");
  console.log(`pass ${pass} fail ${fail}`);
})().catch(e => { console.log("ERROR", e); fail++; }).finally(() => { srv.kill(); setTimeout(() => { try { fs.rmSync(DIR, {recursive: true, force: true}); } catch (_) {} process.exit(fail ? 1 : 0); }, 300); });
