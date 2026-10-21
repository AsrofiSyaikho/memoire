# Brief: Diagram Admin Panel "Memoire" (draw.io)

Dokumen ini adalah instruksi lengkap untuk sesi Claude berikutnya. Tugasnya: **membuat satu file `.drawio` berisi beberapa halaman** (Use Case Diagram, Activity Diagram, Use Case Description) untuk fitur Admin Panel Memoire. Semua keputusan desain sudah final, jadi jangan bertanya ulang. Langsung kerjakan.

---

## 0. Konteks singkat

Memoire adalah software photobooth lokal di Windows (Bun + Elysia + SQLite + sharp + Baileys, frontend React + Vite). Saat ini sudah ada diagram untuk alur **Pengguna** (Use Case Diagram dan Activity Diagram). Admin panel belum ada, dan sekarang diagramnya dibuat lebih dulu sebelum implementasi.

Diagram Admin **dipisah** dari diagram Pengguna. Gaya visual harus mengikuti diagram Pengguna yang sudah ada (lihat bagian 2). Kalau user melampirkan ulang gambar `Usecase_Diagram.png` dan `Usecase_Activity_Memoire.png`, jadikan itu acuan gaya.

---

## 1. Keputusan final (jangan diubah)

| Topik | Keputusan |
|---|---|
| Aktor | **Admin**, **Scheduler** (cron, sistem eksternal). Pengguna dan WhatsApp **tidak** ada di diagram admin. |
| Login | Username + password. Akun admin dibuat lewat database, jadi **tidak ada use case pembuatan akun**. |
| Penomoran | **Tanpa UC-xx.** Hanya nama use case. |
| Template | Editor minimal: form angka koordinat slot (bukan visual editor). Hapus = soft delete lewat kolom `is_active`. |
| Riwayat sesi | Admin hanya **melihat (read-only)** dan **mengunduh ulang hasil**. Admin **tidak** bisa mengirim ulang WhatsApp, tidak menyentuh sesi WhatsApp pengguna, dan tidak ada hapus sesi manual. |
| Pengaturan | Hanya dua: **Caption WhatsApp** dan **Masa Simpan Sesi** (default **14 hari**). Durasi countdown dicoret. |
| Cron | Hanya menghapus **file foto di storage** (raw, lokal, final) untuk sesi yang lebih tua dari N hari. **Baris database sesi tetap ada** sebagai riwayat. |
| Stiker/emoji | Ditunda, tidak masuk diagram. |
| Putus/hubungkan WhatsApp | Tetap di alur **Pengguna** (manual), bukan bagian admin. |
| Format keluaran | Satu file `.drawio`, beberapa halaman. |

Catatan asumsi yang perlu disebut singkat ke user setelah selesai:
- Karena baris sesi dipertahankan tetapi file dihapus, kolom penanda diperlukan (mis. `files_deleted_at`) supaya cron tidak memproses ulang dan UI riwayat bisa menampilkan "Foto sudah dihapus".

---

## 2. Gaya visual (ikuti diagram lama)

### 2.1 Use Case Diagram
| Elemen | Style draw.io |
|---|---|
| Batas sistem | `rounded=0;whiteSpace=wrap;html=1;fillColor=none;strokeColor=#000000;strokeWidth=2;verticalAlign=top;fontStyle=1;fontSize=16;` |
| Use case (elips) | `ellipse;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#1B7F9E;strokeWidth=2;fontStyle=1;fontSize=12;` |
| Aktor | `shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;strokeColor=#C8465A;strokeWidth=2;fontStyle=1;fontSize=12;` |
| Asosiasi | `endArrow=none;html=1;strokeColor=#1B7F9E;strokeWidth=1.5;` |
| Include | `endArrow=open;endFill=0;dashed=1;html=1;strokeColor=#1B7F9E;strokeWidth=2;` dengan label `«include»` (italic, kecil) |
| Extend | `endArrow=open;endFill=0;dashed=1;html=1;strokeColor=#C8465A;strokeWidth=2;` dengan label `«extend»` (italic, kecil, merah) |
| Catatan | `shape=note;whiteSpace=wrap;html=1;fillColor=#FFF8DC;strokeColor=#B8A24A;fontSize=11;` |

Arah panah: **include** dari use case dasar menuju use case yang di-include. **Extend** dari use case yang memperluas menuju use case dasar.

Judul batas sistem: `Software Photobooth "Memoire" - Panel Admin`.

### 2.2 Activity Diagram
| Elemen | Style draw.io |
|---|---|
| Lane (kolom swimlane) | Persegi panjang tinggi, `fillColor=#FAFAF8;strokeColor=#BDBDBD;`, judul lane di atas tebal (mis. "Admin", "Sistem Memoire") |
| Aksi aktor (lane kiri) | `rounded=1;whiteSpace=wrap;html=1;arcSize=20;fillColor=#EDE9FE;strokeColor=#7C6FE0;fontColor=#3B2F8F;fontStyle=1;fontSize=12;` |
| Aksi sistem (lane kanan) | `rounded=1;whiteSpace=wrap;html=1;arcSize=20;fillColor=#E0F5EC;strokeColor=#2FB586;fontColor=#0B5B3F;fontStyle=1;fontSize=12;` |
| Decision / merge | `rhombus;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#BDBDBD;fontColor=#555555;fontSize=11;` (merge = rhombus kecil 24×24 tanpa teks) |
| Initial node | `ellipse;fillColor=#111111;strokeColor=#111111;` ukuran 20×20 |
| Final node | `shape=endState;fillColor=#111111;strokeColor=#111111;` ukuran 24×24 |
| Alur kontrol | `edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;strokeColor=#888888;strokeWidth=2;endArrow=open;endFill=0;` |
| Object node | `rounded=0;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#BDBDBD;fontSize=11;` |
| Alur objek | sama seperti alur kontrol tapi `dashed=1;` |

Label guard di edge memakai kurung siku, mis. `[valid]`, `[tidak valid]`. Judul lane kiri untuk diagram cron adalah **Scheduler**, untuk lainnya **Admin**.

---

## 3. Struktur file `.drawio`

Satu `<mxfile>` dengan lima `<diagram>`, XML **tidak terkompresi** (agar mudah dicek dan diedit). Setiap halaman punya `id` dan `name` unik, serta ID sel yang unik di dalam halamannya (mulai dari `0` dan `1` sebagai root wajib).

| Halaman | Nama halaman |
|---|---|
| 1 | `Use Case Diagram Admin` |
| 2 | `Activity - Menambah Template` |
| 3 | `Activity - Login Admin` |
| 4 | `Activity - Menghapus File Foto Kedaluwarsa` |
| 5 | `Use Case Description` |

Kerangka:

```xml
<mxfile host="app.diagrams.net">
  <diagram id="ucd-admin" name="Use Case Diagram Admin">
    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" page="1" pageWidth="1400" pageHeight="1100">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        <!-- sel di sini -->
      </root>
    </mxGraphModel>
  </diagram>
  <!-- diagram lain -->
</mxfile>
```

Aturan teknis:
- Semua vertex `vertex="1" parent="1"`, semua edge `edge="1" parent="1"` dengan `source` dan `target` yang mengacu ke ID sel (supaya panah ikut bergerak saat digeser).
- Label multi-baris dengan `&lt;br&gt;` (karena `html=1`).
- Escape karakter XML: `&amp;`, `&lt;`, `&gt;`, `&quot;`. Simbol `«` `»` boleh langsung (UTF-8).
- Setelah menulis file, **validasi** dengan parser XML (mis. `python3 -c "import xml.dom.minidom,sys; xml.dom.minidom.parse('file.drawio')"`) dan cek bahwa semua `source`/`target` merujuk ID yang ada.
- Simpan ke `/mnt/user-data/outputs/Memoire_Admin_Diagram.drawio` lalu `present_files`.
- Kalau memungkinkan, ekspor pratinjau PNG tiap halaman untuk mengecek tata letak (opsional; draw.io CLI biasanya tidak tersedia, jadi cukup cek koordinat tidak saling menimpa).

---

## 4. Halaman 1: Use Case Diagram Admin

### 4.1 Daftar elemen

**Aktor**
- `Admin` (kiri, tengah vertikal)
- `Scheduler` dengan label dua baris `Scheduler<br>(Sistem Eksternal)` (kanan, sejajar use case terakhir)

**Use case (11)**

| Modul | Use case |
|---|---|
| Autentikasi | Login Admin |
| | Logout Admin |
| Kelola Template | Melihat Daftar Template |
| | Menambah Template |
| | Mengunggah Frame PNG |
| | Mengisi Koordinat Slot |
| | Mengubah Template |
| | Menonaktifkan/Mengaktifkan Template |
| Riwayat Sesi | Melihat Riwayat Sesi |
| | Mengunduh Ulang Hasil |
| Pengaturan | Mengatur Caption WhatsApp |
| | Mengatur Masa Simpan Sesi |
| Otomatis | Menghapus File Foto Kedaluwarsa |

(Total 13 elips, termasuk dua use case yang di-include.)

### 4.2 Relasi

| Dari | Ke | Jenis |
|---|---|---|
| Admin | Login Admin | Asosiasi |
| Admin | Logout Admin | Asosiasi |
| Admin | Melihat Daftar Template | Asosiasi |
| Admin | Menambah Template | Asosiasi |
| Admin | Mengubah Template | Asosiasi |
| Admin | Menonaktifkan/Mengaktifkan Template | Asosiasi |
| Admin | Melihat Riwayat Sesi | Asosiasi |
| Admin | Mengatur Caption WhatsApp | Asosiasi |
| Admin | Mengatur Masa Simpan Sesi | Asosiasi |
| Menambah Template | Mengunggah Frame PNG | `«include»` |
| Menambah Template | Mengisi Koordinat Slot | `«include»` |
| Mengunduh Ulang Hasil | Melihat Riwayat Sesi | `«extend»` |
| Scheduler | Menghapus File Foto Kedaluwarsa | Asosiasi |

Jangan menggambar include dari setiap use case ke Login. Gunakan **satu catatan** di dalam batas sistem (kanan atas):
> Semua use case kecuali Login Admin memerlukan autentikasi.

Tambahkan **satu catatan kedua** dekat "Menghapus File Foto Kedaluwarsa" yang dihubungkan dengan garis putus-putus polos ke "Mengatur Masa Simpan Sesi":
> Batas hari mengikuti nilai dari Mengatur Masa Simpan Sesi (default 14 hari). Hanya file foto yang dihapus, data sesi tetap tersimpan.

### 4.3 Koordinat yang disarankan (px)

Ukuran elips 240×60. Batas sistem: x=200, y=20, w=760, h=960. Semua koordinat elips di dalam batas.

| Elemen | x | y |
|---|---|---|
| Admin (aktor 40×80) | 60 | 420 |
| Login Admin | 260 | 60 |
| Logout Admin | 260 | 140 |
| Melihat Daftar Template | 260 | 240 |
| Menambah Template | 260 | 330 |
| Mengunggah Frame PNG | 660 | 290 |
| Mengisi Koordinat Slot | 660 | 390 |
| Mengubah Template | 260 | 430 |
| Menonaktifkan/Mengaktifkan Template | 260 | 530 |
| Melihat Riwayat Sesi | 260 | 650 |
| Mengunduh Ulang Hasil | 660 | 650 |
| Mengatur Caption WhatsApp | 260 | 770 |
| Mengatur Masa Simpan Sesi | 260 | 860 |
| Menghapus File Foto Kedaluwarsa | 660 | 860 |
| Scheduler (aktor 40×80) | 1040 | 850 |
| Catatan auth (200×50) | 700 | 60 |
| Catatan cron (220×70) | 680 | 760 |

Penyesuaian kecil boleh dilakukan asal tidak ada garis yang melintasi elips lain secara berantakan.

---

## 5. Halaman 2: Activity - Menambah Template

Swimlane: **Admin** (kiri) | **Sistem Memoire** (kanan). Ukuran halaman menyesuaikan, tinggi ±1500 px.

### 5.1 Node (berurutan)

| No | Lane | Jenis | Teks |
|---|---|---|---|
| 1 | Admin | Initial | (titik hitam) |
| 2 | Admin | Aksi | Buka menu Template |
| 3 | Admin | Aksi | Klik "Tambah Template" |
| 4 | Sistem | Aksi | Tampilkan form template |
| 5 | Admin | Merge (M1) | (tanpa teks) |
| 6 | Admin | Aksi | Isi nama, slug, tipe layout, dan jumlah slot |
| 7 | Admin | Aksi | Unggah frame PNG |
| 8 | Sistem | Aksi | Baca dimensi PNG dan isi ukuran canvas otomatis |
| 9 | Sistem | Decision | File PNG valid? |
| 10 | Sistem | Aksi | Tampilkan pesan file tidak valid |
| 11 | Admin | Aksi | Isi koordinat slot (x, y, lebar, tinggi) tiap slot |
| 12 | Admin | Aksi | Klik "Simpan" |
| 13 | Sistem | Aksi | Validasi data template |
| 14 | Sistem | Decision | Data valid? |
| 15 | Sistem | Aksi | Tampilkan pesan error validasi |
| 16 | Sistem | Aksi | Simpan file PNG dan data template (status aktif) |
| 17 | Sistem | Aksi | Tampilkan notifikasi berhasil |
| 18 | Sistem | Final | (bullseye) |

### 5.2 Alur (edge)

1 → 2 → 3 → 4 (lintas lane) → 5 → 6 → 7 → 8 (lintas lane) → 9
- 9 `[tidak valid]` → 10 → kembali ke **7** (unggah ulang), lewat jalur samping.
- 9 `[valid]` → 11 → 12 → 13 (lintas lane) → 14
- 14 `[tidak valid]` → 15 → kembali ke **M1 (5)**, lewat jalur samping.
- 14 `[valid]` → 16 → 17 → 18

Tambahkan **object node** putus-putus opsional: `Data template` antara 12 dan 13, dan `Template baru` antara 16 dan 17.

### 5.3 Aturan validasi (tulis sebagai catatan di sisi node 13)
- PNG valid dan bukan file rusak.
- Slug unik.
- Kombinasi layout dan jumlah slot didukung: 1×3 (3 slot), 1×4 vertikal (4 slot), 2×2 grid (4 slot).
- Jumlah koordinat sama dengan jumlah slot.
- Setiap slot berada di dalam batas canvas dan berukuran lebih dari 0.

---

## 6. Halaman 3: Activity - Login Admin

Swimlane: **Admin** | **Sistem Memoire**.

| No | Lane | Jenis | Teks |
|---|---|---|---|
| 1 | Admin | Initial | |
| 2 | Admin | Aksi | Buka halaman login admin |
| 3 | Sistem | Aksi | Tampilkan form login |
| 4 | Admin | Merge (M1) | |
| 5 | Admin | Aksi | Isi username dan password |
| 6 | Admin | Aksi | Klik "Login" |
| 7 | Sistem | Aksi | Verifikasi kredensial |
| 8 | Sistem | Decision | Kredensial benar? |
| 9 | Sistem | Aksi | Tampilkan pesan "Username atau password salah" |
| 10 | Sistem | Aksi | Mulai sesi login admin |
| 11 | Sistem | Aksi | Tampilkan halaman admin |
| 12 | Sistem | Final | |

Alur: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8.
- 8 `[salah]` → 9 → kembali ke M1 (4).
- 8 `[benar]` → 10 → 11 → 12.

Jangan menambahkan penguncian akun setelah N kali gagal (tidak diputuskan).

---

## 7. Halaman 4: Activity - Menghapus File Foto Kedaluwarsa

Swimlane: **Scheduler** (kiri) | **Sistem Memoire** (kanan). Lane kiri tetap pakai warna ungu, lane kanan hijau.

| No | Lane | Jenis | Teks |
|---|---|---|---|
| 1 | Scheduler | Initial | |
| 2 | Scheduler | Aksi | Picu job harian |
| 3 | Sistem | Aksi | Baca masa simpan (N hari, default 14) |
| 4 | Sistem | Aksi | Cari sesi yang lebih tua dari N hari dan filenya belum dihapus |
| 5 | Sistem | Decision | Ada sesi kedaluwarsa? |
| 6 | Sistem | Merge (M1) | (awal loop) |
| 7 | Sistem | Aksi | Ambil sesi berikutnya |
| 8 | Sistem | Aksi | Hapus file foto sesi (raw, lokal, final) |
| 9 | Sistem | Decision | Penghapusan berhasil? |
| 10 | Sistem | Aksi | Catat error, lanjut ke sesi berikutnya |
| 11 | Sistem | Aksi | Tandai file sesi sudah dihapus (data sesi tetap disimpan) |
| 12 | Sistem | Merge (M2) | |
| 13 | Sistem | Decision | Masih ada sesi lain? |
| 14 | Sistem | Aksi | Catat jumlah sesi yang diproses |
| 15 | Sistem | Final | |

Alur: 1 → 2 (lintas lane ke 3) → 3 → 4 → 5.
- 5 `[tidak ada]` → 15.
- 5 `[ada]` → 6 → 7 → 8 → 9.
- 9 `[gagal]` → 10 → 12.
- 9 `[berhasil]` → 11 → 12.
- 12 → 13. 13 `[ya]` → kembali ke 6. 13 `[tidak]` → 14 → 15.

Pastikan kegagalan hapus pada satu sesi **tidak menghentikan job** (itulah fungsi node 10 yang tetap lanjut ke 12).

---

## 8. Halaman 5: Use Case Description

Satu tabel per use case. Cara paling mudah: satu sel draw.io dengan `html=1;whiteSpace=wrap;align=left;verticalAlign=top;` berisi `<table>` HTML (border tipis abu-abu, kolom kiri judul field berlatar `#EDE9FE`, ukuran ±560 px lebar). Susun dalam grid 2 kolom, jarak antar tabel 40 px. Judul tiap tabel = nama use case (tebal, di baris pertama, `colspan=2`).

Field per tabel, urut: **Nama, Aktor, Deskripsi, Prasyarat, Alur Utama, Alur Alternatif, Pascakondisi (berhasil), Pascakondisi (gagal)**. Alur ditulis sebagai daftar bernomor di dalam satu sel. Bahasa Indonesia formal singkat, kalimat aktif ("Admin memilih...", "Sistem menampilkan...").

Prasyarat umum untuk semua use case selain Login Admin: **Admin sudah login.** Jangan menyebut pembuatan akun admin.

### 8.1 Login Admin
- **Aktor:** Admin
- **Deskripsi:** Admin masuk ke panel admin dengan username dan password.
- **Prasyarat:** Akun admin sudah tersedia.
- **Alur utama:** 1) Admin membuka halaman login. 2) Sistem menampilkan form login. 3) Admin mengisi username dan password. 4) Admin mengklik "Login". 5) Sistem memverifikasi kredensial. 6) Sistem memulai sesi login. 7) Sistem menampilkan halaman admin.
- **Alternatif:** 5a) Kredensial salah: sistem menampilkan pesan "Username atau password salah", kembali ke langkah 3. 3a) Kolom kosong: sistem menandai kolom yang wajib diisi.
- **Pascakondisi berhasil:** Admin terautentikasi dan dapat mengakses fitur admin.
- **Pascakondisi gagal:** Admin tetap di halaman login.

### 8.2 Logout Admin
- **Aktor:** Admin
- **Deskripsi:** Admin mengakhiri sesi login.
- **Prasyarat:** Admin sudah login.
- **Alur utama:** 1) Admin mengklik "Logout". 2) Sistem mengakhiri sesi login. 3) Sistem menampilkan halaman login.
- **Alternatif:** 2a) Sesi sudah berakhir sebelumnya: sistem langsung menampilkan halaman login.
- **Pascakondisi berhasil:** Sesi login berakhir, halaman admin tidak dapat diakses tanpa login ulang.
- **Pascakondisi gagal:** -

### 8.3 Melihat Daftar Template
- **Aktor:** Admin
- **Deskripsi:** Admin melihat seluruh template photostrip, baik aktif maupun nonaktif.
- **Prasyarat:** Admin sudah login.
- **Alur utama:** 1) Admin membuka menu Template. 2) Sistem menampilkan daftar template berisi pratinjau frame, nama, layout, jumlah slot, dan status aktif/nonaktif. 3) Admin dapat memfilter berdasarkan layout (1×3, 1×4, 2×2).
- **Alternatif:** 2a) Belum ada template: sistem menampilkan pesan daftar kosong.
- **Pascakondisi berhasil:** Daftar template tampil.
- **Pascakondisi gagal:** Sistem menampilkan pesan gagal memuat data.

### 8.4 Menambah Template
- **Aktor:** Admin
- **Deskripsi:** Admin menambahkan template baru dengan mengunggah frame PNG dan mengisi koordinat slot foto.
- **Prasyarat:** Admin sudah login.
- **Alur utama:** 1) Admin membuka menu Template dan memilih "Tambah Template". 2) Sistem menampilkan form. 3) Admin mengisi nama, slug, tipe layout, dan jumlah slot. 4) Admin mengunggah frame PNG (**include:** Mengunggah Frame PNG). 5) Sistem membaca dimensi PNG dan mengisi ukuran canvas otomatis. 6) Admin mengisi koordinat x, y, lebar, tinggi tiap slot (**include:** Mengisi Koordinat Slot). 7) Admin mengklik "Simpan". 8) Sistem memvalidasi data. 9) Sistem menyimpan file PNG dan data template dengan status aktif. 10) Sistem menampilkan notifikasi berhasil.
- **Alternatif:** 4a) File bukan PNG atau rusak: sistem menolak dengan pesan error, kembali ke langkah 4. 8a) Slug sudah dipakai: error, kembali ke langkah 3. 8b) Jumlah koordinat tidak sama dengan jumlah slot: error, kembali ke langkah 6. 8c) Slot di luar batas canvas: error pada slot terkait, kembali ke langkah 6. 8d) Kombinasi layout dan jumlah slot tidak didukung: error, kembali ke langkah 3. *a) Admin membatalkan kapan saja: tidak ada yang disimpan.
- **Pascakondisi berhasil:** Template tersimpan, aktif, dan tampil di layar pemilihan template pengguna sesuai tab layoutnya.
- **Pascakondisi gagal:** Tidak ada data atau file yang tersimpan.

### 8.5 Mengunggah Frame PNG
- **Aktor:** Admin
- **Deskripsi:** Admin mengunggah file PNG frame template (bagian dari Menambah Template).
- **Prasyarat:** Form template sedang terbuka.
- **Alur utama:** 1) Admin memilih file PNG. 2) Sistem memeriksa tipe dan keutuhan file. 3) Sistem membaca dimensi (lebar × tinggi). 4) Sistem mengisi ukuran canvas otomatis.
- **Alternatif:** 2a) Bukan PNG atau rusak: sistem menolak dan meminta file lain.
- **Pascakondisi berhasil:** File terpilih dan ukuran canvas terisi.
- **Pascakondisi gagal:** Tidak ada file yang dipilih.

### 8.6 Mengisi Koordinat Slot
- **Aktor:** Admin
- **Deskripsi:** Admin mengisi posisi dan ukuran area foto (dalam piksel) untuk setiap slot, sesuai lubang transparan pada frame PNG.
- **Prasyarat:** Jumlah slot sudah diisi dan frame PNG sudah diunggah.
- **Alur utama:** 1) Sistem menampilkan satu baris input per slot. 2) Admin mengisi x, y, lebar, tinggi tiap slot (relatif terhadap kiri-atas canvas). 3) Sistem menerima isian.
- **Alternatif:** 2a) Nilai bukan angka atau negatif: sistem menandai input tidak valid.
- **Pascakondisi berhasil:** Koordinat seluruh slot terisi.
- **Pascakondisi gagal:** Koordinat belum lengkap, template tidak dapat disimpan.

### 8.7 Mengubah Template
- **Aktor:** Admin
- **Deskripsi:** Admin mengubah data template yang sudah ada (nama, slug, layout, jumlah slot, frame PNG, koordinat slot).
- **Prasyarat:** Admin sudah login, template sudah ada.
- **Alur utama:** 1) Admin memilih template dari daftar dan mengklik "Ubah". 2) Sistem menampilkan form berisi data saat ini. 3) Admin mengubah data yang diperlukan. 4) Admin mengklik "Simpan". 5) Sistem memvalidasi data dengan aturan yang sama seperti Menambah Template. 6) Sistem menyimpan perubahan. 7) Sistem menampilkan notifikasi berhasil.
- **Alternatif:** 5a) Validasi gagal: sistem menampilkan error, kembali ke langkah 3. *a) Admin membatalkan: tidak ada perubahan.
- **Pascakondisi berhasil:** Template diperbarui. Hasil final sesi lama tidak ikut berubah karena sudah tersimpan sebagai file.
- **Pascakondisi gagal:** Data template lama tetap utuh.

### 8.8 Menonaktifkan/Mengaktifkan Template
- **Aktor:** Admin
- **Deskripsi:** Admin menyembunyikan atau menampilkan kembali template di layar pengguna (soft delete lewat `is_active`).
- **Prasyarat:** Admin sudah login, template sudah ada.
- **Alur utama:** 1) Admin memilih template dan mengklik tombol nonaktifkan atau aktifkan. 2) Sistem meminta konfirmasi. 3) Admin mengonfirmasi. 4) Sistem mengubah status `is_active`. 5) Sistem menampilkan status terbaru.
- **Alternatif:** 3a) Admin membatalkan: status tidak berubah.
- **Pascakondisi berhasil:** Template nonaktif tidak muncul di layar pengguna. Sesi lama yang merujuk template tersebut tetap aman.
- **Pascakondisi gagal:** Status tidak berubah.

### 8.9 Melihat Riwayat Sesi
- **Aktor:** Admin
- **Deskripsi:** Admin melihat daftar sesi photobooth yang pernah berlangsung (read-only).
- **Prasyarat:** Admin sudah login.
- **Alur utama:** 1) Admin membuka menu Riwayat Sesi. 2) Sistem menampilkan daftar sesi berisi thumbnail hasil, tanggal, template, sumber (kamera/galeri), dan status. 3) Admin dapat menelusuri daftar (urut terbaru).
- **Alternatif:** 2a) Belum ada sesi: pesan daftar kosong. 2b) File foto sudah dihapus oleh Scheduler: baris tetap tampil dengan keterangan "Foto sudah dihapus" tanpa thumbnail.
- **Pascakondisi berhasil:** Riwayat tampil, tidak ada data yang berubah.
- **Pascakondisi gagal:** Pesan gagal memuat data.
- **Catatan:** Admin tidak dapat mengirim ulang WhatsApp, mengubah, atau menghapus sesi.

### 8.10 Mengunduh Ulang Hasil
- **Aktor:** Admin
- **Deskripsi:** Admin mengunduh file photostrip final dari sebuah sesi (extend dari Melihat Riwayat Sesi).
- **Prasyarat:** Admin berada di Riwayat Sesi dan file final sesi masih ada.
- **Alur utama:** 1) Admin mengklik "Unduh" pada sebuah sesi. 2) Sistem mengambil file final. 3) Browser mengunduh file.
- **Alternatif:** 2a) File sudah dihapus oleh Scheduler: sistem menampilkan pesan bahwa file tidak tersedia lagi.
- **Pascakondisi berhasil:** File tersimpan di perangkat admin.
- **Pascakondisi gagal:** Pesan error, tidak ada file terunduh.

### 8.11 Mengatur Caption WhatsApp
- **Aktor:** Admin
- **Deskripsi:** Admin mengubah teks caption yang dikirim bersama gambar ke WhatsApp pengguna.
- **Prasyarat:** Admin sudah login.
- **Alur utama:** 1) Admin membuka menu Pengaturan. 2) Sistem menampilkan caption saat ini (awal: "Hai, ini hasil photonya. Terima kasih sudah mencoba!"). 3) Admin mengubah caption. 4) Admin mengklik "Simpan". 5) Sistem memvalidasi. 6) Sistem menyimpan caption. 7) Sistem menampilkan notifikasi berhasil.
- **Alternatif:** 5a) Caption kosong atau melebihi batas panjang: sistem menampilkan error, kembali ke langkah 3.
- **Pascakondisi berhasil:** Pengiriman WhatsApp berikutnya memakai caption baru.
- **Pascakondisi gagal:** Caption lama tetap dipakai.

### 8.12 Mengatur Masa Simpan Sesi
- **Aktor:** Admin
- **Deskripsi:** Admin menentukan berapa hari file foto disimpan sebelum dihapus otomatis.
- **Prasyarat:** Admin sudah login.
- **Alur utama:** 1) Admin membuka menu Pengaturan. 2) Sistem menampilkan masa simpan saat ini (default 14 hari). 3) Admin mengubah jumlah hari. 4) Admin mengklik "Simpan". 5) Sistem memvalidasi. 6) Sistem menyimpan nilai. 7) Sistem menampilkan notifikasi berhasil.
- **Alternatif:** 5a) Nilai bukan bilangan bulat atau kurang dari 1: error, kembali ke langkah 3.
- **Pascakondisi berhasil:** Job berikutnya memakai nilai baru.
- **Pascakondisi gagal:** Nilai lama tetap dipakai.

### 8.13 Menghapus File Foto Kedaluwarsa
- **Aktor:** Scheduler
- **Deskripsi:** Job terjadwal harian menghapus file foto di storage untuk sesi yang lebih tua dari masa simpan. Data sesi di database tetap dipertahankan sebagai riwayat.
- **Prasyarat:** Masa simpan (N hari) tersedia di pengaturan.
- **Alur utama:** 1) Scheduler memicu job harian. 2) Sistem membaca masa simpan. 3) Sistem mencari sesi lebih tua dari N hari yang filenya belum dihapus. 4) Untuk setiap sesi, sistem menghapus file foto (raw, lokal, final). 5) Sistem menandai file sesi sudah dihapus. 6) Sistem mencatat jumlah sesi yang diproses.
- **Alternatif:** 3a) Tidak ada sesi kedaluwarsa: job selesai tanpa perubahan. 4a) Penghapusan file gagal: sistem mencatat error dan lanjut ke sesi berikutnya tanpa menghentikan job.
- **Pascakondisi berhasil:** File foto sesi kedaluwarsa hilang dari storage, baris sesi tetap ada.
- **Pascakondisi gagal:** Sesi yang gagal diproses akan dicoba lagi pada job berikutnya.

Urutan tabel di halaman: Login, Logout, Daftar Template, Menambah, Mengunggah Frame, Mengisi Koordinat, Mengubah, Menonaktifkan/Mengaktifkan, Riwayat Sesi, Mengunduh Ulang, Caption, Masa Simpan, Hapus File Kedaluwarsa.

---

## 9. Langkah kerja untuk Claude

1. Baca dokumen ini sepenuhnya. Jika user melampirkan gambar diagram lama, lihat dulu untuk mencocokkan gaya.
2. Tulis generator (mis. skrip Python) yang menghasilkan XML draw.io dari data pada bagian 4 sampai 8, sehingga ID, koordinat, dan edge konsisten. Jangan menulis XML panjang secara manual.
3. Bangun halaman 1 sampai 5 sesuai urutan.
4. Validasi XML dan integritas `source`/`target`.
5. Simpan ke `/mnt/user-data/outputs/Memoire_Admin_Diagram.drawio` dan panggil `present_files`.
6. Balas singkat: apa yang dibuat, asumsi yang diambil (lihat catatan di bagian 1), dan bagian yang mungkin perlu digeser manual di draw.io.

## 10. Di luar cakupan tugas ini

- Tidak mengubah diagram Pengguna yang sudah ada.
- Tidak menulis kode implementasi admin panel.
- Tidak memperbarui PRD/ARCHITECTURE. Cukup sebutkan bahwa nanti perlu diperbarui: tabel `admins`, kolom `templates.is_active`, kolom penanda file terhapus di `sessions`, kunci `settings` untuk caption dan masa simpan, job cron, dan bagian "Auth" di PRD.
