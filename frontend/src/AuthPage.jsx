import { useState } from "react";
import { ArrowLeft, Coffee } from "lucide-react";
import { login, register } from "./api.js";

export default function AuthPage({ mode, onAuthenticated, onModeChange, onBack }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("customer");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = registering
        ? await register({ username, password, role })
        : await login({ username, password });
      onAuthenticated(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <button className="back-link" type="button" onClick={onBack}>
        <ArrowLeft size={16} /> Kembali ke Coffice
      </button>
      <section className="auth-card">
        <a className="brand auth-brand" href="#" onClick={(event) => { event.preventDefault(); onBack(); }}>
          <span className="brand-mark"><Coffee size={20} /></span>
          <span>Coffice<span className="brand-period">.</span></span>
        </a>
        <span className="eyebrow"><span /> AKUN COFFICE</span>
        <h1>{registering ? "Mulai dari sini." : "Selamat datang kembali."}</h1>
        <p>{registering ? "Buat akun untuk menyimpan tempat dan berbagi pengalaman." : "Masuk untuk melanjutkan perjalanan WFC-mu."}</p>
        <form className="auth-form" onSubmit={submit}>
          {registering && (
            <label>
              Peran
              <select value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="customer">Customer</option>
                <option value="cafe_owner">Cafe Owner</option>
              </select>
            </label>
          )}
          <label>
            Username
            <input
              autoComplete="username"
              maxLength={50}
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Contoh: namapengguna"
            />
          </label>
          <label>
            Password
            <input
              autoComplete={registering ? "new-password" : "current-password"}
              minLength={registering ? 10 : 1}
              required
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={registering ? "Minimal 10 karakter" : "Masukkan password"}
            />
          </label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="primary-button auth-submit" disabled={busy} type="submit">
            {busy ? "Memproses..." : registering ? "Buat akun" : "Login"}
          </button>
        </form>
        <p className="auth-switch">
          {registering ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <button type="button" onClick={() => onModeChange(registering ? "login" : "register")}>
            {registering ? "Login" : "Registrasi"}
          </button>
        </p>
      </section>
    </main>
  );
}
