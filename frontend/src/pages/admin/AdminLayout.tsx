// [ADMIN] Layout panel admin — guard sesi + navigasi sidebar.
// Tanpa sesi valid -> redirect ke /admin/login. Tema Memphis dipakai ulang
// lewat design token di index.css (tanpa AmbientShapes agar panel terasa
// "alat kerja", bukan layar pengguna).
import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import styles from "./AdminLayout.module.css";

const NAV_ITEMS = [
  { to: "/admin/templates", label: "Template" },
  { to: "/admin/sessions", label: "Riwayat Sesi" },
  { to: "/admin/settings", label: "Pengaturan" },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  // Guard: coba muat data admin — 401 berarti belum login. Endpoint settings
  // dipakai sebagai probe karena ringan.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await api.getAdminSettings();
        if (!cancelled) setAuthenticated(true);
      } catch (err) {
        if (!cancelled && err instanceof ApiError && err.status === 401) {
          setAuthenticated(false);
        } else if (!cancelled) {
          // Backend tidak reachable — tetap anggap belum login supaya user
          // bisa mencoba login lagi begitu backend hidup.
          setAuthenticated(false);
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

  async function handleLogout() {
    try {
      await api.logoutAdmin();
    } catch {
      // Sesuapi apa pun hasilnya, arahkan ke login.
    }
    navigate("/admin/login", { replace: true });
  }

  if (checking) {
    return <div className={styles.checking}>Memeriksa sesi admin…</div>;
  }
  if (!authenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  return (
    <div className={styles.page}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandTitle}>Memoire</span>
          <span className={styles.brandSubtitle}>Panel Admin</span>
        </div>
        <nav className={styles.nav}>
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`${styles.navLink} ${
                location.pathname.startsWith(item.to) ? styles.navLinkActive : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <button type="button" className={styles.logoutButton} onClick={() => void handleLogout()}>
          Logout
        </button>
      </aside>
      <main className={styles.content}>
        <Outlet />
      </main>
    </div>
  );
}
