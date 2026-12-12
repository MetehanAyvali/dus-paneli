
/* ================= ana sayfa açılışı: noktalardan dönen 3B diş kavsi ================= */
function xhero(){
  const dn = doneCount();
  return `<section class="xhero">
    <canvas id="kavis" role="img" aria-label="14 dersi gösteren dönen diş kavsi. Bir dişe tıklayınca o dersin notu açılır."></canvas>
    <i class="streak s1"></i><i class="streak s2"></i><i class="streak s3"></i>
    <div class="kv-tip" aria-hidden="true"></div>
    <div class="xh-in">
      <div class="eyebrow">DUS ${EXAM.getFullYear()}${GOAL ? ` / ${esc(GOAL)}` : ""}</div>
      <h1 class="xh-title">Sınava<br><span id="xhDays" data-n="${daysLeft()}">${daysLeft()}</span> gün</h1>
      <p class="xh-sub">${greet()} ${esc(NAME)}. ${esc(pick(QUOTES))}</p>
      <div class="xh-cta"><button class="pill w" onclick="document.querySelector('.xtoday').scrollIntoView({behavior:'smooth'})">Bugünün görevi</button><button class="pill o" onclick="go('plan')">Programı aç</button></div>
    </div>
    <div class="xh-meta"><span>İlk tur ${dn}/${PLAN.length}</span><span>Seri ${streak()} gün</span><span>${dueCards("all").length} kart tekrarda</span><span class="tip">Dişin üstüne gel, dersi gör</span></div>
  </section>`;
}
function kavisStart(){
  xReveal();
  const cv = $("#kavis"); if (!cv) return;
  const hero = cv.parentElement, tip = $(".kv-tip"), ctx = cv.getContext("2d"), it = PLAN[firstOpen()], cur = it && it.kind !== "recall" ? it.id : null;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pts = [], teeth = [], lift = ORDER.map(() => 0);
  ORDER.forEach((id, k) => {
    const th = (-78 + k * 156 / (ORDER.length - 1)) * Math.PI / 180;   // kavis açısı
    const cx = 1.08 * Math.sin(th), cz = -0.9 * Math.cos(th) + 0.38;    // önde kesiciler, arkada azılar
    const tx = Math.cos(th), tz = 0.9 * Math.sin(th) / 1.08, tl = Math.hypot(tx, tz), ux = tx / tl, uz = tz / tl; // teğet
    const nx = -uz, nz = ux;                                             // dışa bakan normal
    const mol = Math.abs(Math.sin(th)), w = 0.07 + 0.07 * mol, d = 0.06 + 0.04 * mol, h = 0.13 - 0.02 * mol;
    const pr = courseProgress(id), col = id === cur ? "lig" : pr >= 1 ? "mint" : "base";
    teeth.push({id, k, x:cx, y:-h * 1.3, z:cz});                         // etiket kronun üstüne bağlanır
    for (let n = 0; n < 230; n++) {                                     // kron + kök: elipsoit yüzeyi
      const u = rnd() * 2 * Math.PI, v = Math.acos(2 * rnd() - 1), root = v > Math.PI * .55;
      const s = root ? 0.55 * (1 - (v - Math.PI * .55) / (Math.PI * .45)) + .25 : 1;
      const a = Math.sin(v) * Math.cos(u) * w * s, b = Math.sin(v) * Math.sin(u) * d * s, c = Math.cos(v) * h * (root ? 1.9 : 1);
      const fy = (c + h) / (2 * h);                                    // 0 altta, 1 üstte
      pts.push({x:cx + a * ux + b * nx, y:-c, z:cz + a * uz + b * nz, c: col === "base" && fy > 1 - pr ? "fill" : col, r:root ? .7 : 1, t:k});
    }
    for (let n = 0; n < 26; n++) pts.push({x:cx + nx * (d + .012) + (rnd() - .5) * .035 * ux, y:(rnd() - .5) * .03, z:cz + nz * (d + .012) + (rnd() - .5) * .035 * uz, c:"lg" + (k % 4), r:1.3, t:k}); // braket ve lastik
  });
  for (let n = 0; n <= 520; n++) {                                     // tel
    const th = (-82 + n * 164 / 520) * Math.PI / 180, x = 1.08 * Math.sin(th), z = -0.9 * Math.cos(th) + 0.38;
    const tx = Math.cos(th), tz = 0.9 * Math.sin(th) / 1.08, tl = Math.hypot(tx, tz);
    pts.push({x:x - tz / tl * .095, y:0, z:z + tx / tl * .095, c:"wire", r:1.1}); }
  for (let n = 0; n < 900; n++) {                                      // dişeti: noktalı bant
    const th = (-84 + rnd() * 168) * Math.PI / 180, rr = 1 + (rnd() - .5) * .16;
    pts.push({x:1.08 * Math.sin(th) * rr, y:.22 + rnd() * .1, z:(-0.9 * Math.cos(th)) * rr + .38, c:"gum", r:.8, ph:rnd() * 6.3}); }
  // açılışta noktalar dağınık bir buluttan gelip kavsi kurar
  for (const p of pts) { const u = rnd() * 6.283, v = Math.acos(2 * rnd() - 1), R = 1.6 + rnd() * 1.8;
    p.ox = Math.sin(v) * Math.cos(u) * R; p.oy = Math.cos(v) * R * .6; p.oz = Math.sin(v) * Math.sin(u) * R; p.dl = rnd() * .35; }
  const COL = {base:"214,206,255", fill:"143,178,255", mint:"92,242,184", lig:"255,92,147", wire:"240,244,255", gum:"255,150,190",
    lg0:"255,92,147", lg1:"92,242,184", lg2:"255,194,74", lg3:"143,178,255"};
  let W = 0, H = 0, dpr = 1, hover = null, shown = null, mx = 0, view = [], t0 = null, lt = 0, rt = 0;
  function size(){ const r = cv.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; }
  size(); window.addEventListener("resize", size);
  const ease = x => 1 - Math.pow(1 - x, 3);
  function frame(t){
    if (!cv.isConnected) { window.removeEventListener("resize", size); return; }
    if (t0 === null) t0 = lt = t;
    rt += hover ? 0 : t - lt; lt = t;                                   // dişin üstündeyken kavis durur, etiket kaçmaz
    const g = calm() ? 1 : Math.min(1, (t - t0) / 2200);                  // toplanma ilerlemesi
    const ay = (calm() ? 0.25 : Math.sin(rt * 0.00028) * 0.55) + mx * 0.25 + (1 - ease(g)) * 1.2, ax = -0.42, ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
    const sc = Math.min(W * .42, H * .62), ox = W * (W > 900 ? .66 : .5), oy = H * (W > 900 ? .5 : .38), f = 3.2;
    const P = (X, Y, Z) => { const x = X * ca - Z * sa, z0 = X * sa + Z * ca, y = Y * cb - z0 * sb, z = Y * sb + z0 * cb, k = f / (f + z);
      return [ox + x * sc * k, oy + y * sc * k, z]; };
    lift.forEach((v, k) => lift[k] = v + ((hover && hover.k === k ? 1 : 0) - v) * .18);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (const p of pts) {
      const e = ease(Math.max(0, Math.min(1, (g - p.dl) / (1 - p.dl)))), l = p.t === undefined ? 0 : lift[p.t];
      const [x, y, z] = P(p.x + p.ox * (1 - e), p.y + p.oy * (1 - e) - l * .07, p.z + p.oz * (1 - e));
      let a = Math.max(.12, Math.min(1, .95 - z * .55)) * (p.c === "gum" ? .35 * (.6 + .4 * Math.sin(t * .002 + p.ph)) : p.c === "base" ? .6 : .9);
      a = Math.min(1, a + l * .6) * (.25 + .75 * e);
      const s = p.r * (1.6 - z * .5) * (1 + l * .5);
      ctx.fillStyle = `rgba(${COL[p.c]},${a})`; ctx.fillRect(x - s / 2, y - s / 2, s, s); }
    ctx.globalCompositeOperation = "source-over";
    view = teeth.map(tt => { const [sx, sy] = P(tt.x, 0, tt.z), [lx, ly] = P(tt.x, tt.y - lift[tt.k] * .07, tt.z); return {id:tt.id, k:tt.k, sx, sy, lx, ly}; });
    if (shown) { const v = view[shown.k]; tip.style.transform = `translate(${v.lx}px,${Math.max(v.ly, tip.offsetHeight + 24)}px) translate(-50%,-100%)`; }
    if (!calm() || lift.some(v => v > .01 && v < .99)) requestAnimationFrame(frame); }
  const near = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 38; for (const v of view) { const d = Math.hypot(v.sx - x, v.sy - y); if (d < bd) { bd = d; best = v; } } return best; };
  function showTip(v){
    if (shown && v && shown.k === v.k) return;
    shown = v; tip.classList.toggle("on", !!v); if (!v) return;
    const pr = Math.round(courseProgress(v.id) * 100), st = v.id === cur ? "Bugünkü ders" : pr >= 100 ? "İlk tur bitti" : pr ? "Devam ediyor" : "Henüz başlanmadı";
    tip.innerHTML = `<span class="st ${v.id === cur ? "cur" : pr >= 100 ? "ok" : ""}">${st}</span><b>${esc(C[v.id][0])}</b>
      <span class="bar"><i style="width:${pr}%"></i></span><span class="ft"><span>İlk tur %${pr}</span><span>Notu aç</span></span>`;
    tip.classList.remove("pop"); void tip.offsetWidth; tip.classList.add("pop");
  }
  cv.addEventListener("mousemove", e => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - .5; hover = near(e);
    hero.style.setProperty("--gx", e.clientX - r.left + "px"); hero.style.setProperty("--gy", e.clientY - r.top + "px");
    cv.style.cursor = hover ? "pointer" : "default"; showTip(hover);
    if (calm()) requestAnimationFrame(frame); });
  cv.addEventListener("mouseleave", () => { hover = null; mx = 0; showTip(null); if (calm()) requestAnimationFrame(frame); });
  cv.addEventListener("click", e => { const v = near(e); if (v) openNotes(v.id); });
  requestAnimationFrame(frame);
}
/* gün sayacı yukarı sayar; bugünün adım kartları ve alttaki kutular kaydırınca sırayla belirir */
function xReveal(){
  const n = $("#xhDays");
  if (n && !calm()) { const to = +n.dataset.n, t0 = performance.now();
    const tick = t => { const k = Math.min(1, (t - t0) / 1400); n.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))); if (k < 1 && n.isConnected) requestAnimationFrame(tick); };
    requestAnimationFrame(tick); }
  const els = document.querySelectorAll("#main .xtoday .steps li, #main .xtoday h2, #main > .grid > *");
  if (calm() || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("rv-in"); io.unobserve(e.target); } }), {threshold:.15});
  els.forEach((el, i) => { el.classList.add("rv"); el.style.setProperty("--d", (i % 6) * 70 + "ms"); io.observe(el); });
}
