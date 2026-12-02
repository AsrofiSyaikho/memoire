// [ADMIN] /admin/login — form username + password.
// Tanpa link lupa password / pembuatan akun (akun dibuat lewat DB — lihat PRD).
// Pesan error selalu generik: "Username atau password salah" (tanpa bocoran
// apakah username-nya ada).
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import styles from "./AdminLoginPage.module.css";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage("");
    setSubmitting(true);
    try {
      await api.loginAdmin(username, password);
      navigate("/admin/templates", { replace: true });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError && err.status === 401
          ? "Username atau password salah"
          : err instanceof ApiError
            ? err.message
            : "Tidak bisa menghubungi backend."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <main className={styles.card}>
        <span className={styles.eyebrow}>Panel Admin</span>
        <h1 className={styles.title}>Login Admin</h1>

        <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
          <label className={styles.label}>
            Username
            <input
              className={styles.input}
              type="text"
              value={username}
              autoComplete="username"
              required
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
          <label className={styles.label}>
            Password
            <input
              className={styles.input}
              type="password"
              value={password}
              autoComplete="current-password"
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {errorMessage && <p className={styles.error}>{errorMessage}</p>}

          <button className={styles.submitButton} type="submit" disabled={submitting}>
            {submitting ? "Memeriksa…" : "Login"}
          </button>
        </form>
      </main>
    </div>
  );
}
