# Seydişehir'de Yürüyüş

Konya Seydişehir'i tarayıcıda birinci şahıs gezdiren three.js projesi. Seyit Harun Bulvarı'ndaki Ali Bilir Petrol'ün önünden yürüyerek ya da arabayla başlanır.

Bina yerleşimi, yollar ve arazi gerçek veriden gelir. Kat sayıları, cephe renkleri, fiyatlar ve dükkanların bir kısmı tahminidir. Resmî değildir; adı geçen kurum ve markalarla bağlantısı yoktur.

## Çalıştırma

```bash
npm install
npm run dev
```

Araba: W/S gaz ve fren, A/D direksiyon, Space el freni, C kamera, R düzelt, F bin/in, X araç değiştir, Y hava, G tur, N korna. Gamepad da çalışır.

Yürüyüş: WASD yürü, Shift koş, Space zıpla, M harita, T saat, V drone, H arayüzü gizle. Zayıf ekran kartı için adresin sonuna `?q=low` ekle.

## Veri ve lisanslar

- Harita: © OpenStreetMap katkıcıları, ODbL
- Bina izleri: Microsoft Global ML Building Footprints, ODbL
- `public/data/city.json` bu iki kaynaktan türetilmiştir ve ODbL ile paylaşılır
- Uydu: Sentinel-2 cloudless, https://s2maps.eu, EOX IT Services GmbH (değiştirilmiş Copernicus Sentinel verisi 2016-2017), CC BY 4.0
- Yükselti: Mapzen Terrain Tiles (AWS Open Data)
- Spor araba: [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), © Darmstadt Graphics Group GmbH, model: Eric Chadwick, CC BY 4.0. Ölçek, malzeme ve plaka değiştirildi, logolar kaldırıldı.
- Dokular ve HDRI: Poly Haven, CC0
