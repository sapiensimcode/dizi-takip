# Dizi Takip

İzlediğin dizileri, bölümleri ve yeni sezonları takip eden, telefona yüklenebilen bir web uygulaması (PWA).
Dizi bilgileri ve görseller [TVmaze](https://www.tvmaze.com) API'sinden gelir (CC BY-SA).

## Özellikler
- Dizi arama ve ekleme, bölüm/sezon bazında "izledim" işaretleme
- Sekmeler: İzliyorum, Yeni bölüm bekliyor, Başlamadım, Bitti, Bıraktım
- "Yaklaşanlar" şeridi, bugünkü bölüm ve yaklaşan sezon hatırlatmaları
- Google Takvim'e ekleme
- Liste içinde arama, sıralama, liste/ızgara görünümü
- JSON yedek alma ve yedekten yükleme (listede olan diziler ezilmez, izleme işaretleri birleştirilir)
- İşaretleme, silme ve yedek yükleme için "Geri al"
- Çevrimdışı çalışma ve (destekleyen cihazlarda) arka plan bildirimleri

## Kurulum
Derleme adımı yok. Dosyaları herhangi bir statik sunucuya koyman yeterli (ör. GitHub Pages):

```
index.html  sw.js  manifest.webmanifest  icon-192.png  icon-512.png  icon-maskable.png
```

Yerelde denemek için: `python3 -m http.server` ve tarayıcıda `http://localhost:8000`.
Service worker yalnızca `https` ya da `localhost` üzerinden çalışır.

## Bilinmesi gerekenler
- **Veriler yalnızca bu cihazda** (IndexedDB) tutulur. Hesap/senkronizasyon yoktur; cihaz değiştirirken
  Ayarlar → *Yedek al* / *Yedekten yükle* kullan.
- **Arka plan bildirimleri** yalnızca Periodic Background Sync destekleyen tarayıcılarda çalışır
  (ana ekrana yüklenmiş Chrome / Android). iOS ve Safari'de desteklenmez; bunun yerine Google Takvim'e ekle.
  Kontrol en sık 12 saatte bir yapılır, bildirim bölüm yayınlandıktan sonra gelebilir.
- Bölüm saatleri cihazın saat dilimine göre gösterilir.
- Yazı tipleri Google Fonts'tan yüklenir; çevrimdışıyken sistem yazı tipi kullanılır.
