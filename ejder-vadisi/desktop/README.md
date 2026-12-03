# Ejder Vadisi · Mac uygulaması

Oyunu tarayıcı yerine kendi penceresinde, Mac'in GPU'suyla tam güçte çalıştıran masaüstü uygulaması (Electron).

## Mac'te çalıştırma

1. Node.js kur (ücretsiz): https://nodejs.org → "LTS" sürümü.
2. Terminal'de bu klasöre gel ve şunları yaz:

   ```
   npm install
   npm start
   ```

   Oyun kendi penceresinde açılır. Tam ekran: `Ctrl+Cmd+F`.

## Uygulama dosyası (.app) üretme

```
npm run mac
```

`dist/mac-universal/Ejder Vadisi.app` oluşur (Apple Silicon + Intel). Uygulamalar klasörüne sürükleyebilirsin.
Apple'a ücretli imzalatılmadığı için ilk açılışta macOS uyarı verir:
**Sistem Ayarları → Gizlilik ve Güvenlik → "Yine de Aç"**.
