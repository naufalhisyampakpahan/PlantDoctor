# PlantDoctor: Kompleks Susu (v0.3.0)

Prototipe simulator operator orang pertama, berbahasa Indonesia dan berjalan offline. Ini proyek terpisah dari eksperimen Python dan demo Jaga Shift di akar repositori.

| Menu | Isi |
|---|---|
| **Mulai shift** | Orientasi penukar panas: ukur secara lokal, cek bukti, tindak, lalu serahkan shift. |
| **Kompleks susu · Shift 01** | Pengemas macet. Atur umpan dan rute, lindungi ruang buffer, pulihkan alat, dan putuskan nasib lot. |
| **Kompleks susu · Shift 02** | Ambil dan uji bukti lot, siapkan pengiriman di gudang dingin, dan bagi kapasitas pendingin antara proses dan gudang. |

WASD berjalan, klik lantai 3D untuk mengunci mouse, **E** memakai alat yang dibidik, **Esc** melepas mouse atau menutup panel, **P** menjeda dari lantai. Menu Pengaturan menyediakan mode Ringan dan tes bunyi. Buka ulang aplikasi untuk berganti skenario.

## Build dari source

Dari folder ini, dengan Node.js yang mendukung npm/esbuild dan WebGL 2:

```sh
npm ci
npm test
npm run build
python -m http.server 8130 --bind 127.0.0.1 --directory dist
```

Buka `http://127.0.0.1:8130/?desktop=1` untuk mencoba tampilan desktop lewat Chromium. Saat runtime game tidak perlu internet. `dist/game.js` adalah hasil build, bukan sumber yang diedit.

### Paket Windows x64

Setelah `npm run build`, jalankan `bash desktop/build-win64.sh` dari lingkungan yang punya Bash, curl, zip/unzip, sha256sum, dan file. Skrip mengunduh Electron 45.6.1 dari rilis resminya bila belum tersimpan, memeriksa checksum, lalu menghasilkan ZIP Windows. Ekstrak ZIP utuh dan jalankan `PlantDoctor.exe`. Prototipe tidak ditandatangani. Source di GitHub tidak menyertakan Electron atau EXE.

## Uji dan audit

- `npm test` menjalankan 34 unit test model, neraca, mutu, sambungan pipa, dan perilaku audio.
- Untuk tes Chromium opsional, jalankan server lokal di atas, lalu `npm install --no-save --package-lock=false playwright` dan `npx playwright install chromium`. Dari folder proyek jalankan `node qa/dairy-smoke.cjs`, `node qa/dairy-services-smoke.cjs`, serta `node qa/menu-smoke.cjs`. Screenshot hasil uji masuk ke `qa-output/`.
- Checklist: [Shift 01](docs/audit-shift-01.txt), [Shift 02](docs/audit-shift-02.txt). Keterdengaran audio dan FPS pada perangkat Windows belum diverifikasi.

## Aset dan batas model

Aset GLB asli tersedia untuk build; [skrip Blender dan referensi bentuk](art/REFERENCES.md) menjelaskan cara regenerasinya. [Acuan visual Kompleks Susu](docs/dairy-visual-sources.md) tidak mendistribusikan aset vendor.

Bahan, bukti mutu, pembagian dingin, dan indeks paparan adalah simulasi sintetis. Bukan standar mutu pangan, SOP, atau alat kendali pabrik. Versi ini tidak menambah simulasi mikrobiologi, CIP/limbah, atau simpan antar-sesi.
