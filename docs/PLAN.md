# Spor Programı: Geliştirme Planı

Repo: `DgknCtn/fitness` · Canlı: https://dgknctn.github.io/fitness/ · İncelenen commit: `1c08404`

## Nasıl kullanılır

1. Bu dosyayı repoya `docs/PLAN.md` olarak ekle.
2. Telefondan **Ayarlar > Veriyi Dışa Aktar** ile yedek al. Yedeği repoya koyma, repo herkese açık.
3. Claude Code'da her fazı ayrı oturumda ve ayrı branch'te yürüt. Her fazın sonunda kopyalanacak komut var.
4. Bir fazı telefonda gerçek bir antrenmanda denemeden sonrakine geçme.

**Öncelik:** Faz 1 ve Faz 3 günlük kullanımı en çok değiştiren fazlar. Vaktin azsa Faz 1, 2, 3 yeterli; gerisi sonra gelebilir.

---

## 1. Mevcut durum

Tek `index.html` (2.219 satır; HTML, CSS ve JS bir arada), `sw.js`, `manifest.json`, `icon.svg`. Framework, build ve test yok. Bütün veri telefonda, `localStorage` içindeki tek `spor_v3` kaydında.

### Korunacaklar

- Önceki antrenmanın kg/tekrarını gösterme ve boş seti ✓ ile aynı değerlerle doldurma
- Set bitince otomatik başlayan dinlenme sayacı
- Aynı isimli hareketin geçmişini günler arasında birleştirme
- Günün antrenman tipini tek dokunuşla değiştirme
- Virgüllü ondalık girişi, "Geri al" bildirimi, 16px input (iOS zoom engeli), XSS escape

### Doğrulanmış hatalar

Uygulama 390×844 mobil görünümde çalıştırılarak denendi.

| # | Hata | Sonuç | Önem |
|---|---|---|---|
| H1 | Eksik yedek içe aktarılabiliyor. `{"settings":{}}` doğrulamadan geçiyor | Uygulama açılmıyor, "YÜKLENİYOR..." ekranında kalıyor; yenilemek düzeltmiyor | Kritik |
| H2 | Bozuk kayıt okununca sessizce varsayılan veriye dönülüyor | İlk kayıtta eski verinin üstüne yazılıyor, kurtarma şansı kalmıyor | Kritik |
| H3 | `saveData()` hata yakalamıyor | Depolama dolarsa set kaydedilmiyor, kullanıcı uyarılmıyor | Yüksek |
| H4 | "Geri al" bütün verinin eski kopyasını yüklüyor | Bildirim ekrandayken (6 sn) girilen set de siliniyor | Yüksek |
| H5 | Programdan silinen hareketin geçmişi Ölçüm'de kayboluyor | Veri duruyor ama arayüzden erişilemiyor | Yüksek |
| H6 | Hareketler isimle eşleşiyor | Bir günde adı değişince diğer günlerle ortak geçmiş kopuyor | Yüksek |
| H7 | Tikler sıra numarasıyla tutuluyor (`<öğe>_<sıra>`) | Listeden bir takviye silinince tik yanındaki takviyeye kayıyor | Orta |
| H8 | Tamamlanmamış setin kg değeri "en ağır set" sayılıyor | Yanlış yazılan 200 kg grafiğe giriyor | Orta |
| H9 | kg/tekrar alanı "abc" gibi değerleri kabul ediyor | Anlamsız kayıt | Düşük |

### Koddan görülen eksikler

- Geçmiş günler **bugünkü** programla çiziliyor. Program değişince eski antrenmanların görünümü de değişiyor.
- Yalnızca içinde bulunulan hafta açılabiliyor.
- Eklenen set silinemiyor.
- Hatırlatıcılar `setTimeout` ile kurulu; uygulama kapalıyken çalışmaz. "Aç" düğmesinin kapatma karşılığı yok.
- Ekran kilitlenince sayaç sesi güvenilir değil. Ekranı açık tutan bir özellik yok.
- Service worker HTML için önce ağı bekliyor, zaman aşımı yok. Salonda zayıf sinyalde açılış uzayabilir.
- İkon yalnızca SVG; `apple-touch-icon` ve PNG boyutları yok.
- Cardio, antrenman süresi, RIR ve antrenman notu kaydedilmiyor.
- Varsayılan öğünlerde süzme peynir ve Yunan yoğurdu var; ikisini de yemiyorsun. Telefonda değiştirmediysen Düzenle > Beslenme'den güncelle.

---

## 2. Hedef ve ilkeler

**Hedef:** Salonda tek elle, internet olmadan, bir seti en fazla iki dokunuşla kaydetmek; sonraki antrenmanda ne yapacağını uygulamanın söylemesi.

1. **Veri kaybı kabul edilemez.** Her şema değişikliğinden önce otomatik yedek alınır, her migrasyonun testi olur.
2. **Çevrimdışı önce gelir.** Senkronizasyon ek özelliktir, şart değildir.
3. **Adres değişmez.** Tarayıcı verisi adrese bağlıdır. Site `dgknctn.github.io/fitness/` dışına taşınırsa telefondaki veri yeni adreste görünmez.
4. **Her faz tek başına yayınlanabilir.**

### Teknik kararlar

| Konu | Karar | Neden |
|---|---|---|
| Build | Vite + TypeScript | Veri modeli büyüyor; tip hataları yayından önce yakalanır |
| Arayüz | Preact | Şimdiki `innerHTML` ile tam yeniden çizimin yerini alır, paketi küçük kalır |
| Depolama | IndexedDB (Dexie) | Kayıt bazlı yazma ve sürümlü migrasyon |
| Test | Vitest + Playwright | Hesap ve migrasyon birim testi, antrenman akışı uçtan uca |
| PWA | `vite-plugin-pwa` | Önbellek sürümünü elle artırmayı bitirir |
| Yayın | GitHub Actions > Pages | Aynı adres kalır, test geçmeden yayın olmaz |

### Hedef veri modeli

```ts
type Exercise = {            // hareket kütüphanesi; kimlik isimden bağımsız
  id: string; name: string; muscle: string;
  equipment: 'machine' | 'cable' | 'dumbbell' | 'barbell' | 'bodyweight';
  increment: number;         // kg artış adımı, örn. 2.5
  archived: boolean;         // silmek yerine arşivle (H5)
};
type TemplateItem = {
  id: string; exerciseId: string; sets: number;
  repMin: number; repMax: number; targetRir?: string;
  restSec?: number; supersetGroup?: string; note?: string;
};
type Template = { id: string; name: string; color: string; items: TemplateItem[] };
type Gym = { id: string; name: string };

type Session = {
  id: string; date: string;  // YYYY-MM-DD, yerel saat
  templateId: string; gymId?: string;
  startedAt?: number; finishedAt?: number; note?: string;
  plan: TemplateItem[];      // o günkü programın kopyası; geçmiş değişmez
};
type SetLog = {
  id: string; sessionId: string; exerciseId: string; order: number;
  kg: number | null; reps: number | null; rir?: number;
  kind: 'warmup' | 'work' | 'drop'; done: boolean; doneAt?: number;
};
type CardioLog = { id: string; date: string; type: string; minutes: number; distanceKm?: number; avgHr?: number };
// Ayrıca: ScheduleItem, Pill (kendi id'siyle, H7), Check, Meal, Measurement, Settings
```

**Salon alanı neden var:** MacFit ile Akyurt'taki makinelerde aynı kg aynı yükü vermeyebilir. "Geçen sefer" değeri önce aynı salondan gelmeli.

---

## 3. Fazlar

### Faz 0: Güvenlik ağı

- [ ] `CLAUDE.md` ekle (içeriği bölüm 4'te)
- [ ] `tests/fixtures/` altına **uydurma** verili bir `spor_v3` yedeği koy; eski `workouts` biçimi için de bir örnek ekle
- [ ] Mevcut davranış için Playwright testi: set gir, ✓, sayfayı yenile, veri duruyor

**Bitti:** Test mevcut kodda geçiyor.

> `docs/PLAN.md` dosyasını oku. Yalnızca Faz 0'ı uygula. index.html'e dokunma. Bitince testleri çalıştır ve sonucu göster.

### Faz 1: Hata düzeltmeleri (mevcut tek dosyada)

- [ ] H1: İçe aktarmada eksik alanları varsayılanla tamamla, iç yapıyı doğrula. Üzerine yazmadan önce mevcut veriyi `spor_v3_backup` anahtarına al
- [ ] H2: Okunamayan kaydı `spor_v3_corrupt_<tarih>` olarak sakla, kurtarma ekranı göster
- [ ] H3: `saveData()` hatasını yakala, kalıcı uyarı ve "Dışa aktar" düğmesi göster
- [ ] H4: "Geri al" yalnızca yaptığı işlemi geri alsın
- [ ] H5: Programda olmayan ama kaydı bulunan hareketleri "Arşiv" başlığında göster; silerken adını sakla
- [ ] H6: Hareket adı değişince "Diğer günlerde de değiştir" seçeneği sun
- [ ] H7: Her takviyeye kendi `id` değerini ver, eski tikleri taşı
- [ ] H8: En ağır seti yalnızca tamamlanan setlerden hesapla
- [ ] H9: Sayı olmayan ve aralık dışı girişi reddet
- [ ] Eklenen seti silme
- [ ] Service worker: 2,5 saniyede yanıt gelmezse önbellekten aç
- [ ] 180/192/512 PNG ve maskable ikon, `apple-touch-icon`

**Bitti:** H1-H9'un her biri için önce kırılan, sonra geçen bir test var. Gerçek yedeğin bilgisayarda sorunsuz açılıyor.

> `docs/PLAN.md` Faz 1'i uygula. Her hata için önce hatayı gösteren testi yaz, kırıldığını göster, sonra düzelt. Her hata ayrı commit olsun. Yeni özellik ekleme.

### Faz 2: Altyapıya geçiş

Görünüm aynı kalır, altyapı değişir.

- [ ] Vite + TypeScript + Preact kurulumu, `base: '/fitness/'`
- [ ] Yapı: `src/domain` (saf hesaplar), `src/db`, `src/features/{workout,daily,food,progress,settings}`, `src/ui`
- [ ] `spor_v3` > IndexedDB migrasyonu. Eski kaydı **silme**, en az iki sürüm boyunca sakla
- [ ] Eski yedekler içe aktarılmaya devam etsin; yeni yedeklerde `schemaVersion` olsun
- [ ] Geçmiş kayıtlar `Session` + `SetLog` yapısına taşınsın. O günün planı bilinmiyorsa kayıtlı setlerden oluşturulsun
- [ ] Yazı tiplerini Google yerine repodan sun
- [ ] GitHub Actions: tip kontrolü > test > build > yayın
- [ ] `manifest.json` içindeki `id` ve `scope` aynı kalsın, yüklü uygulama bozulmasın

**Senin yapacağın:** GitHub'da Settings > Pages > Source ayarını "GitHub Actions" yap.

**Bitti:** Migrasyondan önce ve sonra kayıt, set ve ölçüm sayıları eşit. İkinci kez çalışınca kayıt çoğalmıyor. Uçak modunda açılıyor.

> `docs/PLAN.md` Faz 2 için önce plan modunda dosya yapısını ve migrasyon adımlarını yaz, onayımı bekle. Onaydan sonra önce migrasyonu ve testlerini yaz, arayüzü ekran ekran taşı.

### Faz 3: Antrenman modu

- [ ] **Başlat / Bitir:** süre, toplam set, toplam hacim ve yeni rekorları gösteren özet
- [ ] **Ekranı açık tut:** antrenman sürerken Screen Wake Lock; uygulamaya dönünce yeniden iste
- [ ] **Hızlı giriş:** kg için −/+ (hareketin artış adımı kadar), tekrar için −/+; büyük ✓ düğmesi
- [ ] **Hedef önerisi:** çift ilerleme kuralı (aşağıda)
- [ ] **Salon seçimi:** MacFit / Akyurt; "geçen sefer" önce aynı salondan, yoksa diğerinden ve etiketiyle
- [ ] **Hareket değiştir:** makine doluysa yalnızca o antrenman için alternatif seç veya sırayı değiştir
- [ ] **Süperset:** Hammer Curl + Reverse Barbell Curl şu an yalnızca not. İkisi de set olarak kaydedilsin, sayaç ikincisinden sonra başlasın
- [ ] Harekete özel dinlenme süresi. Sayaç yenilemeden sonra da sürsün; set geri alınınca dursun
- [ ] İsteğe bağlı RIR (0-3), ısınma seti ve hareket notu
- [ ] Cardio kaydı: tür, dakika, isteğe bağlı mesafe ve nabız; evdeki bisiklet için hızlı seçenek

**Çift ilerleme kuralı:**

```
Aynı hareketin aynı salondaki son antrenmanına bak (yalnızca tamamlanan çalışma setleri).
Bütün setler repMax'e ulaştıysa      > kg + increment, hedef repMin
Herhangi bir set repMin'in altındaysa > kg aynı, hedef repMin
Aksi halde                            > kg aynı, hedef önceki tekrar + 1
Üst üste 3 antrenmanda gelişme yoksa  > "Takıldı" işareti; kg'ı kendiliğinden düşürme
```

Öneri her zaman değiştirilebilir ve nedenini tek satırda yazar: "Geçen sefer 2×6 tamam, +2,5 kg".

**Bitti:** Önceki değerle aynı set 1 dokunuşta, farklı set en fazla 3 dokunuşta kaydediliyor. Antrenman ortasında uygulama kapatılıp açılınca kalınan yerden sürüyor. Öneri kuralının her dalı test edilmiş.

> `docs/PLAN.md` Faz 3'ü uygula. Önce `src/domain/progression.ts` ve testlerini yaz, sonra arayüze geç. Başlat/Bitir, hızlı giriş, öneri, salon, süperset ve cardio ayrı commit olsun. Her adımda 390×844 ekran görüntüsü al.

### Faz 4: İlerleme ve geçmiş

- [ ] Aylık takvim: geçmiş antrenmanları aç ve düzelt
- [ ] Hareket grafiği: en ağır set, tahmini 1RM (Epley: `kg × (1 + tekrar/30)`, yalnızca 12 tekrara kadar), hacim; 1 ay / 3 ay / tümü
- [ ] Kişisel rekorlar: ağırlık, aynı kiloda tekrar, tahmini 1RM
- [ ] Kas grubu başına haftalık çalışma seti
- [ ] Kilo grafiğinde 7 günlük ortalama ve haftalık değişim. Recomp hedefinde tek ölçümden çok kilo + bel + güç eğilimini yan yana göster
- [ ] Haftalık özet: tamamlanan antrenman, hacim farkı, yeni rekorlar, bel ve kilo değişimi
- [ ] Grafiklerde gün aralığını gerçek tarihe göre çiz; şu an noktalar eşit aralıklı
- [ ] CSV dışa aktarma

**Bitti:** Hesaplar bilinen örneklerle test edilmiş. Programı değiştirmek geçmiş bir antrenmanı değiştirmiyor.

> `docs/PLAN.md` Faz 4'ü uygula. Hesapları `src/domain/stats.ts` içinde saf fonksiyon olarak yaz ve test et, sonra ekranları yap.

### Faz 5: Tasarım ve kullanım kalitesi

- [ ] Renk, boşluk, yazı ve köşe değerlerini tek token dosyasında topla; satır içi stilleri kaldır
- [ ] Vurgu rengini sadeleştir: koyu zemin + tek vurgu (öneri: mat altın). Push/Pull/Legs renkleri yalnızca etiket ve grafikte
- [ ] Emoji ikonları tek bir SVG setiyle değiştir
- [ ] Dokunma alanları en az 44×44 px. Gün tipi rozeti şu an 29 px, "+ Set ekle" 37 px yüksekliğinde
- [ ] Bildirimleri alttaki kartın ve düğmelerin üstünü örtmeyecek yere taşı
- [ ] Tıklanan `div`'leri `button` yap; odak görünümü, ekran okuyucu etiketleri, `prefers-reduced-motion`
- [ ] Günlük ekranı için sabah (07:00) ve akşam antrenmanına ayrı zaman şablonu
- [ ] Ayarlar'da sıfırlama düğmelerini ayrı "Tehlikeli bölge"ye al; tüm veriyi silmeden önce yedek indir ve onay iste

**Bitti:** Lighthouse erişilebilirlik en az 95. 360, 390 ve 430 px genişlikte taşma yok.

> `docs/PLAN.md` Faz 5'i uygula. Önce Antrenman ekranı için 2 farklı tasarım yönünü ekran görüntüsüyle göster, seçimimi bekle, sonra diğer ekranlara yay.

### Faz 6: Yedekleme ve bildirim (isteğe bağlı)

İhtiyaç duyarsan yap; sırayla ilerle.

1. **Yedek hatırlatması:** 7 gündür yedek alınmadıysa uyar. Telefonda paylaşım menüsüyle Drive veya Dosyalar'a gönder. Sunucu gerekmez.
2. **Senkronizasyon:** Telefon ve bilgisayar aynı veriyi görsün. Supabase (giriş + satır bazlı erişim kuralı). Kayıtlara `updatedAt` ve `deletedAt` ekle; önce cihaza yaz, sonra gönder; çakışmada son yazan kazansın.
3. **Gerçek bildirim:** Uygulama kapalıyken hatırlatma için Web Push ve zamanlanmış bir sunucu görevi gerekir. iPhone'da uygulamanın ana ekrana eklenmiş olması da şart. Bu yapılana kadar arayüze "Yalnızca uygulama açıkken çalışır" notu koy.

**Dikkat:** Repo herkese açık. Gizli anahtarları asla commit etme. Ölçüm, ilaç ve takviye verisi yalnızca sana açık tablolarda dursun.

---

## 4. `CLAUDE.md` içeriği

```md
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
```

Faz 2'den sonra bu dosyaya `npm run dev`, `test` ve `build` komutlarını ekle.

## 5. Her yayından önce telefonda

- [ ] Yedek alındı
- [ ] Eski kayıtlar yerinde, sayıları aynı
- [ ] Uçak modunda açılıyor
- [ ] Set gir > uygulamayı kapat > aç: set duruyor
- [ ] Sayaç ekran kilitlenip açılınca doğru süreyi gösteriyor
- [ ] Yeni yedek dışa aktarılıp tekrar içe alınabiliyor

## 6. Şimdilik yapma

Sosyal özellikler, kalori veritabanı, yapay zekâ koçu, mağaza uygulaması ve çok kullanıcılı yapı. Hiçbiri salonda set kaydetmeyi hızlandırmıyor.
