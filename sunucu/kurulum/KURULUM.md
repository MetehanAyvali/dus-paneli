# DUS Paneli'ni AWS Lightsail'e kurmak

Bu rehber siteyi AWS Lightsail'de aylık 5 $'lık bir Linux sunucuya kurar ve her adımda neyi neden yaptığını anlatır. Sonunda site `https://...` adresinden, bilgisayarın kapalıyken de açılır.

## Büyük resim

```
iPad (Safari)
   │  HTTPS (şifreli)
   ▼
AWS Lightsail sunucusu (Ubuntu Linux)
   ├─ Caddy        : 443. kapıyı dinler, HTTPS sertifikasını alır, istekleri içeri iletir
   └─ DUS Paneli   : yalnızca makinenin içinden (127.0.0.1:8790) erişilir
        └─ /var/lib/dus-paneli/dus-paneli.db   (hesaplar ve ilerleme)
```

**Neden iki parça var?** Bu ayrıma "ters vekil" (reverse proxy) denir. İnternete açık olan tek program Caddy. Şifreleme ve sertifika işini o yapar. Uygulama dışarıdan hiç görünmez, saldırı yüzeyi küçülür.

## Sözlük

| Terim | Anlamı |
|---|---|
| **Lightsail** | AWS'nin sabit fiyatlı, sade kiralık sunucu hizmeti (sanal bilgisayar = "instance") |
| **Region** | Sunucunun durduğu veri merkezi. Türkiye'ye en yakını Frankfurt (`eu-central-1`) |
| **Firewall** | Güvenlik duvarı: hangi kapıdan (port) kim girebilir |
| **Key pair (.pem)** | Sunucuya şifre yerine girdiğin anahtar dosyası. Kaybedersen sunucuya giremezsin |
| **Static IP** | Sunucu yeniden başlasa da değişmeyen sabit IP adresi |
| **Swap** | Bellek (RAM) dolunca diskin bir kısmının yedek bellek gibi kullanılması |
| **SSH** | Sunucuya uzaktan komut yazdığın şifreli bağlantı |
| **scp** | SSH üzerinden dosya kopyalama |
| **systemd** | Linux'ta programları hizmet olarak çalıştıran, çökerse yeniden başlatan sistem |
| **cron** | Belli saatlerde komut çalıştıran zamanlayıcı |

---

## 1. Faturaya karşı alarm kur (en önemli adım)

AWS'de bir şeyi açık unutmak para yazdırır. İlk iş bir uyarı kur.

1. AWS konsolunda sağ üstte hesap adın → **Billing and Cost Management** → **Budgets** → **Create budget**.
2. **Use a template** → **Zero spend budget** seç ve e-postanı yaz.

**Neden:** Bir kuruş bile harcandığında e-posta gelir, sürprizle karşılaşmazsın.

**Kontrol et:** Billing → **Account plan** sayfasında **Paid plan** yazmalı. **Free plan** yazıyorsa krediler bitince hesap kapanır ve sunucu silinir.

## 2. Sunucuyu aç (Lightsail)

1. https://lightsail.aws.amazon.com adresine gir → **Create instance**.
2. **Instance location:** **Frankfurt, Zone A** (`eu-central-1a`). Değiştirmek için **Change AWS Region and Availability Zone**.
3. **Select a platform:** **Linux/Unix**. **Select a blueprint:** **OS Only** → **Ubuntu 24.04 LTS**.
4. **SSH key pair:** **Change SSH key pair** → **Create New** → adı `dus-anahtar` → **Generate key pair** → **Download**. İnen `.pem` dosyasını sakla, bir daha indirilemez.
5. **Select a network type:** **Dual-stack** (IPv4 + IPv6).
6. **Choose your instance plan:** **5 USD/ay** (512 MB RAM, 2 vCPU, 20 GB SSD). 5. adımda swap ekleyeceğiz, bu uygulama için yeterli. Rahat olsun dersen 7 USD (1 GB) da olur.
7. **Identify your instance:** adı `dus-paneli` → **Create instance**.

Bir dakika içinde durum **Running** olur.

**Neden Frankfurt?** Türkiye'ye en yakın AWS bölgesi; iPad'den sayfalar daha hızlı açılır.

## 3. Sabit IP ve güvenlik duvarı

**Sabit IP:** Instance'a tıkla → **Networking** sekmesi → **Attach static IP** (ya da **Create static IP**) → adı `dus-ip` → **Create**. Instance'a bağlı olduğu sürece ücretsizdir. Bu IP'yi not et. Rehberin geri kalanında **`203.0.113.10`** yazan her yere kendi sabit IP adresini yaz.

**Neden:** Sabit IP olmazsa sunucu her durdurulup başlatıldığında adresi değişir ve site adresin bozulur.

**Güvenlik duvarı:** Aynı **Networking** sekmesinde, **IPv4 Firewall** bölümünde:
- **Add rule** → Application: **HTTPS** (443) → **Create**.
- **SSH** kuralının yanındaki kalem → **Restrict to IP address** → kutuya kendi IP'ni yaz (sayfa önerir) → **Allow Lightsail browser SSH** işaretli kalsın → **Save**.
- **HTTP** (80) kuralı zaten açık, öyle kalsın.

**IPv6 Firewall** bölümünde de aynı **HTTPS** kuralını ekle.

**Neden 80 açık?** Let's Encrypt, alan adının gerçekten senin olduğunu 80. kapıdan doğrular. Caddy de 80'e gelenleri otomatik olarak HTTPS'e yönlendirir. SSH'ı yalnızca kendi IP'ne açmak ise internetteki otomatik şifre deneme botlarını dışarıda tutar.

## 4. Sunucuya bağlan (SSH)

Windows'ta PowerShell aç ve anahtarı yerine koy:

```powershell
mkdir $HOME\.ssh -Force; Move-Item $HOME\Downloads\dus-anahtar.pem $HOME\.ssh\
```

Anahtar dosyasını yalnızca senin okuyabileceğin hale getir. SSH, başkalarının da okuyabildiği bir anahtarı kabul etmez:

```powershell
icacls $HOME\.ssh\dus-anahtar.pem /inheritance:r /grant:r "$($env:USERNAME):R"
```

Bağlan:

```powershell
ssh -i $HOME\.ssh\dus-anahtar.pem ubuntu@203.0.113.10
```

İlk bağlantıda "Are you sure…" sorusuna `yes` yaz. Komut satırı `ubuntu@ip-…:~$` olduysa artık sunucunun içindesin. Bu pencereye "sunucu penceresi" diyeceğiz.

## 5. Sunucuyu hazırla

Aşağıdaki komutları sunucu penceresine sırayla yapıştır.

```bash
sudo fallocate -l 1G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```
1 GB swap ekler ve yeniden başlatmada kalıcı olmasını sağlar. `free -h` çıktısında **Swap** satırı 1.0Gi göstermeli. 512 MB'lık sunucuda paket kurarken bellek yetmezse Linux bir programı kapatır; swap bunu önler.

```bash
sudo timedatectl set-timezone Europe/Istanbul
sudo apt update && sudo apt upgrade -y
```
Saat dilimini İstanbul yapar ve sistemi günceller. `sudo` komutu yönetici yetkisiyle çalıştırır.

```bash
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs caddy sqlite3
node -v
```
Node.js 24'ü (uygulamanın çalıştığı ortam), Caddy'yi ve sqlite3'ü (yedek almak için) kurar. `node -v` komutu `v24…` yazmalı.

```bash
sudo useradd --system --home /opt/dus-paneli --shell /usr/sbin/nologin dus
sudo mkdir -p /opt/dus-paneli/sunucu /var/lib/dus-paneli
sudo chown -R ubuntu /opt/dus-paneli
sudo chown dus:dus /var/lib/dus-paneli && sudo chmod 700 /var/lib/dus-paneli
```

**Neden ayrı bir `dus` kullanıcısı?** Bu "en az yetki" ilkesi. Uygulama kendi kullanıcısıyla çalışır ve veritabanı klasörüne bu kullanıcıdan başka kimse giremez. Uygulamada bir açık çıksa bile saldırgan sistemin geri kalanına dokunamaz.

## 6. Dosyaları yükle (scp)

**Yeni** bir PowerShell penceresi aç. Bu komutlar sunucuda değil, senin bilgisayarında çalışacak. Proje klasörüne gir:

```powershell
cd "C:\Users\asus\Claude Code\Diş hekimliği uzmanlik sınavı"
```

```powershell
$K="$HOME\.ssh\dus-anahtar.pem"; $S="ubuntu@203.0.113.10"
```

```powershell
scp -i $K "DUS Paneli.html" "${S}:/opt/dus-paneli/"; scp -i $K sunucu\sunucu.js sunucu\test.js "${S}:/opt/dus-paneli/sunucu/"; scp -i $K -r sunucu\kurulum "${S}:/opt/dus-paneli/sunucu/"
```

```powershell
scp -i $K -r veri "${S}:/opt/dus-paneli/"
```

Son komut 385 MB notu yükler, internet hızına göre birkaç dakika sürer. `sunucu\kayitlar` klasörünü bilerek yüklemiyoruz: kendi bilgisayarındaki deneme kayıtları sunucuya gitmesin.

Sunucu penceresinde dosyaları uygulama kullanıcısının da okuyabileceği hale getir ve testleri çalıştır:

```bash
sudo chmod -R a+rX /opt/dus-paneli
cd /opt/dus-paneli && node sunucu/test.js
```

Windows'tan `scp` ile gelen klasörler yalnızca sahibine açık (`700`) oluşabilir. O zaman `dus` notları okuyamaz ve site "Ders verisi yüklenemedi" der. `a+rX` herkese okuma izni, klasörlere de giriş izni verir.

`pass 35 fail 0` görmelisin. Görmüyorsan dur ve çıktıyı bana gönder.

## 7. Uygulamayı hizmet olarak çalıştır (systemd)

```bash
sudo cp sunucu/kurulum/dus-paneli.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now dus-paneli
systemctl status dus-paneli
```

Çıktıda yeşil **active (running)** yazmalı. Durum ekranından çıkmak için `q` bas.

**Neden:** Uygulama artık sen SSH'tan çıkınca kapanmaz, sunucu yeniden başlayınca kendiliğinden açılır, çökerse 3 saniyede geri gelir. Bu ayarlar `kurulum/dus-paneli.service` dosyasında.

Uygulamanın kayıtlarını canlı izlemek için `journalctl -u dus-paneli -f` yaz. Çıkmak için `Ctrl+C`.

## 8. İlk admin hesabını aç (SSH tüneli)

Şu an site internete kapalı, çünkü Caddy henüz ayarlanmadı. Admin hesabını şimdi açacağız. Böylece senden önce kimse kayıt olup admin olamaz.

Bilgisayarında yeni bir PowerShell penceresinde:

```powershell
ssh -i $HOME\.ssh\dus-anahtar.pem -L 9000:127.0.0.1:8790 ubuntu@203.0.113.10
```

Bu pencere açıkken tarayıcıda **http://localhost:9000** adresini aç.

**SSH tüneli nedir?** Senin bilgisayarındaki 9000. kapıya gelen istekler şifreli SSH bağlantısı içinden sunucunun 8790. kapısına taşınır. Dışarıya kapalı bir servise yalnızca senin girmeni sağlar.

Açılan sayfada:
1. **Kayıt ol** sekmesinden kendi hesabını aç. İlk hesap olduğu için admin olursun.
2. **Admin paneli** → "Herkes kendi hesabını açabilsin" kutusunun işaretini kaldır.
3. Aynı yerden sevgilin için hesap aç.

Sonra tünel penceresini kapatabilirsin.

## 9. HTTPS'i aç (Caddy)

Alan adı satın almaya gerek yok. IP adresindeki noktaları tireye çevirip sonuna `.sslip.io` ekle: `203.0.113.10` → **`203-0-113-10.sslip.io`**. sslip.io ücretsiz bir hizmet; bu adı otomatik olarak senin IP'ne yönlendirir.

```bash
sudo cp /opt/dus-paneli/sunucu/kurulum/Caddyfile /etc/caddy/Caddyfile
sudo sed -i 's/ALAN_ADI/203-0-113-10.sslip.io/' /etc/caddy/Caddyfile
cat /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
```

Birkaç saniye sonra tarayıcıda **https://203-0-113-10.sslip.io** adresini aç. Adres çubuğunda kilit simgesi görmelisin.

Olmadıysa sertifika işlemine dair kayıtları gör: `journalctl -u caddy -n 50`.

**Neden kendi alan adın değil?** İleride `ornek.com` gibi bir alan adı alırsan Caddyfile'daki adı değiştirmen yeter. Caddy yeni sertifikayı kendisi alır.

## 10. Otomatik yedek (cron)

```bash
sudo cp /opt/dus-paneli/sunucu/kurulum/yedek.sh /usr/local/bin/dus-yedek
sudo chmod 755 /usr/local/bin/dus-yedek
echo '0 3 * * * dus /usr/local/bin/dus-yedek' | sudo tee /etc/cron.d/dus-yedek
sudo -u dus /usr/local/bin/dus-yedek && sudo ls -l /var/lib/dus-paneli/yedek
```

Her gece 03:00'te veritabanının bir kopyası alınır, 14 günden eski kopyalar silinir. Son komut yedeği bir kez elle çalıştırır ve oluşan dosyayı gösterir.

**Unutma:** Aynı makinedeki yedek, makine bozulursa onunla birlikte gider. Ara ara Admin panelindeki **yedek indir** düğmesiyle bilgisayarına da bir kopya al.

## 11. iPad'de kullanım

1. Safari'de `https://203-0-113-10.sslip.io` adresini aç ve hesabınla giriş yap.
2. **Paylaş** → **Ana Ekrana Ekle** de. Site uygulama gibi açılır.

---

## Günlük işler

| İş | Komut |
|---|---|
| Uygulama çalışıyor mu? | `systemctl status dus-paneli` |
| Canlı kayıtlar | `journalctl -u dus-paneli -f` |
| Yeniden başlat | `sudo systemctl restart dus-paneli` |
| Disk doluluğu | `df -h /` |
| Sistem güncellemesi | `sudo apt update && sudo apt upgrade -y`, gerekiyorsa `sudo reboot` |

Ubuntu güvenlik güncellemelerini (`unattended-upgrades`) kendisi kurar. Ayda bir elle güncelleme yapman yeterli.

## Siteyi güncellemek

Bilgisayarında yeni bir `DUS Paneli.html` oluşunca:

```powershell
scp -i $HOME\.ssh\dus-anahtar.pem "DUS Paneli.html" "ubuntu@203.0.113.10:/opt/dus-paneli/"
```

Sunucu kodu (`sunucu.js`) değiştiyse onu da `/opt/dus-paneli/sunucu/` klasörüne kopyala. Ardından sunucu penceresinde `sudo systemctl restart dus-paneli` çalıştır.

## Sorun çıkarsa

| Belirti | Olası sebep |
|---|---|
| `ssh` zaman aşımına uğruyor | İnternet IP'n değişti. Lightsail → instance → Networking → SSH kuralında IP'yi yenisiyle değiştir. O arada Lightsail sayfasındaki **Connect using SSH** düğmesi tarayıcıdan bağlanır |
| `UNPROTECTED PRIVATE KEY FILE` | 4. adımdaki `icacls` komutunu çalıştır |
| Site açılmıyor, SSH çalışıyor | `systemctl status dus-paneli caddy` ile ikisinin de çalıştığını kontrol et |
| Kilit simgesi yok / sertifika hatası | `journalctl -u caddy -n 50`; Lightsail Networking'de 80 ve 443 (IPv4 ve IPv6) açık mı? |
| Fatura e-postası geldi | Billing → Bills'te hangi hizmetin ücret yazdığına bak |
