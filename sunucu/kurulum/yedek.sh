#!/bin/sh
# Günlük veritabanı yedeği: çalışan veritabanının tutarlı bir kopyasını alır, 14 günden eskileri siler.
# cron ile her gece 03:00'te çalışır (bkz. KURULUM.md, adım 10).
set -e
cd /   # elle çalıştırılınca dus kullanıcısı başka birinin klasöründe kalmasın (find orada hata verir)
D=/var/lib/dus-paneli
mkdir -p "$D/yedek"
sqlite3 "$D/dus-paneli.db" ".backup '$D/yedek/dus-$(date +%F).db'"
find "$D/yedek" -name 'dus-*.db' -mtime +14 -delete
