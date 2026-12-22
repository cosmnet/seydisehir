# Seydişehir'de Yürüyüş

Konya Seydişehir'i tarayıcıda birinci şahıs gezdiren three.js projesi. Yürüyüş Seyit Harun Bulvarı'ndaki Ali Bilir Petrol'ün önünde başlar.

Bina yerleşimi, yollar ve arazi gerçek veriden gelir. Kat sayıları, cephe renkleri, fiyatlar ve dükkanların bir kısmı tahminidir. Resmî değildir; adı geçen kurum ve markalarla bağlantısı yoktur.

## Çalıştırma

```bash
npm install
npm run dev
```

Kontroller: WASD yürü, Shift koş, Space zıpla, M harita, T gündüz/günbatımı/gece, V drone, H arayüzü gizle. Zayıf ekran kartı için adresin sonuna `?q=low` ekle.

## Veri ve lisanslar

- Harita: © OpenStreetMap katkıcıları, ODbL
- Bina izleri: Microsoft Global ML Building Footprints, ODbL
- `public/data/city.json` bu iki kaynaktan türetilmiştir ve ODbL ile paylaşılır
- Uydu: Sentinel-2 cloudless, https://s2maps.eu, EOX IT Services GmbH (değiştirilmiş Copernicus Sentinel verisi 2016-2017), CC BY 4.0
- Yükselti: Mapzen Terrain Tiles (AWS Open Data)
- Dokular ve HDRI: Poly Haven, CC0
