# PRD — Memoire

## Ringkasan

Memoire adalah software photobooth yang dijalankan **secara lokal di Windows**, untuk kebutuhan personal (bukan kiosk publik, bukan komersial saat ini). Software menangkap foto dari beberapa sumber kamera, memprosesnya (filter/frame), lalu menyimpan hasilnya secara lokal dan mengunggahnya ke Google Drive pribadi milik pengguna.

## Latar belakang & tujuan

- Pengguna ingin punya "photobooth pribadi" di rumah/event kecil tanpa bergantung software komersial (dslrBooth, dsb).
- Prioritas: pengalaman capture yang menyenangkan (tema Memphis/retro pop), dukungan multi-sumber kamera, dan otomatisasi penyimpanan ke Google Drive.

## Target pengguna

- Pemilik software sendiri (single-user, dijalankan di laptop/PC Windows pribadi).
- Tidak ada kebutuhan multi-tenant, akun banyak pengguna, atau mode publik untuk saat ini.

## Fitur inti (MVP)

1. **Pemilihan sumber kamera** (2 pilihan, bisa ganti kapan saja sebelum live preview):
   - **Kamera** — mencakup webcam bawaan/USB, DSLR/mirrorless via HDMI capture card, maupun software capture seperti OBS Virtual Camera. Ketiganya sama persis dari sudut pandang kode: device video apapun yang terdaftar di `getUserMedia`, dipilih user dari daftar device browser. Tidak ada lagi pembedaan kategori "DSLR" vs "Webcam" di UI — device fisik apa yang dipakai murni soal apa yang user sambungkan sebelum masuk ke layar ini.
   - **Galeri** — upload gambar dari file lokal.
   - **Keputusan arsitektur**: karena ketiga jenis sumber video (webcam, capture card, virtual camera) identik secara teknis, `source` yang disimpan ke database tetap pakai nilai `webcam` untuk semuanya (metadata riwayat saja, bukan penentu jalur kode). Layar Kamera **dirancang** untuk menampilkan tips setup yang relevan (capture card: cek kabel HDMI, mode clean HDMI, dummy battery; OBS: pastikan Virtual Camera sudah di-Start) sebagai info collapsible, bukan pilihan kategori terpisah.
     - **Catatan status implementasi**: tips collapsible ini **sengaja dinonaktifkan** (dikomentari) di kode yang berjalan saat ini, atas keputusan user — deskripsi kartu Kamera disederhanakan tanpa tips setup. Spesifikasi di atas tetap jadi acuan desain kalau tips ini diaktifkan lagi nanti. Detail di `checkpoint.md` Modul F3.1.
   - **Presentasi UI (update)**: pemilihan sumber ditampilkan sebagai **popup/modal** yang muncul di atas layar pilih template, bukan halaman/route penuh yang terpisah. Lihat "Riwayat keputusan penting" di bawah dan `FLOW.md`/`UI_DESIGN_AND_TEMPLATES.md` untuk detail.
2. **Pemilihan template photostrip**
   - User memilih template **sebelum** memilih sumber kamera/galeri (lihat urutan flow terbaru di `FLOW.md`).
   - 3 template tersedia di MVP: **Vertikal 3 Foto**, **Vertikal 4 Foto**, **Grid 2x2**.
   - Template menentukan jumlah slot foto yang perlu di-capture & susunan layout (posisi tiap slot). Gaya visual frame/border sekarang **bukan** lagi melekat tetap per template — lihat fitur 2.1 (Kustomisasi border & stiker) di bawah, ini update dari keputusan awal "satu frame penuh melekat per template".
   - Template disimpan di tabel `templates` (SQLite) agar bisa ditambah di kemudian hari tanpa mengubah kode inti (lihat `ARCHITECTURE.md`).
2.1. **Kustomisasi border per-foto** *(revisi — lihat "Riwayat keputusan penting")*
   - Tampil sebagai halaman tersendiri (`/customize`) setelah pilih template, **sebelum** pilih sumber kamera/galeri. Halaman ini sekarang **cuma soal border** — stiker/emoji dipindah ke fitur 2.2 (setelah foto selesai).
   - **Border sekarang berlaku per-foto (per-slot), bukan 1 garis pinggir di keliling seluruh strip.** Tiap border style adalah satu bentuk (shape) — bisa kotak membulat sederhana, bentuk organik/blob, lengkung, dst — yang dipakai untuk (a) memotong/mask foto ke bentuk itu dan (b) menggambar garis bingkai di sepanjang tepi bentuk yang sama. Bentuk yang sama diulang di setiap slot template (3 foto vertikal = 3x bentuk yang sama, dst).
   - Karena border sekarang berlaku seragam ke tiap slot apa pun bentuk keseluruhan template-nya, **daftar border style bersifat global** — tidak lagi difilter per kombinasi `layout_type`+`slot_count` seperti rencana awal (itu sudah tidak relevan sejak border pindah dari level-canvas ke level-slot).
   - Border digenerate sebagai **SVG generatif berbasis path ternormalisasi (0–1)**, bukan aset PNG statis — path yang sama dipakai baik untuk preview di layar edit, untuk masking live video (lihat fitur 3), maupun untuk render final di backend, supaya ketiganya identik bentuknya.
   - Ada 1 border default yang otomatis terpilih supaya user bisa langsung lanjut tanpa wajib memilih dulu.
   - **Background di area luar bentuk shape** (misal shape blob yang tidak mengisi penuh kotak slot persegi) untuk sekarang pakai warna solid sederhana (krem/putih) — didesain supaya nanti bisa dikembangkan jadi pattern/tema per border style tanpa rombak arsitektur (di luar cakupan MVP saat ini, lihat "Arah pengembangan lanjutan").
   - **Retake**: kalau user klik "Ambil ulang" di layar review, border style yang sudah dipilih otomatis terbawa ke sesi baru (user tidak diarahkan balik ke layar kustomisasi).
   - Detail arsitektur/implementasi lengkap ada di `ARCHITECTURE.md` dan `checkpoint.md`.
2.2. **Tambah stiker/emoji** *(baru — dipindah ke SETELAH foto selesai, lihat "Riwayat keputusan penting")*
   - Muncul **setelah** proses capture & composite selesai (foto sudah jadi, border per-slot sudah "dibakar" ke gambar) — bukan lagi sebelum capture seperti rencana F9 awal.
   - Di layar review hasil foto, ada tombol opsional **"+ Tambah stiker/emoji"**. Kalau diklik, user masuk ke layar edit dengan **hasil foto asli sebagai latar belakang kanvas** (bukan lagi kanvas kosong/placeholder), lalu tempel stiker default (ikon SVG bertema Memphis) atau emoji (grid kurasi ~20–30, hardcoded, tanpa fetch API), atur posisi/ukuran/rotasi lewat **handle di kanvas** (drag pindah, handle rotate & resize), dan hapus lewat tombol kecil di pojok bounding box.
   - Posisi/ukuran/rotasi tiap item disimpan sebagai angka relatif (0–1 terhadap kanvas), sama seperti rencana F9 awal.
   - Klik "Terapkan" memicu backend nge-generate ulang photostrip final (foto + border + stiker/emoji sekaligus dalam satu proses composite, bukan ditempel manual di atas gambar jadi) — hasil terbaru langsung kelihatan begitu balik ke layar review.
   - Fitur ini **sepenuhnya opsional** — user boleh langsung ke layar "Selesai" tanpa pernah menyentuh tambah stiker/emoji.
   - Detail arsitektur/implementasi lengkap ada di `ARCHITECTURE.md` dan `checkpoint.md`.
3. **Live preview & capture**
   - Preview real-time dari sumber **Kamera** (device manapun — webcam, capture card, atau virtual camera) lewat `getUserMedia` langsung di browser (tidak ada backend/WebSocket terlibat untuk live preview).
   - **Video preview di-mask real-time ke bentuk border style yang dipilih di layar Customize** (lihat fitur 2.1) — bukan cuma indikator/overlay garis, tapi video-nya beneran dipotong ke bentuk itu (pakai CSS `clip-path`, path SVG yang sama dengan yang dipakai render final). Kotak preview kamera mengikuti aspect-ratio slot foto asli dari template (bukan kotak generik 4:3 seperti sebelumnya), supaya masking-nya proporsional.
   - Countdown sebelum capture (khusus sumber Kamera), pilihan **3 detik** atau **5 detik**
   - Capture berulang otomatis sesuai jumlah slot yang dibutuhkan template yang dipilih, dengan indikator "slot ke berapa"
   - Frame mentah yang dikirim ke backend saat capture **tetap foto utuh tanpa masking** — masking cuma efek visual di preview browser; backend yang melakukan masking sesungguhnya (permanen) saat proses composite.
4. **Review & retake**
   - Lihat hasil capture (foto sudah di-mask ke border style per-slot), opsi ambil ulang sebelum lanjut
   - Tombol opsional **"+ Tambah stiker/emoji"** — lihat fitur 2.2
5. **Image processing**
   - Terapkan filter dasar (brightness, contrast, preset warna) via `sharp`
   - Tiap foto di-mask ke bentuk border style yang dipilih (lihat fitur 2.1), lalu digambar garis bingkai di sepanjang tepi bentuk yang sama
   - Composite semua foto (yang sudah di-mask) ke satu photostrip final sesuai layout template
   - Kalau ada stiker/emoji (fitur 2.2), di-composite di atas dalam proses yang sama
6. **Penyimpanan**
   - Simpan metadata sesi (waktu, sumber kamera, template dipakai, filter dipakai) di SQLite lokal
   - Photostrip final selalu tersimpan otomatis ke folder lokal server (bagian dari proses composite, tidak butuh aksi user)
   - Di layar review, user punya **dua aksi independen** (boleh keduanya, tidak saling meniadakan):
     - **Simpan ke Google Drive** — upload ke folder tertentu di Google Drive pribadi (OAuth2, akun sendiri), status ditampilkan jelas (sukses/gagal)
     - **Download Hasil** — unduh file photostrip final langsung ke device user lewat browser
7. **Riwayat sesi**
   - Lihat daftar foto yang sudah diambil dalam sesi berjalan (galeri sementara di UI)

## Di luar cakupan (untuk saat ini)

- Mode kiosk publik / multi-device
- QR code untuk akses publik / komersial
- Sistem printer terintegrasi (dipertimbangkan sebagai fitur lanjutan, bukan MVP)
- Multi-user / auth kompleks
- Dukungan Linux/macOS (fokus Windows dulu)
- **Kontrol kamera jarak jauh dari software** (ISO, aperture, shutter speed, dsb) — sengaja tidak dibutuhkan karena pendekatan HDMI capture card cuma memberi feed video, bukan channel kontrol balik ke kamera. Pengaturan kamera (exposure, fokus, dll) dilakukan manual langsung di kamera sebelum sesi mulai.

## Kriteria sukses MVP

- Bisa capture dari kedua sumber (Kamera — webcam/capture card/virtual camera, dan Galeri/upload) tanpa crash
- Bisa memilih salah satu dari 3 template photostrip (Vertikal 3 Foto, Vertikal 4 Foto, Grid 2x2) dan hasil composite sesuai layout & jumlah slot template tersebut
- Bisa apply minimal 1 frame + 1 filter ke hasil capture
- Hasil akhir (photostrip lengkap) tersimpan otomatis ke lokal, **dan** bisa di-upload ke Google Drive pribadi dan/atau di-download langsung oleh user (dua aksi independen)
- UI terasa sesuai tema Memphis/retro pop yang sudah disepakati

## Arah pengembangan lanjutan (di luar MVP, dicatat untuk konteks)

- Developer bisa menambahkan template baru tanpa perlu mengubah kode inti (cukup lewat data di tabel `templates`).
- User bisa membuat template custom sendiri (jumlah slot & layout bebas) — belum diprioritaskan untuk MVP.

## Ketergantungan eksternal

- **HDMI capture card** (USB, mis. UGREEN/Elgato/generic UVC capture card) untuk sumber DSLR/mirrorless — harus dikenali OS sebagai video input device. **Opsional**: bisa juga lewat OBS Studio + "Start Virtual Camera" (device video tambahan yang sama-sama terbaca `getUserMedia` seperti capture card langsung) — berguna kalau user butuh compositing/overlay tambahan di OBS sebelum masuk ke Memoire.
- Kamera DSLR/mirrorless yang mendukung **clean HDMI output** (output tanpa overlay info/menu; nama pengaturan tergantung merk & model, contoh: beberapa Canon perlu diset ke mode tertentu agar HDMI-nya bersih).
- **Dummy battery** (adaptor daya pengganti baterai) disarankan untuk sesi panjang, supaya kamera tidak mati di tengah sesi.
- Kredensial OAuth2 Google Drive milik akun pribadi pengguna.

## Riwayat keputusan penting

- **[Pivot]** Rencana awal memakai **digiCamControl** (software bridge Windows, kontrol via HTTP webserver lokal) untuk sumber DSLR sudah **dibatalkan**. Diganti dengan pendekatan **HDMI capture card**, karena software ini tidak butuh kontrol kamera jarak jauh (ISO/aperture/dll) — capture card lebih sederhana, tidak butuh software tambahan, dan kompatibel ke kamera apapun yang punya HDMI out (device-agnostic), dibanding digiCamControl yang terbatas ke daftar kamera yang didukungnya. Detail teknis & histori keputusan ada di `checkpoint.md`.
- **[Simplifikasi UI]** Pilihan sumber di UI disederhanakan dari 3 kartu (DSLR/Webcam/Upload) jadi 2 kartu (**Kamera**/**Galeri**), karena DSLR-via-capture-card dan webcam sudah identik secara teknis sejak pivot di atas. OBS Virtual Camera turut didukung otomatis lewat jalur yang sama (device video apapun kompatibel `getUserMedia`), tanpa penyesuaian di backend.
- **[Reorder flow]** Urutan pemilihan di frontend diubah: **template dipilih sebelum sumber kamera/galeri** (sebelumnya sebaliknya). Sesi (`POST /sessions`) baru dibuat setelah kedua data (`template_id` + `source`) diketahui — tidak ada perubahan kontrak API, hanya titik pemanggilannya dipindah. Detail modul frontend ada di `checkpoint.md` bagian Frontend.
- **[Review page]** Layar review digabung dengan aksi penyimpanan: dua tombol independen "Simpan ke Google Drive" dan "Download Hasil" (boleh diklik keduanya). Ini butuh **1 endpoint backend baru** yang direncanakan: `GET /sessions/:id/download` untuk men-serve file photostrip final ke browser — lihat `ARCHITECTURE.md` & `checkpoint.md`.
- **[Refactor UI pilih sumber]** Layar "Pilih sumber: Kamera atau Galeri" awalnya diimplementasikan sebagai halaman/route penuh terpisah (`/source`). Atas permintaan user, direfactor jadi **popup/modal** yang muncul di atas layar pilih template (`/template`) — URL tidak berubah selama modal terbuka, backdrop blur, bisa ditutup lewat tombol close/klik backdrop/Escape. Tidak ada perubahan pada urutan flow maupun kontrak API (`POST /sessions` tetap dipanggil di titik yang sama, setelah source dipilih) — murni perubahan cara presentasi di frontend. Detail implementasi di `checkpoint.md` Modul F3.1.
- **[Tips OBS dinonaktifkan sementara]** Tips collapsible untuk OBS Virtual Camera & capture card di kartu Kamera (lihat fitur 1 di atas) **sengaja dikomentari** di kode final atas keputusan user — bukan bug atau kelupaan. Deskripsi kartu Kamera disederhanakan tanpa tips setup. Komponen `CameraSourceCard` tetap generic dan mendukung prop `tips` kalau nanti mau diaktifkan lagi. Detail di `checkpoint.md` Modul F3.1.
- **[Fitur baru] Kustomisasi border & stiker/emoji** — ditambahkan setelah alur inti F0–F7 (Home sampai Done) selesai. User terinspirasi dari produk sejenis (photobooth dengan border tema & stiker tempel) dan minta kemampuan serupa. Keputusan desain kunci yang diambil bareng user (rencana awal Modul F9 — **sebagian sudah di-pivot lagi**, lihat entri di bawah):
  - **Border style menggantikan `frame_asset_path` per-template sepenuhnya** — bukan lagi "satu frame melekat penuh per template" seperti keputusan awal di atas. `frame_asset_path` di skema `templates` tetap dibiarkan ada (tidak dihapus dari database) tapi tidak lagi dipakai jalur composite yang baru.
  - **Border digenerate sebagai SVG di kode**, bukan aset PNG — karena folder `assets/frames/` sampai sekarang masih kosong (belum ada aset desain final), jadi pendekatan SVG memungkinkan fitur ini langsung jalan tanpa menunggu aset dari luar, sekaligus menjamin preview di layar edit sama persis dengan hasil render final. Keputusan ini **tetap berlaku** setelah pivot di bawah.
  - **Resize/rotate stiker pakai handle drag langsung di kanvas** (bukan slider angka) — sesuai keputusan user, meski secara implementasi lebih kompleks dibanding slider. **Tetap berlaku** setelah pivot.
  - **Emoji picker pakai grid kurasi (~20–30 emoji hardcoded), bukan library/API emoji picker** — cukup untuk MVP, tanpa dependency tambahan. **Tetap berlaku**.
  - Detail teknis lengkap (skema DB, endpoint, file yang berubah) ada di `ARCHITECTURE.md`; status implementasi & keputusan turunan lainnya ada di `checkpoint.md`.
- **[Pivot] Border per-slot (per-foto), bukan per-canvas (per-strip)** — setelah user melihat implementasi pertama Modul F9 (1 border di keliling seluruh strip), user minta border diterapkan ke **tiap foto individual** (terinspirasi referensi produk sejenis: tiap foto punya bentuk/bingkai sendiri, mis. bentuk organik/blob, bukan cuma garis pinggir kotak). Perubahan ini cukup mendasar:
  - Border style sekarang adalah **1 bentuk (shape)** yang dipakai untuk memotong/mask foto ke bentuk itu SEKALIGUS menggambar garis bingkai di tepi bentuk yang sama — diterapkan berulang ke tiap slot template, bukan 1x ke seluruh canvas.
  - **Konsekuensi yang menguntungkan**: karena border sekarang seragam per-slot (bukan tergantung proporsi keseluruhan canvas), keputusan awal "border di-scope per kombinasi layout_type+slot_count" jadi tidak relevan lagi — daftar border style disederhanakan jadi **global**, berlaku untuk template apa pun.
  - Path shape didefinisikan dalam **koordinat ternormalisasi (0–1)**, bukan pixel absolut seperti desain awal, supaya bisa dipakai identik di 3 tempat: preview layar Customize, masking live video (lihat pivot berikutnya), dan render final backend.
  - Background di area luar bentuk shape (kalau shape tidak mengisi penuh kotak slot) untuk sekarang solid (krem/putih) — didesain supaya gampang di-upgrade ke pattern/tema nanti, dicatat sebagai arah pengembangan lanjutan, bukan cakupan MVP saat ini.
  - Detail implementasi teknis (alpha-mask lewat `sharp`, dst) ada di `ARCHITECTURE.md`.
- **[Pivot] Stiker/emoji dipindah ke SETELAH foto selesai** — sebelumnya (rencana F9 awal) stiker/emoji dipilih di layar Customize bareng border, SEBELUM capture. User minta dipindah supaya user bisa lihat hasil foto dulu, baru mikirin stiker/emoji di atasnya (masuk akal karena posisi stiker yang pas biasanya baru kelihatan setelah tahu komposisi foto asli). Perubahan:
  - Layar `/customize` sekarang **cuma soal border** — panel stiker/emoji dicabut dari sana.
  - Stiker/emoji jadi fitur **opsional setelah composite selesai** (tombol "+ Tambah stiker/emoji" di layar review), lewat layar edit baru dengan foto hasil sebagai latar belakang kanvas (bukan kanvas kosong).
  - `POST /sessions` (dipanggil saat pilih sumber) sekarang cuma bawa `border_style_key` — field `decorations` dicabut dari payload ini. Decorations di-update lewat endpoint terpisah setelah sesi selesai, yang men-trigger backend nge-generate ulang photostrip final (foto+border+decorations sekaligus, pipeline yang sama, cuma dipanggil ulang) — bukan nempel manual di atas gambar jadi, supaya kualitas & konsistensi tetap terjaga.
  - `SessionContext` di frontend: `decorations` dicabut dari context global, jadi state lokal di layar edit stiker/emoji saja (karena sudah tidak dibutuhkan halaman manapun sebelum foto selesai).
  - Detail implementasi lengkap ada di `ARCHITECTURE.md` dan `checkpoint.md`.
- **[Pivot] Live preview kamera di-mask real-time ke border style** — konsekuensi dari pivot border per-slot: overlay lama (garis pinggir "vibe-check" yang nggak akurat) diganti masking video sungguhan lewat CSS `clip-path`, pakai path SVG yang sama dengan render final. Efeknya lebih kuat/akurat tapi butuh kotak preview kamera mengikuti aspect-ratio slot foto asli template (bukan kotak generik 4:3 seperti sebelumnya). Detail di `ARCHITECTURE.md`.

## Dokumen terkait

- Arsitektur teknis → `ARCHITECTURE.md`
- Alur pengguna → `FLOW.md`
- Panduan desain UI → `UI_DESIGN_AND_TEMPLATES.md`