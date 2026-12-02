// Definisi rute aplikasi. Urutan layar mengikuti FLOW.md:
// Home -> TemplateSelect -> Customize (Modul F9: pilih border) -> popup
// SourceSelectModal di atas Customize (POST /sessions di sini) -> LivePreview
// -> Countdown (khusus Kamera) -> Review -> [opsional] Decorate (Modul F9 v2:
// tambah stiker/emoji SETELAH foto jadi) -> Done -> kembali ke Home.
//
// Catatan: SourceSelectPage.tsx (dulu route /source) sudah dihapus — pemilihan
// sumber sekarang jadi modal (SourceSelectModal), sekarang muncul di atas
// /customize (dulu di atas /template, sebelum Modul F9 menyisipkan /customize
// di antaranya). Lihat compact.md & checkpoint.md untuk detail keputusan ini.
//
// Catatan lama: SaveUploadPage.tsx (stub lama) sengaja TIDAK di-routing di sini.
// Fungsinya sudah digabung ke ReviewPage sesuai keputusan di checkpoint.md
// ("Frontend Plan (F0-F8)", Modul F6) — file lama dihapus saat F6 dikerjakan.
import { Route, Routes } from "react-router-dom";
import "./index.css";
import HomePage from "./pages/HomePage";
import TemplateSelectPage from "./pages/TemplateSelectPage";
import LivePreviewPage from "./pages/LivePreviewPage";
import CountdownPage from "./pages/CountdownPage";
import ReviewPage from "./pages/ReviewPage";
import DecoratePage from "./pages/DecoratePage";
import DonePage from "./pages/DonePage";
import WhatsappSetupPage from "./pages/WhatsappSetupPage";
// [ADMIN] Panel admin — layout dengan guard sesi + 4 halaman.
import AdminLayout from "./pages/admin/AdminLayout";
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import AdminTemplatesPage from "./pages/admin/AdminTemplatesPage";
import AdminSessionsPage from "./pages/admin/AdminSessionsPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/template" element={<TemplateSelectPage />} />
      <Route path="/preview" element={<LivePreviewPage />} />
      <Route path="/countdown" element={<CountdownPage />} />
      <Route path="/review" element={<ReviewPage />} />
      <Route path="/decorate" element={<DecoratePage />} />
      <Route path="/done" element={<DonePage />} />
      {/* [W1] Setup WhatsApp — halaman server, scan QR sekali saja */}
      <Route path="/whatsapp" element={<WhatsappSetupPage />} />

      {/* [ADMIN] Panel admin — di luar layout pengguna; tanpa AmbientShapes */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminTemplatesPage />} />
        <Route path="templates" element={<AdminTemplatesPage />} />
        <Route path="sessions" element={<AdminSessionsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>
    </Routes>
  );
}

export default App;