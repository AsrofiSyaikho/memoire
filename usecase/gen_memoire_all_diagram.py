#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generator usecase/Memoire_All_Diagram.drawio — 3 tab:
1. Use Case Diagram (Pengguna + Admin + WhatsApp + Scheduler dalam 1 batas sistem)
2. Activity Diagram swimlane gabungan (Pengguna | Sistem Memoire | Scheduler)
3. Use Case Description (Pengguna + Admin, 22 tabel)

Gaya visual mengikuti diagram lama (usecase/Usecase Diagram memoire.drawio,
usecase/diagram aktivitas - Memoire.drawio) + brief admin
(usecase/MEMOIRE_ADMIN_DIAGRAM_BRIEF.md).
"""
import xml.dom.minidom
import xml.sax.saxutils as sx

OUT = "usecase/Memoire_All_Diagram.drawio"

# ---------------------------------------------------------------------------
# Helper XML
# ---------------------------------------------------------------------------

def esc_attr(s):
    return sx.escape(s, {'"': '&quot;'})

def esc_val(s):
    """Escape value XML; HTML di dalamnya (html=1) otomatis ter-escape sekali."""
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

def vertex(cid, style, x, y, w, h, value=""):
    return (f'        <mxCell id="{esc_attr(cid)}" parent="1" vertex="1" '
            f'style="{esc_attr(style)}" value="{esc_val(value)}">\n'
            f'          <mxGeometry height="{h}" width="{w}" x="{x}" y="{y}" as="geometry" />\n'
            f'        </mxCell>')

def edge(cid, source, target, style, value="", points=None, exitp=None, entryp=None):
    st = style
    if exitp:
        ex, ey = exitp
        st += f'exitX={ex};exitY={ey};exitDx=0;exitDy=0;'
    if entryp:
        enx, eny = entryp
        st += f'entryX={enx};entryY={eny};entryDx=0;entryDy=0;'
    body = (f'        <mxCell id="{esc_attr(cid)}" parent="1" edge="1" '
            f'source="{esc_attr(source)}" target="{esc_attr(target)}" '
            f'style="{esc_attr(st)}" value="{esc_val(value)}">\n'
            f'          <mxGeometry relative="1" as="geometry">\n')
    if points:
        pts = "".join(f'<mxPoint x="{px}" y="{py}" />' for px, py in points)
        body += f'            <Array as="points">{pts}</Array>\n'
    body += '          </mxGeometry>\n        </mxCell>'
    return body

# ---------------------------------------------------------------------------
# Style bersama (mengikuti diagram lama + brief)
# ---------------------------------------------------------------------------

STY_BOUNDARY = ('rounded=0;whiteSpace=wrap;html=1;strokeWidth=2;verticalAlign=top;'
                'fontStyle=1;fontSize=18;fillColor=none;strokeColor=#000000;')
STY_UC = ('ellipse;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor=#1A7F9C;'
          'strokeWidth=2;fontStyle=1;fontSize=12;fontColor=#1F2937;')
STY_ACTOR = ('shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;'
             'outlineConnect=0;strokeColor=#C8475A;strokeWidth=2;fontStyle=1;'
             'fontSize=13;fontColor=#1F2937;')
STY_ASSOC = 'html=1;rounded=0;endSize=0;strokeColor=#1A7F9C;strokeWidth=1.5;endArrow=none;'
STY_INCLUDE = ('html=1;rounded=0;endSize=10;strokeColor=#1A7F9C;strokeWidth=2;'
               'endArrow=open;endFill=0;dashed=1;fontStyle=2;fontColor=#1A7F9C;'
               'labelBackgroundColor=#EDF6F9;')
STY_EXTEND = ('html=1;rounded=0;endSize=10;strokeColor=#C8475A;strokeWidth=2;'
              'endArrow=open;endFill=0;dashed=1;fontStyle=2;fontColor=#C8475A;'
              'labelBackgroundColor=#EDF6F9;')
STY_GENERAL = ('html=1;rounded=0;endSize=10;strokeColor=#0A2540;strokeWidth=2;'
               'endArrow=block;endFill=0;endSize=16;')
STY_NOTE = ('shape=note;whiteSpace=wrap;html=1;fillColor=#FFF8DC;strokeColor=#B8A24A;'
            'fontSize=11;align=left;verticalAlign=top;')
STY_NOTE_LINK = 'endArrow=none;endFill=0;dashed=1;html=1;strokeColor=#999999;strokeWidth=1;'

STY_LANE = ('rounded=0;whiteSpace=wrap;html=1;fillColor=#fbfbf9;strokeColor=#bbbbbb;'
            'fontStyle=1;fontSize=16;verticalAlign=top;')
STY_ADM = ('rounded=1;whiteSpace=wrap;html=1;fillColor=#eeecfd;strokeColor=#7a6fd8;'
           'fontColor=#3c3489;fontStyle=1;fontSize=14;')
STY_SYS = ('rounded=1;whiteSpace=wrap;html=1;fillColor=#e1f5ee;strokeColor=#1d9e75;'
           'fontColor=#085041;fontStyle=1;fontSize=14;')
STY_SCH = ('rounded=1;whiteSpace=wrap;html=1;fillColor=#fff3d6;strokeColor=#d8a928;'
           'fontColor=#7a5a08;fontStyle=1;fontSize=14;')
STY_DEC_NULL = 'rhombus;html=1;fillColor=#fbfbf9;strokeColor=#cccccc;'
STY_DEC = 'rhombus;whiteSpace=wrap;html=1;fillColor=#fbfbf9;strokeColor=#cccccc;fontColor=#555555;fontSize=13;'
STY_INIT = 'ellipse;html=1;fillColor=#111111;strokeColor=#111111;'
STY_FINAL = 'ellipse;html=1;shape=endState;fillColor=#111111;strokeColor=#111111;'
STY_OBJ = 'html=1;whiteSpace=wrap;fillColor=#ffffff;strokeColor=#cccccc;fontColor=#555555;fontSize=13;'
STY_CTRL = ('edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;endArrow=open;endSize=8;'
            'strokeColor=#888888;strokeWidth=2;fontSize=13;fontColor=#555555;')

INC = '\u00abinclude\u00bb'
EXT = '\u00abextend\u00bb'

# ---------------------------------------------------------------------------
# TAB 1 — Use Case Diagram (gabungan)
# ---------------------------------------------------------------------------

cells1 = []

# Batas sistem
cells1.append(vertex("bound", STY_BOUNDARY, 200, 20, 1470, 1700,
                     'Software Photobooth "Memoire"'))

# Aktor (di luar batas)
cells1.append(vertex("actor-admin", STY_ACTOR, 40, 240, 45, 90, "Admin"))
cells1.append(vertex("actor-user", STY_ACTOR, 40, 1000, 45, 90, "Pengguna"))
cells1.append(vertex("actor-wa", STY_ACTOR, 1690, 1300, 45, 90,
                     "WhatsApp<br>(Sistem Eksternal)"))
cells1.append(vertex("actor-sched", STY_ACTOR, 1690, 1520, 45, 90,
                     "Scheduler<br>(Sistem Eksternal)"))

def uc(cid, x, y, w, h, label):
    cells1.append(vertex(cid, STY_UC, x, y, w, h, label))

# --- Blok Admin (kolom kanan-atas) ---
uc("uc-a01", 900, 80, 230, 64, "Login Admin")
uc("uc-a02", 900, 170, 230, 64, "Logout Admin")
uc("uc-a03", 900, 260, 230, 64, "Melihat Daftar Template")
uc("uc-a04", 900, 350, 230, 64, "Menambah Template")
uc("uc-a05", 1200, 310, 215, 60, "Mengunggah Frame PNG")
uc("uc-a06", 1200, 420, 215, 60, "Mengisi Koordinat Slot")
uc("uc-a07", 900, 460, 230, 64, "Mengubah Template")
uc("uc-a08", 900, 570, 230, 70, "Menonaktifkan/Mengaktifkan Template")
uc("uc-a09", 900, 700, 230, 64, "Melihat Riwayat Sesi")
uc("uc-a10", 1200, 700, 215, 64, "Mengunduh Ulang Hasil")
uc("uc-a11", 900, 810, 230, 64, "Mengatur Caption WhatsApp")
uc("uc-a12", 900, 900, 230, 64, "Mengatur Masa Simpan Sesi")
uc("uc-a13", 1200, 1490, 230, 70, "Menghapus File Foto Kedaluwarsa")

# --- Blok Pengguna (kolom kiri-bawah, tata letak mengikuti diagram lama) ---
uc("uc-u01", 260, 730, 230, 64, "UC-01<br>Memilih Template Photostrip")
uc("uc-u02", 260, 840, 230, 64, "UC-02<br>Mengambil Foto")
uc("uc-u03", 230, 970, 215, 70, "UC-03<br>Mengambil Foto dengan Kamera")
uc("uc-u04", 470, 970, 215, 70, "UC-04<br>Mengunggah Foto dari Galeri")
uc("uc-u05", 560, 840, 230, 64, "UC-05<br>Menyusun Photostrip")
uc("uc-u06", 260, 1090, 230, 64, "UC-06<br>Meninjau Hasil Photostrip")
uc("uc-u07", 560, 1030, 230, 64, "UC-07<br>Mengambil Ulang Foto")
uc("uc-u08", 560, 1150, 230, 64, "UC-08<br>Menghias dengan Stiker/Emoji")
uc("uc-u10", 260, 1300, 230, 64, "UC-10<br>Mengunduh Hasil")
uc("uc-u09", 560, 1310, 230, 64, "UC-09<br>Mengirim ke WhatsApp")
uc("uc-u11", 560, 1430, 230, 64, "UC-11<br>Menghubungkan Akun WhatsApp")

# --- Asosiasi ---
for t in ["uc-u01", "uc-u02", "uc-u06", "uc-u09", "uc-u10", "uc-u11"]:
    cells1.append(edge(f"as-{t}", "actor-user", t, STY_ASSOC))
for t in ["uc-a01", "uc-a02", "uc-a03", "uc-a04", "uc-a07", "uc-a08",
          "uc-a09", "uc-a11", "uc-a12"]:
    cells1.append(edge(f"as-{t}", "actor-admin", t, STY_ASSOC))
cells1.append(edge("as-wa1", "actor-wa", "uc-u09", STY_ASSOC))
cells1.append(edge("as-wa2", "actor-wa", "uc-u11", STY_ASSOC))
cells1.append(edge("as-sch", "actor-sched", "uc-a13", STY_ASSOC,
                   exitp=(0.5, 0.5), entryp=(1, 0.5)))

# --- Generalisasi (kamera/galeri -> Mengambil Foto) ---
cells1.append(edge("gen1", "uc-u03", "uc-u02", STY_GENERAL))
cells1.append(edge("gen2", "uc-u04", "uc-u02", STY_GENERAL))

# --- Include / Extend Pengguna ---
cells1.append(edge("inc-u1", "uc-u02", "uc-u05", STY_INCLUDE, INC,
                   exitp=(1, 0.5), entryp=(0, 0.5)))
cells1.append(edge("ext-u1", "uc-u04", "uc-u03", STY_EXTEND, EXT,
                   exitp=(0, 0.5), entryp=(1, 0.5)))
cells1.append(edge("ext-u2", "uc-u05", "uc-u03", STY_EXTEND, EXT,
                   exitp=(0.5, 1), entryp=(0.5, 1)))
cells1.append(edge("ext-u3", "uc-u11", "uc-u09", STY_EXTEND, EXT,
                   exitp=(0.5, 0), entryp=(0.5, 1)))
cells1.append(edge("ext-u4", "uc-u07", "uc-u06", STY_EXTEND, EXT,
                   exitp=(0, 0.5), entryp=(1, 0.5)))
cells1.append(edge("ext-u5", "uc-u08", "uc-u06", STY_EXTEND, EXT,
                   exitp=(0, 0.5), entryp=(1, 0.5)))

# --- Include / Extend Admin (brief 4.2) ---
cells1.append(edge("inc-a1", "uc-a04", "uc-a05", STY_INCLUDE, INC,
                   exitp=(1, 0.5), entryp=(0, 0.5)))
cells1.append(edge("inc-a2", "uc-a04", "uc-a06", STY_INCLUDE, INC,
                   exitp=(1, 0.5), entryp=(0, 0.5)))
cells1.append(edge("ext-a1", "uc-a10", "uc-a09", STY_EXTEND, EXT,
                   exitp=(0, 0.5), entryp=(1, 0.5)))

# --- Catatan ---
cells1.append(vertex("note-auth", STY_NOTE, 1240, 60, 260, 80,
                     "Semua use case kecuali Login Admin<br>memerlukan autentikasi."))
cells1.append(edge("nl-auth", "note-auth", "bound", STY_NOTE_LINK))
cells1.append(vertex("note-cron", STY_NOTE, 1200, 1620, 300, 70,
                     "Batas hari mengikuti nilai dari Mengatur Masa Simpan Sesi "
                     "(default 14 hari). Hanya file foto yang dihapus, "
                     "data sesi tetap tersimpan."))
cells1.append(edge("nl-cron", "note-cron", "uc-a12", STY_NOTE_LINK,
                   points=[(1180, 1655), (1180, 1100)],
                   exitp=(0, 0.5), entryp=(1, 0.5)))

PAGE1 = "\n".join(cells1)

# ---------------------------------------------------------------------------
# TAB 2 — Activity Diagram swimlane gabungan
# ---------------------------------------------------------------------------

cells2 = []
cells2.append(vertex("ln-user", STY_LANE, 20, 20, 400, 2400, "Pengguna"))
cells2.append(vertex("ln-sys", STY_LANE, 420, 20, 360, 2400, "Sistem Memoire"))
cells2.append(vertex("ln-sch", STY_LANE, 780, 20, 300, 2400, "Scheduler"))

def vx(cid, style, x, y, w, h, text=""):
    cells2.append(vertex(cid, style, x, y, w, h, text))

# --- Blok A: Alur Pengguna (mengikuti diagram aktivitas lama) ---
vx("b1", STY_INIT, 210, 60, 20, 20)
vx("b2", STY_ADM, 94, 110, 252, 53, "Pilih template photostrip")
vx("b3", STY_SYS, 480, 110, 240, 53,
   "Siapkan slot foto<br><font style='font-weight:normal'>sesuai template</font>")
vx("b4", STY_DEC_NULL, 215, 195, 29, 29)                       # merge M1
vx("b5", STY_DEC, 136, 260, 168, 62, "Sumber foto?")
vx("b6", STY_ADM, 30, 365, 170, 53, "Ambil dengan kamera")
vx("b7", STY_ADM, 230, 365, 170, 53, "Unggah dari galeri")
vx("b8", STY_DEC_NULL, 215, 441, 29, 29)                       # merge M2
vx("b9", STY_OBJ, 290, 505, 84, 31, "Foto")
vx("b10", STY_DEC, 528, 560, 144, 62, "Slot penuh?")
vx("b11", STY_SYS, 480, 660, 240, 53, "Simpan foto ke slot")
vx("b12", STY_SYS, 480, 750, 240, 53, "Susun photostrip")
vx("b13", STY_OBJ, 560, 822, 108, 31, "Photostrip")
vx("b14", STY_SYS, 480, 885, 240, 53, "Tampilkan photostrip")
vx("b15", STY_DEC, 130, 1000, 180, 62, "Hasil sudah sesuai?")
vx("b16", STY_ADM, 30, 1095, 170, 53, "Ambil ulang foto")
vx("b17", STY_ADM, 230, 1095, 170, 53, "Hias stiker/emoji")
vx("b18", STY_SYS, 480, 1095, 240, 53,
   "Terapkan hiasan<br><font style='font-weight:normal'>memperbarui photostrip</font>")
vx("b19", STY_DEC_NULL, 227, 1165, 29, 29)                     # merge M3
vx("b20", STY_DEC, 130, 1215, 180, 62, "Pilih tindakan?")
vx("b21", STY_ADM, 30, 1315, 170, 53, "Hubungkan WhatsApp")
vx("b22", STY_ADM, 30, 1400, 170, 53, "Isi nomor WhatsApp yang dituju")
vx("b23", STY_SYS, 480, 1400, 240, 53, "Kirim photostrip ke WhatsApp")
vx("b24", STY_ADM, 240, 1315, 170, 53, "Download hasil")
vx("b25", STY_SYS, 480, 1315, 240, 53, "File terdownload")
vx("b26", STY_FINAL, 208, 1330, 24, 24)

# --- Blok B: Alur Admin ---
vx("c1", STY_INIT, 210, 1470, 20, 20)
vx("c2", STY_ADM, 94, 1550, 252, 53, "Buka halaman login admin")
vx("c3", STY_SYS, 480, 1550, 240, 53, "Tampilkan form login")
vx("c4", STY_DEC_NULL, 215, 1640, 29, 29)                      # merge M4
vx("c5", STY_ADM, 94, 1700, 252, 53, "Isi username dan password")
vx("c6", STY_ADM, 94, 1790, 252, 53, "Klik \u201cLogin\u201d")
vx("c7", STY_SYS, 480, 1790, 240, 53, "Verifikasi kredensial")
vx("c8", STY_DEC, 516, 1880, 168, 62, "Kredensial benar?")
vx("c9", STY_SYS, 480, 1990, 240, 62,
   "Tampilkan pesan<br>\u201cUsername atau password salah\u201d")
vx("c10", STY_SYS, 480, 2100, 240, 53, "Mulai sesi login admin")
vx("c11", STY_ADM, 94, 2100, 252, 62,
   "Kelola template, riwayat sesi,<br>dan pengaturan")
vx("c12", STY_ADM, 94, 2200, 252, 53, "Klik \u201cLogout\u201d")
vx("c13", STY_SYS, 480, 2200, 240, 53, "Akhiri sesi login admin")
vx("c14", STY_FINAL, 208, 2300, 24, 24)

# --- Blok C: Alur Scheduler ---
vx("d1", STY_INIT, 920, 60, 20, 20)
vx("d2", STY_SCH, 830, 110, 200, 53, "Picu job harian")
vx("d3", STY_SYS, 830, 200, 200, 62, "Baca masa simpan<br>(N hari, default 14)")
vx("d4", STY_SYS, 830, 300, 200, 62, "Cari sesi kedaluwarsa<br>yang file belum dihapus")
vx("d5", STY_DEC, 860, 400, 140, 70, "Ada sesi<br>kedaluwarsa?")
vx("d6", STY_DEC_NULL, 915, 505, 29, 29)                       # merge M5
vx("d7", STY_SYS, 830, 570, 200, 53, "Ambil sesi berikutnya")
vx("d8", STY_SYS, 830, 660, 200, 62, "Hapus file foto sesi<br>(raw, lokal, final)")
vx("d9", STY_DEC, 860, 760, 140, 70, "Penghapusan<br>berhasil?")
vx("d10", STY_SYS, 830, 870, 200, 62, "Catat error, lanjut ke<br>sesi berikutnya")
vx("d11", STY_SYS, 830, 970, 200, 62, "Tandai file sesi<br>sudah dihapus")
vx("d12", STY_DEC_NULL, 915, 1070, 29, 29)                     # merge M6
vx("d13", STY_DEC, 860, 1130, 140, 70, "Masih ada<br>sesi lain?")
vx("d14", STY_SYS, 830, 1240, 200, 62, "Catat jumlah sesi<br>yang diproses")
vx("d15", STY_FINAL, 918, 1340, 24, 24)

# --- Edge blok A ---
edges2 = [
    ("e1",  "b1", "b2",  "", None,               ((0.5, 1), (0.5, 0))),
    ("e2",  "b2", "b3",  "", None,               ((1, 0.5), (0, 0.5))),
    ("e3",  "b3", "b4",  "", [(620, 210)],       ((0.5, 1), (1, 0.5))),
    ("e4",  "b4", "b5",  "", None,               ((0.5, 1), (0.5, 0))),
    ("e5",  "b5", "b6",  "[kamera]", [(128, 291)],   ((0, 0.5), (0.5, 0))),
    ("e6",  "b5", "b7",  "[galeri]", [(344, 291)],   ((1, 0.5), (0.5, 0))),
    ("e7",  "b6", "b8",  "", [(115, 456)],       ((0.5, 1), (0, 0.5))),
    ("e8",  "b7", "b8",  "", [(315, 456)],       ((0.5, 1), (1, 0.5))),
    ("e9",  "b8", "b9",  "", [(236, 520)],       ((0.5, 1), (0, 0.5))),
    ("e10", "b9", "b10", "", [(620, 520)],       ((1, 0.5), (0.5, 0))),
    ("e11", "b10", "b11", "[belum]", None,       ((0.5, 1), (0.5, 0))),
    ("e12", "b10", "b12", "[penuh]", [(476, 591), (476, 776)], ((0, 0.5), (0, 0.5))),
    ("e13", "b11", "b4",  "", [(770, 686), (770, 210)], ((1, 0.5), (1, 0.5))),
    ("e14", "b12", "b13", "", None,              ((0.5, 1), (0.5, 0))),
    ("e15", "b13", "b14", "", None,              ((0.5, 1), (0.5, 0))),
    ("e16", "b14", "b15", "", [(620, 975), (248, 975)], ((0.5, 1), (0.5, 0))),
    ("e17", "b15", "b16", "[ulang]", [(128, 1031)], ((0, 0.5), (0.5, 0))),
    ("e18", "b15", "b17", "[hias]", [(374, 1031)],  ((1, 0.5), (0.5, 0))),
    ("e19", "b16", "b4",  "", [(24, 1121), (24, 176), (236, 176)], ((0, 0.5), (0.5, 0))),
    ("e20", "b17", "b18", "", None,              ((1, 0.5), (0, 0.5))),
    ("e21", "b18", "b14", "", [(770, 1121), (770, 911)], ((1, 0.5), (1, 0.5))),
    ("e22", "b15", "b19", "[selesai]", None,     ((0.5, 1), (0.5, 0))),
    ("e23", "b19", "b20", "", None,              ((0.5, 1), (0.5, 0))),
    ("e24", "b20", "b21", "[kirim whatsapp]", [(128, 1246)], ((0, 0.5), (0.5, 0))),
    ("e25", "b20", "b24", "[download hasil]", [(374, 1246)], ((1, 0.5), (0.5, 0))),
    ("e26", "b20", "b26", "[selesai]", None,     ((0.5, 1), (0.5, 0))),
    ("e27", "b21", "b22", "", None,              ((0.5, 1), (0.5, 0))),
    ("e28", "b22", "b23", "", None,              ((1, 0.5), (0, 0.5))),
    ("e29", "b23", "b19", "", [(776, 1426), (776, 1179)], ((1, 0.5), (1, 0.5))),
    ("e30", "b24", "b25", "", None,              ((1, 0.5), (0, 0.5))),
    ("e31", "b25", "b19", "", [(764, 1341), (764, 1179)], ((1, 0.5), (1, 0.5))),
]

# --- Edge blok B (login admin) ---
edges2 += [
    ("f1",  "c1", "c2",  "", None, ((0.5, 1), (0.5, 0))),
    ("f2",  "c2", "c3",  "", None, ((1, 0.5), (0, 0.5))),
    ("f3",  "c3", "c4",  "", [(230, 1621)], ((0.5, 1), (0.5, 0))),
    ("f4",  "c4", "c5",  "", None, ((0.5, 1), (0.5, 0))),
    ("f5",  "c5", "c6",  "", None, ((0.5, 1), (0.5, 0))),
    ("f6",  "c6", "c7",  "", None, ((1, 0.5), (0, 0.5))),
    ("f7",  "c7", "c8",  "", None, ((0.5, 1), (0.5, 0))),
    ("f8",  "c8", "c9",  "[salah]", [(470, 1911), (470, 2021)], ((0, 0.5), (0, 0.5))),
    ("f9",  "c9", "c4",  "", [(360, 2021), (360, 1655)], ((0, 0.5), (1, 0.5))),
    ("f10", "c8", "c10", "[benar]", None, ((0.5, 1), (0.5, 0))),
    ("f11", "c10", "c11", "", None, ((0, 0.5), (1, 0.5))),
    ("f12", "c11", "c12", "", None, ((0.5, 1), (0.5, 0))),
    ("f13", "c12", "c13", "", None, ((1, 0.5), (0, 0.5))),
    ("f14", "c13", "c14", "", [(220, 2280)], ((0.5, 1), (0.5, 0))),
]

# --- Edge blok C (scheduler) ---
edges2 += [
    ("g1",  "d1", "d2",  "", None, ((0.5, 1), (0.5, 0))),
    ("g2",  "d2", "d3",  "", None, ((0.5, 1), (0.5, 0))),
    ("g3",  "d3", "d4",  "", None, ((0.5, 1), (0.5, 0))),
    ("g4",  "d4", "d5",  "", None, ((0.5, 1), (0.5, 0))),
    ("g5",  "d5", "d15", "[tidak ada]", [(820, 435), (820, 1352)], ((0, 0.5), (0, 0.5))),
    ("g6",  "d5", "d6",  "[ada]", None, ((0.5, 1), (0.5, 0))),
    ("g7",  "d6", "d7",  "", None, ((0.5, 1), (0.5, 0))),
    ("g8",  "d7", "d8",  "", None, ((0.5, 1), (0.5, 0))),
    ("g9",  "d8", "d9",  "", None, ((0.5, 1), (0.5, 0))),
    ("g10", "d9", "d10", "[gagal]", [(810, 795), (810, 901)], ((0, 0.5), (0, 0.5))),
    ("g11", "d9", "d11", "[berhasil]", [(1045, 795), (1045, 1001)], ((1, 0.5), (1, 0.5))),
    ("g12", "d10", "d12", "", None, ((0.5, 1), (0.5, 0))),
    ("g13", "d11", "d12", "", None, ((0.5, 1), (0.5, 0))),
    ("g14", "d12", "d13", "", None, ((0.5, 1), (0.5, 0))),
    ("g15", "d13", "d6", "[ya]", [(1060, 1165), (1060, 520)], ((1, 0.5), (1, 0.5))),
    ("g16", "d13", "d14", "[tidak]", None, ((0.5, 1), (0.5, 0))),
    ("g17", "d14", "d15", "", None, ((0.5, 1), (0.5, 0))),
]

for e in edges2:
    eid, s, t, lbl, pts = e[0], e[1], e[2], e[3], e[4]
    if len(e) == 7:
        (ex_, ey_), (enx, eny) = e[5], e[6]
    else:
        (ex_, ey_), (enx, eny) = e[5]
    cells2.append(edge(eid, s, t, STY_CTRL, lbl, pts,
                       exitp=(ex_, ey_), entryp=(enx, eny)))

PAGE2 = "\n".join(cells2)

# ---------------------------------------------------------------------------
# TAB 3 — Use Case Description (Pengguna + Admin)
# ---------------------------------------------------------------------------

P, A, S = "Pengguna", "Admin", "Scheduler"

def uc_table(rows, title):
    tr = ""
    for field, content in rows:
        tr += ('<tr>'
               '<td style="background-color:#EDE9FE;font-weight:bold;width:130px;'
               'padding:4px 6px;border:1px solid #CCCCCC;vertical-align:top;">'
               + field + '</td>'
               '<td style="padding:4px 6px;border:1px solid #CCCCCC;vertical-align:top;">'
               + content + '</td></tr>')
    return ('<table style="border-collapse:collapse;width:100%;font-size:11px;">'
            '<tr><td colspan="2" style="background-color:#1A7F9C;color:#FFFFFF;'
            'font-weight:bold;font-size:13px;padding:6px;border:1px solid #CCCCCC;">'
            + title + '</td></tr>' + tr + '</table>')

def ol(items):
    return "<ol>" + "".join("<li>" + i + "</li>" for i in items) + "</ol>"

T = []  # (html, perkiraan tinggi)

T.append((uc_table([
    ("Nama", "Login Admin"),
    ("Aktor", A),
    ("Deskripsi", "Admin masuk ke panel admin dengan username dan password."),
    ("Prasyarat", "Akun admin sudah tersedia."),
    ("Alur Utama", ol(["Admin membuka halaman login.", "Sistem menampilkan form login.",
        "Admin mengisi username dan password.", "Admin mengklik \u201cLogin\u201d.",
        "Sistem memverifikasi kredensial.", "Sistem memulai sesi login.",
        "Sistem menampilkan halaman admin."])),
    ("Alur Alternatif", "5a) Kredensial salah: sistem menampilkan pesan \u201cUsername atau password salah\u201d, kembali ke langkah 3.<br/>3a) Kolom kosong: sistem menandai kolom yang wajib diisi."),
    ("Pascakondisi (berhasil)", "Admin terautentikasi dan dapat mengakses fitur admin."),
    ("Pascakondisi (gagal)", "Admin tetap di halaman login."),
], "Login Admin"), 420))

T.append((uc_table([
    ("Nama", "Logout Admin"),
    ("Aktor", A),
    ("Deskripsi", "Admin mengakhiri sesi login."),
    ("Prasyarat", "Admin sudah login."),
    ("Alur Utama", ol(["Admin mengklik \u201cLogout\u201d.", "Sistem mengakhiri sesi login.",
        "Sistem menampilkan halaman login."])),
    ("Alur Alternatif", "2a) Sesi sudah berakhir sebelumnya: sistem langsung menampilkan halaman login."),
    ("Pascakondisi (berhasil)", "Sesi login berakhir, halaman admin tidak dapat diakses tanpa login ulang."),
    ("Pascakondisi (gagal)", "-"),
], "Logout Admin"), 340))

T.append((uc_table([
    ("Nama", "Memilih Template Photostrip"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna memilih layout dan desain frame template photostrip."),
    ("Prasyarat", "Aplikasi berjalan dan backend terhubung."),
    ("Alur Utama", ol(["Pengguna membuka halaman template.",
        "Sistem menampilkan tab layout (1\u00d73, 1\u00d74, 2\u00d72).",
        "Pengguna memilih satu tab layout.",
        "Sistem menampilkan desain frame template pada tab tersebut.",
        "Pengguna memilih salah satu desain.", "Pengguna menekan \u201cLanjut\u201d."])),
    ("Alur Alternatif", "4a) Belum ada template pada tab: sistem menampilkan pesan kosong.<br/>6a) Belum memilih desain: tombol \u201cLanjut\u201d terkunci."),
    ("Pascakondisi (berhasil)", "Template terpilih tersimpan pada sesi baru."),
    ("Pascakondisi (gagal)", "Pengguna tetap di halaman template."),
], "UC-01 Memilih Template Photostrip"), 420))

T.append((uc_table([
    ("Nama", "Mengambil Foto"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna mengisi seluruh slot foto sesuai template yang dipilih."),
    ("Prasyarat", "Template sudah dipilih dan sesi aktif."),
    ("Alur Utama", ol(["Pengguna memilih sumber foto.",
        "Pengguna mengambil/mengunggah foto hingga seluruh slot terisi.",
        "Sistem menyusun photostrip dari foto-foto tersebut.",
        "Sistem menampilkan hasil untuk ditinjau."])),
    ("Alur Alternatif", "1a) Kamera tidak terdeteksi: sistem menampilkan pesan error dan tombol coba lagi.<br/>2a) File galeri tidak valid/melebihi 15MB: sistem menolak dengan pesan jelas."),
    ("Pascakondisi (berhasil)", "Seluruh slot terisi dan photostrip tersusun."),
    ("Pascakondisi (gagal)", "Slot tidak terisi penuh, photostrip tidak tersusun."),
], "UC-02 Mengambil Foto"), 380))

T.append((uc_table([
    ("Nama", "Mengambil Foto dengan Kamera"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna mengambil foto secara langsung dari kamera dengan countdown."),
    ("Prasyarat", "Kamera/webcam tersedia dan diizinkan oleh browser."),
    ("Alur Utama", ol(["Pengguna memilih device kamera dan durasi countdown (3/5 detik).",
        "Pengguna menekan \u201cAmbil gambar\u201d.",
        "Sistem menampilkan countdown per slot.",
        "Sistem menangkap frame dan mengirimkannya ke backend.",
        "Sistem menandai slot terisi dan melanjutkan ke slot berikutnya."])),
    ("Alur Alternatif", "2a) Kamera terputus di tengah sesi: sistem menampilkan notifikasi dan meminta memilih ulang device."),
    ("Pascakondisi (berhasil)", "Frame tersimpan di backend dan slot bertambah."),
    ("Pascakondisi (gagal)", "Slot kosong, pengguna dapat mencoba lagi."),
], "UC-03 Mengambil Foto dengan Kamera"), 400))

T.append((uc_table([
    ("Nama", "Mengunggah Foto dari Galeri"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna mengunggah file gambar lokal untuk mengisi slot foto."),
    ("Prasyarat", "Sesi aktif dengan jalur sumber Galeri."),
    ("Alur Utama", ol(["Pengguna memilih/menarik file gambar (JPG/PNG/WebP, maks 15MB).",
        "Sistem memvalidasi tipe dan ukuran file.",
        "Sistem menyimpan foto dan menandai slot terisi.",
        "Setelah slot terakhir terisi, sistem menyusun photostrip."])),
    ("Alur Alternatif", "2a) File bukan gambar atau rusak: sistem menolak dengan pesan jelas."),
    ("Pascakondisi (berhasil)", "Foto tersimpan pada slot terkait."),
    ("Pascakondisi (gagal)", "File ditolak, slot tetap kosong."),
], "UC-04 Mengunggah Foto dari Galeri"), 380))

T.append((uc_table([
    ("Nama", "Menyusun Photostrip"),
    ("Aktor", P),
    ("Deskripsi", "Sistem menyusun foto-foto menjadi satu photostrip berframe template."),
    ("Prasyarat", "Seluruh slot terisi."),
    ("Alur Utama", ol(["Sistem memvalidasi jumlah foto sesuai slot template.",
        "Sistem me-resize tiap foto ke area slot (fit: cover).",
        "Sistem menempelkan frame PNG di atas foto.",
        "Sistem menyimpan hasil final dan menandai sesi selesai."])),
    ("Alur Alternatif", "1a) Jumlah foto tidak sesuai: composite ditolak."),
    ("Pascakondisi (berhasil)", "File photostrip final tersimpan di server."),
    ("Pascakondisi (gagal)", "Sesi tetap in_progress, pengguna dapat memperbaiki."),
], "UC-05 Menyusun Photostrip"), 380))

T.append((uc_table([
    ("Nama", "Meninjau Hasil Photostrip"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna melihat hasil photostrip final sebelum dibagikan."),
    ("Prasyarat", "Photostrip sudah tersusun."),
    ("Alur Utama", ol(["Sistem menampilkan preview photostrip.", "Pengguna meninjau hasil.",
        "Pengguna memilih tindakan lanjutan (ambil ulang, hias, kirim, unduh, selesai)."])),
    ("Alur Alternatif", "-"),
    ("Pascakondisi (berhasil)", "Pengguna melanjutkan ke tindakan pilihan."),
    ("Pascakondisi (gagal)", "-"),
], "UC-06 Meninjau Hasil Photostrip"), 340))

T.append((uc_table([
    ("Nama", "Mengambil Ulang Foto"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna mengulang sesi capture dengan template yang sama."),
    ("Prasyarat", "Pengguna berada di halaman review."),
    ("Alur Utama", ol(["Pengguna menekan \u201cAmbil ulang\u201d.",
        "Sistem membuat sesi baru dengan template dan sumber yang sama.",
        "Sistem mengarahkan pengguna kembali ke halaman preview."])),
    ("Alur Alternatif", "-"),
    ("Pascakondisi (berhasil)", "Sesi baru aktif, sesi lama tetap tersimpan."),
    ("Pascakondisi (gagal)", "-"),
], "UC-07 Mengambil Ulang Foto"), 340))

T.append((uc_table([
    ("Nama", "Menghias dengan Stiker/Emoji"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna menambahkan stiker/emoji pada photostrip hasil."),
    ("Prasyarat", "Photostrip final sudah ada."),
    ("Alur Utama", ol(["Pengguna membuka halaman dekorasi.",
        "Pengguna memilih stiker/emoji dan mengatur posisi, ukuran, dan rotasi.",
        "Pengguna menekan \u201cTerapkan\u201d.",
        "Sistem melakukan composite ulang dari foto asli beserta dekorasi."])),
    ("Alur Alternatif", "4a) Pengguna membatalkan: dekorasi tidak disimpan."),
    ("Pascakondisi (berhasil)", "Photostrip final diperbarui dengan dekorasi."),
    ("Pascakondisi (gagal)", "Photostrip final tidak berubah."),
], "UC-08 Menghias dengan Stiker/Emoji"), 380))

T.append((uc_table([
    ("Nama", "Mengirim ke WhatsApp"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna mengirim photostrip ke nomor WhatsApp tujuan."),
    ("Prasyarat", "Akun WhatsApp pengirim sudah terhubung di server."),
    ("Alur Utama", ol(["Pengguna membuka modal kirim WhatsApp.",
        "Pengguna mengisi nomor tujuan.",
        "Sistem menormalkan nomor (08xx/+62xx/8xx \u2192 62xx).",
        "Sistem mengirim gambar + caption via akun pengirim.",
        "Sistem menampilkan status terkirim."])),
    ("Alur Alternatif", "2a) Nomor tidak valid: sistem menolak dengan pesan.<br/>4a) Pengiriman gagal: sistem menampilkan badge gagal, pengguna dapat mengirim ulang."),
    ("Pascakondisi (berhasil)", "Gambar terkirim ke nomor tujuan."),
    ("Pascakondisi (gagal)", "File tetap aman di server, tidak ada yang terkirim."),
], "UC-09 Mengirim ke WhatsApp"), 400))

T.append((uc_table([
    ("Nama", "Mengunduh Hasil"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna mengunduh file photostrip final lewat browser."),
    ("Prasyarat", "Photostrip final sudah ada."),
    ("Alur Utama", ol(["Pengguna menekan \u201cDownload Hasil\u201d.",
        "Sistem menyiapkan file dari server.", "Browser mengunduh file."])),
    ("Alur Alternatif", "2a) Unduhan gagal: sistem menampilkan pesan error dan pengguna dapat mencoba lagi."),
    ("Pascakondisi (berhasil)", "File tersimpan di perangkat pengguna."),
    ("Pascakondisi (gagal)", "Tidak ada file terunduh."),
], "UC-10 Mengunduh Hasil"), 340))

T.append((uc_table([
    ("Nama", "Menghubungkan Akun WhatsApp"),
    ("Aktor", P),
    ("Deskripsi", "Pengguna menautkan akun WhatsApp pengirim lewat scan QR di server."),
    ("Prasyarat", "Backend berjalan dan sesi WA belum terhubung."),
    ("Alur Utama", ol(["Pengguna membuka halaman /whatsapp.",
        "Sistem menerbitkan QR.",
        "Pengguna memindai QR dari HP (Perangkat Tertaut).",
        "Sistem menyimpan kredensial dan menandai terhubung.",
        "Sistem mengembalikan pengguna ke halaman sebelumnya."])),
    ("Alur Alternatif", "3a) QR kedaluwarsa: pengguna menekan \u201cRefresh QR\u201d (cooldown 10 detik)."),
    ("Pascakondisi (berhasil)", "Akun terhubung; boot berikutnya auto-reconnect."),
    ("Pascakondisi (gagal)", "Akun belum terhubung, kirim WhatsApp ditolak."),
], "UC-11 Menghubungkan Akun WhatsApp"), 380))

T.append((uc_table([
    ("Nama", "Melihat Daftar Template"),
    ("Aktor", A),
    ("Deskripsi", "Admin melihat seluruh template photostrip, baik aktif maupun nonaktif."),
    ("Prasyarat", "Admin sudah login."),
    ("Alur Utama", ol(["Admin membuka menu Template.",
        "Sistem menampilkan daftar template berisi pratinjau frame, nama, layout, jumlah slot, dan status aktif/nonaktif.",
        "Admin dapat memfilter berdasarkan layout (1\u00d73, 1\u00d74, 2\u00d72)."])),
    ("Alur Alternatif", "2a) Belum ada template: sistem menampilkan pesan daftar kosong."),
    ("Pascakondisi (berhasil)", "Daftar template tampil."),
    ("Pascakondisi (gagal)", "Sistem menampilkan pesan gagal memuat data."),
], "Melihat Daftar Template"), 380))

T.append((uc_table([
    ("Nama", "Menambah Template"),
    ("Aktor", A),
    ("Deskripsi", "Admin menambahkan template baru dengan mengunggah frame PNG dan mengisi koordinat slot foto."),
    ("Prasyarat", "Admin sudah login."),
    ("Alur Utama", ol(["Admin membuka menu Template dan memilih \u201cTambah Template\u201d.",
        "Sistem menampilkan form.",
        "Admin mengisi nama, slug, tipe layout, dan jumlah slot.",
        "Admin mengunggah frame PNG (include: Mengunggah Frame PNG).",
        "Sistem membaca dimensi PNG dan mengisi ukuran canvas otomatis.",
        "Admin mengisi koordinat x, y, lebar, tinggi tiap slot (include: Mengisi Koordinat Slot).",
        "Admin mengklik \u201cSimpan\u201d.", "Sistem memvalidasi data.",
        "Sistem menyimpan file PNG dan data template dengan status aktif.",
        "Sistem menampilkan notifikasi berhasil."])),
    ("Alur Alternatif", "4a) File bukan PNG atau rusak: sistem menolak dengan pesan error, kembali ke langkah 4.<br/>8a) Slug sudah dipakai: error, kembali ke langkah 3.<br/>8b) Jumlah koordinat tidak sama dengan jumlah slot: error, kembali ke langkah 6.<br/>8c) Slot di luar batas canvas: error pada slot terkait, kembali ke langkah 6.<br/>8d) Kombinasi layout dan jumlah slot tidak didukung: error, kembali ke langkah 3.<br/>*a) Admin membatalkan kapan saja: tidak ada yang disimpan."),
    ("Pascakondisi (berhasil)", "Template tersimpan, aktif, dan tampil di layar pemilihan template pengguna sesuai tab layoutnya."),
    ("Pascakondisi (gagal)", "Tidak ada data atau file yang tersimpan."),
], "Menambah Template"), 560))

T.append((uc_table([
    ("Nama", "Mengunggah Frame PNG"),
    ("Aktor", A),
    ("Deskripsi", "Admin mengunggah file PNG frame template (bagian dari Menambah Template)."),
    ("Prasyarat", "Form template sedang terbuka."),
    ("Alur Utama", ol(["Admin memilih file PNG.",
        "Sistem memeriksa tipe dan keutuhan file.",
        "Sistem membaca dimensi (lebar \u00d7 tinggi).",
        "Sistem mengisi ukuran canvas otomatis."])),
    ("Alur Alternatif", "2a) Bukan PNG atau rusak: sistem menolak dan meminta file lain."),
    ("Pascakondisi (berhasil)", "File terpilih dan ukuran canvas terisi."),
    ("Pascakondisi (gagal)", "Tidak ada file yang dipilih."),
], "Mengunggah Frame PNG"), 360))

T.append((uc_table([
    ("Nama", "Mengisi Koordinat Slot"),
    ("Aktor", A),
    ("Deskripsi", "Admin mengisi posisi dan ukuran area foto (dalam piksel) untuk setiap slot, sesuai lubang transparan pada frame PNG."),
    ("Prasyarat", "Jumlah slot sudah diisi dan frame PNG sudah diunggah."),
    ("Alur Utama", ol(["Sistem menampilkan satu baris input per slot.",
        "Admin mengisi x, y, lebar, tinggi tiap slot (relatif terhadap kiri-atas canvas).",
        "Sistem menerima isian."])),
    ("Alur Alternatif", "2a) Nilai bukan angka atau negatif: sistem menandai input tidak valid."),
    ("Pascakondisi (berhasil)", "Koordinat seluruh slot terisi."),
    ("Pascakondisi (gagal)", "Koordinat belum lengkap, template tidak dapat disimpan."),
], "Mengisi Koordinat Slot"), 380))

T.append((uc_table([
    ("Nama", "Mengubah Template"),
    ("Aktor", A),
    ("Deskripsi", "Admin mengubah data template yang sudah ada (nama, slug, layout, jumlah slot, frame PNG, koordinat slot)."),
    ("Prasyarat", "Admin sudah login, template sudah ada."),
    ("Alur Utama", ol(["Admin memilih template dari daftar dan mengklik \u201cUbah\u201d.",
        "Sistem menampilkan form berisi data saat ini.",
        "Admin mengubah data yang diperlukan.",
        "Admin mengklik \u201cSimpan\u201d.",
        "Sistem memvalidasi data dengan aturan yang sama seperti Menambah Template.",
        "Sistem menyimpan perubahan.", "Sistem menampilkan notifikasi berhasil."])),
    ("Alur Alternatif", "5a) Validasi gagal: sistem menampilkan error, kembali ke langkah 3.<br/>*a) Admin membatalkan: tidak ada perubahan."),
    ("Pascakondisi (berhasil)", "Template diperbarui. Hasil final sesi lama tidak ikut berubah karena sudah tersimpan sebagai file."),
    ("Pascakondisi (gagal)", "Data template lama tetap utuh."),
], "Mengubah Template"), 420))

T.append((uc_table([
    ("Nama", "Menonaktifkan/Mengaktifkan Template"),
    ("Aktor", A),
    ("Deskripsi", "Admin menyembunyikan atau menampilkan kembali template di layar pengguna (soft delete lewat is_active)."),
    ("Prasyarat", "Admin sudah login, template sudah ada."),
    ("Alur Utama", ol(["Admin memilih template dan mengklik tombol nonaktifkan atau aktifkan.",
        "Sistem meminta konfirmasi.", "Admin mengonfirmasi.",
        "Sistem mengubah status is_active.", "Sistem menampilkan status terbaru."])),
    ("Alur Alternatif", "3a) Admin membatalkan: status tidak berubah."),
    ("Pascakondisi (berhasil)", "Template nonaktif tidak muncul di layar pengguna. Sesi lama yang merujuk template tersebut tetap aman."),
    ("Pascakondisi (gagal)", "Status tidak berubah."),
], "Menonaktifkan/Mengaktifkan Template"), 380))

T.append((uc_table([
    ("Nama", "Melihat Riwayat Sesi"),
    ("Aktor", A),
    ("Deskripsi", "Admin melihat daftar sesi photobooth yang pernah berlangsung (read-only)."),
    ("Prasyarat", "Admin sudah login."),
    ("Alur Utama", ol(["Admin membuka menu Riwayat Sesi.",
        "Sistem menampilkan daftar sesi berisi thumbnail hasil, tanggal, template, sumber (kamera/galeri), dan status.",
        "Admin dapat menelusuri daftar (urut terbaru)."])),
    ("Alur Alternatif", "2a) Belum ada sesi: pesan daftar kosong.<br/>2b) File foto sudah dihapus oleh Scheduler: baris tetap tampil dengan keterangan \u201cFoto sudah dihapus\u201d tanpa thumbnail."),
    ("Pascakondisi (berhasil)", "Riwayat tampil, tidak ada data yang berubah."),
    ("Pascakondisi (gagal)", "Pesan gagal memuat data."),
], "Melihat Riwayat Sesi"), 400))

T.append((uc_table([
    ("Nama", "Mengunduh Ulang Hasil"),
    ("Aktor", A),
    ("Deskripsi", "Admin mengunduh file photostrip final dari sebuah sesi (extend dari Melihat Riwayat Sesi)."),
    ("Prasyarat", "Admin berada di Riwayat Sesi dan file final sesi masih ada."),
    ("Alur Utama", ol(["Admin mengklik \u201cUnduh\u201d pada sebuah sesi.",
        "Sistem mengambil file final.", "Browser mengunduh file."])),
    ("Alur Alternatif", "2a) File sudah dihapus oleh Scheduler: sistem menampilkan pesan bahwa file tidak tersedia lagi."),
    ("Pascakondisi (berhasil)", "File tersimpan di perangkat admin."),
    ("Pascakondisi (gagal)", "Pesan error, tidak ada file terunduh."),
], "Mengunduh Ulang Hasil"), 360))

T.append((uc_table([
    ("Nama", "Mengatur Caption WhatsApp"),
    ("Aktor", A),
    ("Deskripsi", "Admin mengubah teks caption yang dikirim bersama gambar ke WhatsApp pengguna."),
    ("Prasyarat", "Admin sudah login."),
    ("Alur Utama", ol(["Admin membuka menu Pengaturan.",
        "Sistem menampilkan caption saat ini (awal: \u201cHai, ini hasil photonya. Terima kasih sudah mencoba!\u201d).",
        "Admin mengubah caption.", "Admin mengklik \u201cSimpan\u201d.",
        "Sistem memvalidasi.", "Sistem menyimpan caption.",
        "Sistem menampilkan notifikasi berhasil."])),
    ("Alur Alternatif", "5a) Caption kosong atau melebihi batas panjang: sistem menampilkan error, kembali ke langkah 3."),
    ("Pascakondisi (berhasil)", "Pengiriman WhatsApp berikutnya memakai caption baru."),
    ("Pascakondisi (gagal)", "Caption lama tetap dipakai."),
], "Mengatur Caption WhatsApp"), 400))

T.append((uc_table([
    ("Nama", "Mengatur Masa Simpan Sesi"),
    ("Aktor", A),
    ("Deskripsi", "Admin menentukan berapa hari file foto disimpan sebelum dihapus otomatis."),
    ("Prasyarat", "Admin sudah login."),
    ("Alur Utama", ol(["Admin membuka menu Pengaturan.",
        "Sistem menampilkan masa simpan saat ini (default 14 hari).",
        "Admin mengubah jumlah hari.", "Admin mengklik \u201cSimpan\u201d.",
        "Sistem memvalidasi.", "Sistem menyimpan nilai.",
        "Sistem menampilkan notifikasi berhasil."])),
    ("Alur Alternatif", "5a) Nilai bukan bilangan bulat atau kurang dari 1: error, kembali ke langkah 3."),
    ("Pascakondisi (berhasil)", "Job berikutnya memakai nilai baru."),
    ("Pascakondisi (gagal)", "Nilai lama tetap dipakai."),
], "Mengatur Masa Simpan Sesi"), 380))

T.append((uc_table([
    ("Nama", "Menghapus File Foto Kedaluwarsa"),
    ("Aktor", S),
    ("Deskripsi", "Job terjadwal harian menghapus file foto di storage untuk sesi yang lebih tua dari masa simpan. Data sesi di database tetap dipertahankan sebagai riwayat."),
    ("Prasyarat", "Masa simpan (N hari) tersedia di pengaturan."),
    ("Alur Utama", ol(["Scheduler memicu job harian.", "Sistem membaca masa simpan.",
        "Sistem mencari sesi lebih tua dari N hari yang filenya belum dihapus.",
        "Untuk setiap sesi, sistem menghapus file foto (raw, lokal, final).",
        "Sistem menandai file sesi sudah dihapus.",
        "Sistem mencatat jumlah sesi yang diproses."])),
    ("Alur Alternatif", "3a) Tidak ada sesi kedaluwarsa: job selesai tanpa perubahan.<br/>4a) Penghapusan file gagal: sistem mencatat error dan lanjut ke sesi berikutnya tanpa menghentikan job."),
    ("Pascakondisi (berhasil)", "File foto sesi kedaluwarsa hilang dari storage, baris sesi tetap ada."),
    ("Pascakondisi (gagal)", "Sesi yang gagal diproses akan dicoba lagi pada job berikutnya."),
], "Menghapus File Foto Kedaluwarsa"), 440))

# Grid 2 kolom; tinggi baris = max tinggi pasangan
cells3 = []
TAB_W, GAP, MARGIN = 620, 40, 40
page3_h = MARGIN
for i in range(0, len(T), 2):
    pair = T[i:i + 2]
    row_h = max(h for _, h in pair)
    y = page3_h
    for j, (tbl_html, h) in enumerate(pair):
        x = MARGIN + j * (TAB_W + GAP)
        cells3.append(vertex(f"desc-{i + j}",
                             'whiteSpace=wrap;html=1;align=left;verticalAlign=top;fontSize=11;',
                             x, y, TAB_W, h, tbl_html))
    page3_h += row_h + GAP
page3_w = MARGIN * 2 + TAB_W * 2 + GAP

PAGE3 = "\n".join(cells3)

# ---------------------------------------------------------------------------
# Rakit mxfile
# ---------------------------------------------------------------------------

def diagram_block(did, name, page_w, page_h, content):
    return (f'  <diagram id="{esc_attr(did)}" name="{esc_attr(name)}">\n'
            f'    <mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" '
            f'tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
            f'pageWidth="{page_w}" pageHeight="{page_h}" math="0" shadow="0">\n'
            f'      <root>\n'
            f'        <mxCell id="0" />\n'
            f'        <mxCell id="1" parent="0" />\n'
            f'{content}\n'
            f'      </root>\n'
            f'    </mxGraphModel>\n'
            f'  </diagram>')

xml_doc = ('<mxfile host="app.diagrams.net">\n'
           + diagram_block("ucd-all", "Use Case Diagram (All)", 1880, 1780, PAGE1) + "\n"
           + diagram_block("act-all", "Activity Diagram (All)", 1140, 2460, PAGE2) + "\n"
           + diagram_block("ucd-desc-all", "Use Case Description", page3_w, page3_h + 40, PAGE3) + "\n"
           + '</mxfile>\n')

with open(OUT, "w", encoding="utf-8") as f:
    f.write(xml_doc)

# --- Validasi 1: XML well-formed ---
xml.dom.minidom.parse(OUT)

# --- Validasi 2: semua source/target edge merujuk ID yang ada ---
import re
raw = open(OUT, encoding="utf-8").read()
ids = set(re.findall(r'id="([^"]+)"', raw))
missing = []
for m in re.finditer(r'<mxCell id="([^"]+)"[^>]*?(source="([^"]+)")?[^>]*?(target="([^"]+)")?[^>]*',
                     raw):
    sid, tid = m.group(3), m.group(5)
    for ref in (sid, tid):
        if ref and ref not in ids:
            missing.append((m.group(1), ref))
if missing:
    raise SystemExit(f"VALIDASI GAGAL, referensi hilang: {missing}")

n_cells = len(re.findall(r'<mxCell ', raw))
print(f"OK: {OUT} — XML valid, semua source/target konsisten, {n_cells} sel.")
