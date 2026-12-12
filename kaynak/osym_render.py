# ÖSYM çıkmış soru kitapçıklarını görsele çevirir.
# Kullanım: PDF'leri kaynak/osym/ klasörüne koy (ör. "2023 DUS 1. donem.pdf"), sonra:
#   python kaynak/osym_render.py
#   node kaynak/build.js
# Çıktı: veri/osym/<dosya-adı>/NNN.webp ve baslik.txt (uygulamada görünen ad = PDF adı)
import os, re, glob, subprocess, tempfile
from PIL import Image

PDFTOPPM = r"C:/Users/asus/AppData/Local/Programs/MiKTeX/miktex/bin/x64/pdftoppm.exe"
HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, "osym"), os.path.join(HERE, "..", "veri", "osym")
os.makedirs(SRC, exist_ok=True)

for pdf in sorted(glob.glob(os.path.join(SRC, "*.pdf"))):
    title = os.path.splitext(os.path.basename(pdf))[0]
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower().translate(str.maketrans("çğıöşüâî", "cgiosuai"))).strip("-")
    out = os.path.join(OUT, slug)
    if os.path.isdir(out) and glob.glob(os.path.join(out, "*.webp")):
        print("var:", title); continue
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([PDFTOPPM, "-r", "120", "-jpeg", pdf, os.path.join(tmp, "p")], capture_output=True, check=True)
        files = sorted(glob.glob(os.path.join(tmp, "p-*.jpg")))
        for f in files:
            n = int(f.rsplit("-", 1)[1].split(".")[0])
            Image.open(f).convert("RGB").save(os.path.join(out, f"{n:03d}.webp"), "WEBP", quality=65, method=4)
    open(os.path.join(out, "baslik.txt"), "w", encoding="utf-8").write(title)
    print(title, len(files), "sayfa")
