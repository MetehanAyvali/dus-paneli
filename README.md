# DUS Paneli

Diş Hekimliği Uzmanlık Sınavı'na (DUS) hazırlanmak için çok kullanıcılı bir çalışma uygulaması. İçinde günlük çalışma programı, soru bankası, aralıklı tekrar kartları, ders notu okuyucu, ilerleme takibi ve ücretsiz çalışan bir asistan var. Uygulama bağımlılıksız bir Node.js sunucusunda çalışıyor ve AWS Lightsail'e HTTPS ile kuruluyor.

*A multi-user study app for the Turkish dental specialty exam. It runs on a dependency-free Node.js server with SQLite, sits behind Caddy for HTTPS, and is deployed to AWS Lightsail with systemd.*

## Öne çıkanlar

- **Sıfır bağımlılık:** Sunucu yalnızca Node.js'in kendi modülleriyle yazıldı (`node:http`, `node:sqlite`, `node:crypto`). `npm install` gerekmiyor.
- **Güvenlik:**
  - Şifreler `scrypt` ile, kullanıcıya özel tuzla özetlenir. Karşılaştırma sabit sürede yapılır (`timingSafeEqual`).
  - Oturum anahtarı `HttpOnly`, `SameSite=Strict` ve HTTPS'te `Secure` bir çerezde tutulur. Veritabanında yalnızca anahtarın özeti (SHA-256) saklanır.
  - Siteler arası istek sahteciliğine (CSRF) karşı, veri değiştiren her istekte özel bir başlık aranır.
  - Kaba kuvvet denemelerine karşı, kullanıcı adı ve IP başına 8 hatalı denemeden sonra 15 dakikalık kilit vardır.
  - CSP, `X-Frame-Options`, `nosniff` ve `Referrer-Policy` başlıkları gönderilir.
  - Dosya yollarında dizin dışına çıkma (path traversal) engellenir. Ders notları yalnızca giriş yapmış hesaplara gösterilir.
  - Yönetici yetkisi her istekte veritabanından yeniden kontrol edilir. Admin işlemleri bir işlem kaydına yazılır.
- **Veri ayrımı:** Her kullanıcının ilerlemesi ayrı tutulur. Kullanıcı listesini yalnızca admin görür.
- **Admin paneli:** Hesap açma ve silme, şifre sıfırlama, rol verme, duyuru yayınlama, kayıtları açıp kapatma ve yedek indirme.
- **Tasarım:** Etkileşimli diş kavisi animasyonu (canvas). Telefon, tablet ve masaüstüne uyumlu arayüz. `prefers-reduced-motion` desteği var.

## Mimari

```
Tarayıcı ──HTTPS──> Caddy (443, otomatik Let's Encrypt)
                       └─> Node.js sunucusu (127.0.0.1:8790)
                              ├─ SQLite: kullanıcılar, ilerleme, oturumlar, ayarlar, işlem kaydı
                              └─ /veri/*: ders içeriği (yalnızca giriş yapanlara)
```

## Klasörler

| Yol | İçerik |
|---|---|
| `sunucu/sunucu.js` | HTTP sunucusu, kimlik doğrulama, API, admin uç noktaları |
| `sunucu/test.js` | Güvenlik ve veri ayrımı testleri (35 kontrol) |
| `sunucu/kurulum/` | systemd hizmeti, Caddyfile, yedek betiği ve adım adım [AWS kurulum rehberi](sunucu/kurulum/KURULUM.md) |
| `kaynak/temel.html` | Tek kişilik ilk sürüm; `panel_olustur.py` bunu çok kullanıcılı sürüme dönüştürür |
| `kaynak/` | Arayüz parçaları (CSS, giriş ekranı, asistan, kavis animasyonu) ve sayfayı üreten `panel_olustur.py` |
| `kaynak/icerik/` | Soru, kart ve bilgi verisi (özgün olarak yazıldı) |
| `DUS Paneli.html` | Üretilmiş tek sayfalık uygulama |

## Çalıştırma

Node.js 22.5 veya üstü gerekir.

```bash
node sunucu/sunucu.js          # http://localhost:8790
node sunucu/test.js            # pass 35 fail 0
```

Arayüzü değiştirdikten sonra sayfayı yeniden üretmek için:

```bash
PYTHONUTF8=1 python kaynak/panel_olustur.py
```

Sunucuya kurulum için: [sunucu/kurulum/KURULUM.md](sunucu/kurulum/KURULUM.md)

## Depoda olmayanlar

Ders notları (DUSDATA kitapları) telifli olduğu için depoya eklenmedi. Bu yüzden `veri/`, `raw/` ve `notes.json` dosyaları burada yok. Bunlar olmadan sunucu çalışır, kayıt ve giriş yapılabilir ve testler geçer. Ancak girişten sonra uygulama ders verisini (`veri/icerik.js`, `kaynak/build.js` ile notlardan üretilir) bulamadığı için açılmaz. Kullanıcı veritabanı da depoya girmez.
