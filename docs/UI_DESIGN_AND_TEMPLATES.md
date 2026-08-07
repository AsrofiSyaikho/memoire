# UI Design & Templates — Memoire

## Tema: Memphis / Retro Pop

Vibe akhir 80an–90an: bentuk geometris playful, warna cerah kontras, aksen squiggle/confetti. Kesan ceria dan energik — cocok untuk pengalaman photobooth yang fun, bukan formal.

## Palet warna (draft)

| Nama | Hex | Peran |
|---|---|---|
| Pink pop | `#FF6EC7` | Aksen utama / CTA |
| Teal cerah | `#00D2C6` | Aksen sekunder |
| Kuning matahari | `#FFD23F` | Highlight / badge |
| Ungu berani | `#6B4EFF` | Aksen tersier / elemen dekoratif |
| Krem lembut | `#FAF7F0` | Background utama |
| Hitam tinta | `#1A1A1A` | Teks utama |

Catatan: ini draft awal, bisa disesuaikan lagi begitu masuk tahap desain visual detail (mockup high-fidelity).

## Tipografi (arah, belum final)

- **Display/heading**: font geometris tebal dan agak bulat (kandidat: Baloo 2, Fredoka, Poppins ExtraBold) — dipakai terbatas untuk judul layar & tombol besar.
- **Body**: font sans-serif netral yang tetap mudah dibaca (kandidat: Inter, Work Sans) — dipakai untuk instruksi, label, teks kecil.
- Hindari pemakaian font display di teks panjang — bisa bikin sulit dibaca.

## Motif & elemen dekoratif

- Bentuk geometris sederhana: lingkaran, segitiga, zigzag, confetti kecil sebagai aksen di background/border.
- Border tombol/card boleh sedikit tebal dan playful (tidak sekeras neobrutalism, tapi tetap terasa "hidup").
- Animasi ringan untuk transisi (misal confetti muncul saat capture berhasil) — pakai secukupnya, jangan berlebihan.

## Daftar layar (screen templates)

> **Catatan penomoran**: layar 1, 2, 2.5, dan 4–8 di bawah adalah halaman/route penuh (URL berubah). Layar 3 ("Pilih sumber") **bukan** halaman/route terpisah — dia tampil sebagai popup/modal di atas layar 2.5, URL tetap di layar 2.5 selama popup terbuka. Layar 6.5 (baru, "Tambah stiker/emoji") juga halaman penuh terpisah, diakses opsional dari layar 6. Penomoran tetap dipertahankan untuk kejelasan urutan alur, bukan berarti tiap nomor = 1 route/URL. Lihat `FLOW.md` & `checkpoint.md` untuk detail keputusan ini.

1. **Home**
   - Landing page statis: branding Memoire + satu CTA besar "Ayo mulai!". Tidak lagi berisi pilihan sumber kamera (lihat layar 3).
2. **Pilih template photostrip**
   - Grid 3 kartu template (MVP): Vertikal 3 Foto, Vertikal 4 Foto, Grid 2x2.
   - Tiap kartu menampilkan thumbnail preview layout (posisi & jumlah slot) dan info jumlah slot foto — thumbnail **tidak** lagi menampilkan gaya bingkai (border dipilih terpisah di layar 2.5).
   - Kartu yang dipilih diberi highlight aksen warna (misal border Pink pop) supaya jelas mana yang aktif.
   - Dipilih **sebelum** sumber kamera/galeri (urutan flip dari versi dokumen sebelumnya — lihat `FLOW.md`).
   - Tombol "Lanjut →" di bagian bawah membawa ke **layar 2.5** (halaman penuh, bukan popup) — lihat layar 2.5.
2.5. **Kustomisasi border** *(direvisi — sebelumnya "Kustomisasi border & stiker/emoji"; panel stiker/emoji dipindah ke layar 6.5, halaman penuh, route `/customize`)*
   - **Border sekarang berlaku per-foto (per-slot), bukan 1 garis pinggir di keliling seluruh strip.** Satu border style = satu bentuk (shape) yang dipakai untuk memotong/mask foto ke bentuk itu SEKALIGUS menggambar garis bingkai di tepi bentuk yang sama.
   - **Kanvas preview** di bagian atas: menampilkan layout slot template yang dipilih, dengan tiap slot placeholder sudah dipotong ke bentuk border style yang sedang aktif — semua digambar sebagai SVG (bukan aset gambar statis), supaya tampilannya selalu identik dengan hasil render final di backend.
   - **Panel pilih border style**: baris kartu/thumbnail kecil di bawah kanvas, tiap kartu satu gaya border, thumbnail-nya nunjukin contoh 1 foto placeholder yang udah dipotong ke bentuk itu. Kartu yang aktif diberi highlight aksen warna (pola sama seperti kartu template di layar 2). Daftar border style **bersifat global** (tidak lagi difilter per frame seperti versi sebelumnya — lihat "Border style" di bawah untuk alasannya). Satu border otomatis aktif sebagai default begitu layar ini dibuka.
   - Tombol "Lanjut →" di bagian bawah membuka **popup layar 3** di atas layar ini (bukan pindah halaman) — lihat layar 3.
3. **Pilih sumber: Kamera atau Galeri** *(popup/modal di atas layar 2.5, bukan halaman terpisah — lihat catatan penomoran di atas)*
   - Muncul sebagai **modal di tengah layar**, dengan **backdrop blur** (bukan dim solid biasa) menutupi layar 2 di belakangnya.
   - Bisa ditutup lewat tombol close (✕) di pojok modal, klik area backdrop di luar modal, atau tombol Escape — kalau ditutup, kembali ke layar 2 dengan pilihan template tetap tersimpan.
   - 2 kartu besar di dalam modal: **Kamera** (mencakup webcam, DSLR-via-capture-card, OBS Virtual Camera — semua device video yang terbaca `getUserMedia`) dan **Galeri** (upload file).
   - Kartu Kamera **dirancang** untuk menampilkan info collapsible untuk tips setup (capture card: kabel HDMI, mode clean HDMI, dummy battery; OBS: pastikan Virtual Camera sudah di-Start) — bukan pilihan kategori terpisah seperti sebelumnya.
     - **Catatan status implementasi**: tips collapsible ini **sengaja dinonaktifkan** (dikomentari) di kode yang berjalan saat ini, atas keputusan user. Kartu Kamera saat ini cuma menampilkan deskripsi singkat ("Menggunakan kamera yang kamu inginkan melalui browser kamu.") tanpa expander tips. Spesifikasi di atas tetap jadi acuan desain kalau tips ini diaktifkan lagi nanti — komponen `CameraSourceCard` masih generic dan mendukung prop `tips`. Detail di `checkpoint.md` Modul F3.1.
   - Begitu salah satu kartu dipilih dan `POST /sessions` sukses, modal tertutup otomatis dan frontend baru berpindah ke layar 4 (live preview).
4. **Live preview** *(khusus Kamera)*
   - Area preview di tengah **di-mask real-time ke bentuk border style** yang dipilih di layar 2.5 (pakai CSS `clip-path`, path SVG yang sama dengan render final) — bukan lagi overlay garis "vibe-check" seperti versi sebelumnya. Area preview mengikuti aspect-ratio slot foto asli dari template, bukan kotak generik 4:3.
   - Tombol capture besar & jelas, tombol ganti device kamera di pojok.
   - Indikator kecil menunjukkan template yang dipilih (nama + slot ke berapa yang akan diambil).
5. **Countdown**
   - Overlay angka besar dengan animasi playful (bounce/scale), di atas video yang tetap ter-mask ke bentuk border style (sama seperti layar 4).
   - Indikator "slot X dari Y" tetap terlihat selama countdown & capture, untuk template dengan lebih dari satu slot.
6. **Review hasil — "foto selesai"**
   - Foto/photostrip hasil composite besar di tengah — tiap foto sudah di-mask ke border style dan digambar garis bingkai di tepinya (di-render backend, permanen) — tombol "Ambil ulang" di sebelah dua tombol aksi simpan.
   - **Dua tombol independen** (boleh diklik keduanya): "Simpan ke Google Drive" (badge status pending/sukses/gagal) dan "Download Hasil" (unduh langsung ke device user). Layar "Simpan & upload" yang dulu terpisah sekarang menyatu di sini.
   - "Ambil ulang" membawa border style yang sama ke sesi baru (tidak balik ke layar 2.5).
   - **Tombol baru, opsional: "+ Tambah stiker/emoji"** — membawa ke layar 6.5. Sepenuhnya opsional.
6.5. **[Baru, opsional] Tambah stiker/emoji** *(halaman penuh, mis. route `/decorate` — dipindah dari layar 2.5 versi sebelumnya)*
   - **Kanvas menampilkan hasil foto dari layar 6 sebagai latar belakang** — bukan kanvas kosong/placeholder, karena stiker/emoji ditempel setelah tahu komposisi foto sebenarnya.
   - **Panel stiker & emoji**: kotak di bawah kanvas, dua bagian — set stiker default bertema Memphis (bintang, hati, kilau/confetti, dsb, senada dengan motif dekoratif yang sudah didefinisikan di bagian "Motif & elemen dekoratif") dan grid emoji kurasi (~20–30 emoji populer). Tap salah satu ikon langsung menempelkannya ke tengah kanvas.
   - **Edit stiker terpilih**: tap sekali pada stiker yang sudah ditempel di kanvas untuk memilihnya — muncul bounding box dengan handle bulat kecil di sudut (drag = resize, jarak dari titik tengah jadi faktor skala) dan handle di atas box (drag = rotate, sudut dihitung dari posisi pointer relatif ke titik tengah), plus badge kecil "✕" di pojok box untuk hapus.
   - Tombol **"Terapkan"** mengirim decorations ke backend, generate ulang photostrip final, lalu kembali ke layar 6 dengan hasil ter-update.
7. **Pilih frame & filter**
   - Slider/preset filter (frame/border sudah diatur di layar 2.5, jadi di layar ini fokus ke filter warna/brightness/contrast saja), preview real-time di tengah.
   - Catatan: posisi langkah ini di step-by-step `FLOW.md` belum eksplisit didefinisikan (kemungkinan inline saat proses capture/review) — perlu diperjelas saat implementasi modul filter di frontend.
8. **Selesai**
   - Ucapan penutup + preview photostrip final + tombol "Ambil foto lagi" dan "Selesai".

## Template photostrip (MVP)

3 template disiapkan untuk MVP — template menentukan **jumlah slot & susunan layout saja**. Gaya visual border/bingkai **tidak lagi melekat tetap per template** (keputusan awal ini sudah di-supersede — lihat section "Border style" di bawah & riwayat keputusan di `PRD.md`):

| Template | Layout | Jumlah slot |
|---|---|---|
| Vertikal 3 Foto | Strip vertikal, 3 foto ditumpuk ke bawah | 3 |
| Vertikal 4 Foto | Strip vertikal, 4 foto ditumpuk ke bawah | 4 |
| Grid 2x2 | 4 foto disusun grid 2 kolom x 2 baris | 4 |

Catatan pengembangan lanjutan (di luar MVP, bukan prioritas sekarang): developer bisa menambah template baru lewat data tanpa ubah kode; ke depannya user bisa custom jumlah slot & layout sendiri.

## Border style *(direvisi — layar 2.5, sekarang per-slot bukan per-canvas)*

Border digenerate sebagai **SVG parametrik di kode** dalam koordinat ternormalisasi (0–1), bukan aset PNG statis (aset `assets/frames/` sampai sekarang masih kosong, jadi pendekatan ini menghindari ketergantungan ke aset desain dari luar sekaligus menjamin preview di layar edit, live preview kamera, dan hasil final semuanya identik bentuknya). Satu border style = satu bentuk (shape) yang dipakai untuk **mask foto ke bentuk itu** sekaligus **menggambar garis bingkai di tepi bentuk yang sama** — diterapkan berulang ke tiap slot template, bukan 1x ke seluruh canvas seperti versi sebelumnya.

Karena bentuk shape sekarang diterapkan seragam per-slot (bukan tergantung proporsi keseluruhan canvas), **daftar border style bersifat global** — tidak lagi dikelompokkan per kombinasi `layout_type`+`slot_count` seperti versi sebelumnya (itu jadi tidak relevan sejak border pindah dari level-canvas ke level-slot).

Arah bentuk yang bisa dieksplorasi (bebas dikembangkan lebih lanjut saat implementasi, tetap dalam palet & vibe Memphis/Retro Pop yang sudah ditetapkan, **desain original** — bukan reproduksi border dari produk/brand lain):
- Rounded classic — kotak dengan sudut membulat sederhana, opsi paling aman/netral
- Blob organik — bentuk lengkung asimetris, kesan playful & lembut
- Scalloped arch — bagian bawah rata, bagian atas melengkung/scalloped
- Polaroid strip — persegi dengan margin bawah lebih tebal, gaya polaroid klasik

Area di luar bentuk shape (kalau shape tidak mengisi penuh kotak slot, mis. bentuk organik/blob) untuk sekarang diisi warna solid krem/putih. Arah pengembangan lanjutan: background/pattern bertema per border style (lihat "Arah pengembangan lanjutan" di `PRD.md`) — di luar cakupan MVP saat ini.

## Stiker & emoji *(direvisi — dipindah ke layar 6.5, SETELAH foto selesai)*

- **Set stiker default**: ikon SVG original bertema Memphis, senada dengan motif dekoratif yang sudah ada (lihat "Motif & elemen dekoratif" di atas) — bintang, hati, kilau/confetti, dan beberapa bentuk playful lain.
- **Emoji**: grid kurasi ~20–30 emoji populer, hardcoded di kode (bukan fetch dari API/library emoji picker eksternal).
- Kedua jenis item ini ditempel & diedit (posisi/ukuran/rotasi lewat handle di kanvas) dengan cara yang sama — cuma sekarang di layar 6.5 (setelah foto jadi), bukan layar 2.5 (sebelum capture) seperti rencana awal.

## Aset yang perlu disiapkan nanti

- Thumbnail preview tiap template untuk ditampilkan di layar "Pilih template photostrip".
- Ikon kustom atau set ikon playful yang senada (bisa mulai dari Tabler icons lalu di-style ulang bila perlu) — dipakai juga sebagai basis set stiker default di layar 2.5.
- Preset filter warna (misalnya: "Pop", "Pastel", "Bold", "Klasik").

> Catatan: kebutuhan aset frame/overlay PNG per template (item lama di daftar ini) sudah tidak berlaku — border sekarang di-generate sebagai SVG di kode, lihat section "Border style" di atas.

## Prinsip desain yang dipegang

- Satu elemen "signature" yang playful jadi ciri khas (misalnya animasi confetti saat capture berhasil), sisanya tetap rapi supaya tidak berantakan.
- Kontras warna tetap dijaga agar teks & tombol tetap mudah dibaca meski palet ceria.
- Konsisten: tombol yang bertuliskan "Ambil ulang" selalu melakukan aksi yang sama di semua layar.