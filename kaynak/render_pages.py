# PDF sayfalarını olduğu gibi WebP görsele çevirir: veri/sayfalar/<ders>/NNN.webp ve kucuk/NNN.webp
import os, sys, glob, subprocess, tempfile
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

PDFTOPPM = r"C:/Users/asus/AppData/Local/Programs/MiKTeX/miktex/bin/x64/pdftoppm.exe"
DL = "C:/Users/asus/Downloads/"
OUT = os.path.join(os.path.dirname(__file__), "..", "veri", "sayfalar")
COURSES = {
    "fizyo": "00_fizyoloji_ders_notu 1.pdf", "biyo": "00_biyokimya_ders_notu.pdf",
    "resto": "00_restoratif_dis_tedavisi_ders_notu.pdf", "pedo": "00_pedodonti_ders_notu.pdf",
    "endo": "00_endodonti_ders_notu_pdf_indir.pdf", "pato": "00_patoloji_ders_notu_pdf_indir.pdf",
    "radyo": "00_agiz_dis_ve_cene_radyolojisi_ders_notu_pdf_indir.pdf", "perio": "00_periodontoloji_ders_notu.pdf",
    "anat": "anatomi_muoz_ders_notu.pdf", "cer": "00_agiz_dis_ve_cene_cerrahisi_ders_notu.pdf",
    "mikro": "00_mikrobiyoloji_ders_notu_pdf_indir.pdf", "farma": "00_farmakoloji_ders_notu 2.pdf",
    "orto": "00_ortodonti_ders_notu.pdf", "protez": "00_protetik_dis_tedavisi_ders_notu.pdf",
}


def render(cid):
    out = os.path.join(OUT, cid); thumbs = os.path.join(out, "kucuk")
    os.makedirs(thumbs, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([PDFTOPPM, "-r", "120", "-jpeg", "-jpegopt", "quality=92", DL + COURSES[cid], os.path.join(tmp, "p")],
                       capture_output=True)
        files = sorted(glob.glob(os.path.join(tmp, "p-*.jpg")))
        for f in files:
            n = int(f.rsplit("-", 1)[1].split(".")[0])
            im = Image.open(f).convert("RGB")
            im.save(os.path.join(out, f"{n:03d}.webp"), "WEBP", quality=60, method=4)
            im.thumbnail((160, 240)); im.save(os.path.join(thumbs, f"{n:03d}.webp"), "WEBP", quality=45)
    return cid, len(files)


if __name__ == "__main__":
    ids = sys.argv[1:] or list(COURSES)
    with ProcessPoolExecutor(4) as ex:
        for cid, n in ex.map(render, ids):
            print(cid, n, "sayfa", flush=True)
