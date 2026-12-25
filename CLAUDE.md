# Spor Programı
Tek kullanıcılı, çevrimdışı öncelikli, mobil antrenman takip PWA'sı. Arayüz dili Türkçe.
Yol haritası: docs/PLAN.md. Yalnızca istenen fazı uygula.

## Kurallar
- Kullanıcı verisini silen veya şemasını değiştiren her işte önce yedek al, migrasyon testi yaz.
- `spor_v3` localStorage kaydını silme. Eski yedekler içe aktarılabilir kalmalı.
- Yayın adresi /fitness/ yolunda kalmalı; manifest id ve scope değişmez.
- Tarihler yerel saatle YYYY-MM-DD. toISOString() ile gün hesaplama (UTC kayması).
- Ondalık girişte virgül ve nokta kabul edilir.
- Kullanıcı metni HTML'e escape edilmeden basılmaz.
- Dokunma alanı en az 44px, input yazısı en az 16px.
- Yeni bağımlılık eklemeden önce gerekçesini yaz ve sor.
- Gerçek kullanıcı verisini, yedek dosyasını veya gizli anahtarı commit etme.

## Bitti demeden önce
Testleri çalıştır, 390×844 ekran görüntüsüne bak, çevrimdışı açılışı kontrol et.

## Komutlar
- `npm run dev`: geliştirme sunucusu (http://localhost:5173/fitness/)
- `npm test`: birim (Vitest) + uçtan uca (Playwright, build'i kendisi alır)
- `npm run test:unit` / `npm run test:e2e`: ayrı ayrı
- `npm run build`: tip kontrolü + `dist/`
- `SHOTS=1 npx playwright test shots`: 390×844 ekran görüntüleri `screenshots/` altına
- `node tools/make-icons.mjs`: `public/icon.svg`'den PNG ikonlar

## Yapı
- `src/domain`: saf hesaplar (DOM/DB yok), `tests/unit` ile test edilir
- `src/db`: Dexie şeması, migrasyon (`spor_v3` → IndexedDB), bellek deposu, işlemler
- `src/features/*`: ekranlar; `src/ui`: ortak bileşenler ve stiller
- Görünüm: renk/boşluk/yazı/köşe yalnızca `src/ui/tokens.css`'ten; satır içi stil yok (dinamik değer `cvar()` ile CSS değişkeni olarak geçer). İkonlar `src/ui/icons.tsx`, emoji kullanılmaz. Tek vurgu `--accent`; gün tipi renkleri yalnızca etiket ve grafikte.
- Şema değişikliği: `src/db/db.ts` içine yeni `version(n)` ekle, eskisini silme.
