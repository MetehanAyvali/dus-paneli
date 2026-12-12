# PDF ders notlarını sayfa + bölüm yapısında notes.json'a çevirir.
import json, re, subprocess, unicodedata, os

PDFTOTEXT = r"C:/Users/asus/AppData/Local/Programs/MiKTeX/miktex/bin/x64/pdftotext.exe"
DL = "C:/Users/asus/Downloads/"
COURSES = [  # id, ad, pdf
    ("fizyo", "Fizyoloji", "00_fizyoloji_ders_notu 1.pdf"),
    ("biyo", "Biyokimya", "00_biyokimya_ders_notu.pdf"),
    ("resto", "Restoratif", "00_restoratif_dis_tedavisi_ders_notu.pdf"),
    ("pedo", "Pedodonti", "00_pedodonti_ders_notu.pdf"),
    ("endo", "Endodonti", "00_endodonti_ders_notu_pdf_indir.pdf"),
    ("pato", "Patoloji", "00_patoloji_ders_notu_pdf_indir.pdf"),
    ("radyo", "Radyoloji", "00_agiz_dis_ve_cene_radyolojisi_ders_notu_pdf_indir.pdf"),
    ("perio", "Periodontoloji", "00_periodontoloji_ders_notu.pdf"),
    ("anat", "Anatomi", "anatomi_muoz_ders_notu.pdf"),
    ("cer", "Cerrahi", "00_agiz_dis_ve_cene_cerrahisi_ders_notu.pdf"),
    ("mikro", "Mikrobiyoloji", "00_mikrobiyoloji_ders_notu_pdf_indir.pdf"),
    ("farma", "Farmakoloji", "00_farmakoloji_ders_notu 2.pdf"),
    ("orto", "Ortodonti", "00_ortodonti_ders_notu.pdf"),
    ("protez", "Protez", "00_protetik_dis_tedavisi_ders_notu.pdf"),
]

DROP_LINE = re.compile(r"telif hak|klinisyen\.com|DUS HAZIRLIK MERKEZ|DUSDATA", re.I)
# filigran: telefon rakamları (tek/çift yazım) ve isim
WM = re.compile(r"(?:5{1,2}4{1,2}5{1,2}3{1,2}2{1,2}3{1,2}0{1,2}8{1,2}4{1,2}4{1,2}8{1,2})|B{1,2}E{1,2}Y{1,2}Z{1,2}A{1,2}-{1,2}O{1,2}R{1,2}H{1,2}A{1,2}N{1,2}O{1,2}G{1,2}L{1,2}U{1,2}")


def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    return re.sub(r"[^a-zçğıöşü0-9]+", "", s.replace("i̇", "i"))


def clean(page):
    out = []
    for line in page.splitlines():
        if DROP_LINE.search(line):
            continue
        line = WM.sub("", line).rstrip()
        out.append(line)
    t = "\n".join(out)
    t = re.sub(r"[ \t]{2,}", " ", t)
    return re.sub(r"\n{3,}", "\n\n", t).strip()


def toc_entries(pages):
    ents = []
    for p in pages[:6]:
        if "İÇİNDEK" not in p.upper() and "ICINDEK" not in norm(p).upper():
            continue
        for line in p.splitlines():
            m = re.match(r"^\s*(.{3,}?)\s*\.{3,}[\s.]*(\d{1,3})?\s*$", line)
            if m:
                ents.append((m.group(1).strip(" .–-"), int(m.group(2)) if m.group(2) else None))
    return ents


def chapters(pages, ents):
    n = len(pages)
    lines = [{norm(l) for l in p.splitlines() if l.strip()} for p in pages]
    res = []
    for title, num in ents:
        nt = norm(title)
        if len(nt) < 5:
            continue
        page = num if num and 3 <= num <= n else None  # TOC numarası = PDF sayfası
        if page is None:  # numara okunamadıysa başlığı satır olarak ara
            page = next((i + 1 for i in range(2, n) if nt in lines[i]), None)
        if page:
            res.append({"t": title, "p": page})
    res.sort(key=lambda c: c["p"])
    return res


data = []
for cid, name, pdf in COURSES:
    raw = subprocess.run([PDFTOTEXT, "-enc", "UTF-8", DL + pdf, "-"], capture_output=True).stdout.decode("utf-8", "replace")
    pages = raw.split("\f")
    if pages and not pages[-1].strip():
        pages.pop()
    ents = toc_entries(pages)
    chs = chapters(pages, ents)
    cleaned = [clean(p) for p in pages]
    cleaned[0] = ""  # kapak/telif sayfası
    data.append({"id": cid, "name": name, "pdf": DL + pdf, "pages": cleaned, "chapters": chs})
    print(f"{name}: {len(pages)} sayfa, {len(ents)} içindekiler, {len(chs)} bölüm bulundu, {sum(len(c) for c in cleaned)//1000}k karakter")

with open("notes.json", "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
print("notes.json", os.path.getsize("notes.json") // 1024, "KB")
