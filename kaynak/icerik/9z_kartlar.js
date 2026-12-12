// Kartlar ÖSYM tarzı sorulardan türetilir (her sorunun anahtar kavramı notlarda doğrulanmış):
//   bilgi kartı = [konu, açıklama, akılda kalsın]   soru kartı = [ÖSYM kökü + şıklar, doğru şık + ipucu]
// Eski elle yazılmış kartlar (1-8 numaralı dosyalar) bu dosya ile değiştirilir.
for (const id in DECK) {
  const d = DECK[id]; if (!d.soru || !d.soru.length) continue;
  const up = s => s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);
  d.bilgi = d.soru.map(q => [up(q.k), q.e, q.i]);
  d.kart = d.soru.map(q => [q.q + "\n\n" + q.o.map((o, j) => "ABCDE"[j] + ") " + o).join("\n"), "Doğru: " + "ABCDE"[q.a] + ") " + q.o[q.a] + "\n\n" + q.i]);
}
