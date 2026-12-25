# Faz 2: Altyapı geçişi, dosya yapısı ve migrasyon

## Dosya yapısı

```
index.html                 Vite girişi (yalnızca kabuk)
public/                    manifest.json, ikonlar (yol ve içerik aynı)
src/
  main.tsx                 başlatma: DB aç > migrasyon > arayüz
  domain/                  saf fonksiyonlar, DOM ve DB bilmez
    dates.ts               yerel tarih (YYYY-MM-DD), hafta, biçimleme
    parse.ts               num, numIn, tekrar aralığı ayrıştırma
    types.ts               veri modeli (PLAN.md bölüm 2)
    legacy.ts              spor_v3 doğrulama + normalizasyon (Faz 1'deki mantık)
    convert.ts             spor_v3 > v4 kayıtları (Session/SetLog/Exercise...)
    exercise-meta.ts       addan kas grubu / ekipman / artış tahmini
  db/
    db.ts                  Dexie şeması (sürümlü)
    store.ts               bellekteki durum + kayıt bazlı yazma + hata bayrağı
    migrate.ts             localStorage > IndexedDB (tek sefer, idempotent)
    backup.ts              dışa/içe aktarma (v4 ve eski spor_v3)
  features/
    workout/  daily/  food/  progress/  settings/  edit/
  ui/                      Sheet, Toast, ortak bileşenler, styles.css
tests/
  unit/                    Vitest: domain + migrasyon (fake-indexeddb)
  e2e/                     Playwright: Faz 0/1 testleri yeni altyapıda
```

## Migrasyon adımları

1. Uygulama açılınca IndexedDB `spor` veritabanı açılır.
2. `meta.migratedFromV3` yoksa ve localStorage'da `spor_v3` varsa:
   1. Kayıt okunamıyorsa Faz 1'deki kurtarma ekranı (H2) gösterilir, hiçbir şey yazılmaz.
   2. Ham kayıt `meta.v3Raw` olarak IndexedDB'ye de kopyalanır.
   3. `legacy.ts` ile eski biçimler (`workouts`, sıra numaralı tikler) taşınır.
   4. `convert.ts` ile kayıtlar üretilir. Kimlikler deterministiktir
      (`s_<tarih>`, `<oturum>_<eskiId>_<sıra>`, adın normalize hâlinden egzersiz kimliği).
      İkinci çalıştırma aynı kayıtları üretir, çoğalma olmaz.
   5. Tek bir transaction içinde yazılır, ardından `meta.migratedFromV3 = { at, counts }`.
3. `spor_v3` **silinmez**. En az iki sürüm boyunca kalır.
4. Geçmiş günler için `Session.plan`: o gün kaydı olan hareketler, o anki programda
   bulunuyorsa oradan kopyalanır; yoksa kayıtlı set sayısından oluşturulur.
5. Aynı adlı hareketler (Push ve Legs'teki Lateral Raise) tek `Exercise` kaydına bağlanır.
   Silinmiş (arşiv) ve adı bilinmeyen hareketler `archived: true` olur.

## Yedek biçimi

```json
{ "app": "spor", "schemaVersion": 4, "exportedAt": "...", "data": { "exercises": [], "...": [] } }
```

İçe aktarma, `schemaVersion` yoksa dosyayı eski `spor_v3` olarak görür ve aynı dönüşümden geçirir.
Üzerine yazmadan önce mevcut veri `meta.preImportBackup` içine alınır.

## Doğrulama

- Birim testi: migrasyon öncesi/sonrası kayıt (gün), set ve ölçüm sayıları eşit; ikinci çalıştırma sayıları değiştirmiyor.
- E2E: Faz 0 ve Faz 1 testleri aynı seçicilerle yeni arayüzde geçiyor; uçak modunda açılıyor.
