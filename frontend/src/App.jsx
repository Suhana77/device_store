import { useCallback, useEffect, useMemo, useState } from "react";
import {
  apiFetch,
  getStoredSession,
  setStoredSession,
} from "./api.js";

const styles = {
  layout: {
    maxWidth: "720px",
    margin: "0 auto",
    padding: "2rem 1.25rem 4rem",
  },
  card: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "12px",
    padding: "1.5rem",
    marginBottom: "1.25rem",
  },
  title: {
    margin: "0 0 0.25rem",
    fontSize: "1.5rem",
    fontWeight: 700,
    letterSpacing: "-0.02em",
  },
  subtitle: { margin: 0, color: "var(--muted)", fontSize: "0.95rem" },
  row: { display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1rem" },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "0.35rem",
    flex: "1 1 140px",
  },
  label: { fontSize: "0.8rem", color: "var(--muted)" },
  input: {
    padding: "0.55rem 0.65rem",
    borderRadius: "8px",
    border: "1px solid var(--border)",
    background: "#12151c",
    color: "var(--text)",
  },
  btn: {
    padding: "0.55rem 1rem",
    borderRadius: "8px",
    border: "none",
    background: "linear-gradient(135deg, var(--accent-dim), var(--accent))",
    color: "#052e1f",
    fontWeight: 600,
  },
  btnGhost: {
    padding: "0.55rem 1rem",
    borderRadius: "8px",
    border: "1px solid var(--border)",
    background: "transparent",
    color: "var(--text)",
    fontWeight: 600,
  },
  btnDanger: {
    padding: "0.45rem 0.85rem",
    borderRadius: "8px",
    border: "1px solid var(--danger)",
    background: "transparent",
    color: "var(--danger)",
    fontSize: "0.85rem",
  },
  error: { color: "var(--danger)", fontSize: "0.9rem", marginTop: "0.75rem" },
  product: {
    display: "flex",
    alignItems: "flex-start",
    gap: "0.75rem",
    padding: "0.85rem",
    borderRadius: "10px",
    border: "1px solid var(--border)",
    marginBottom: "0.65rem",
    background: "#12151c",
  },
  cb: { width: "1.15rem", height: "1.15rem", marginTop: "0.2rem" },
  order: {
    borderLeft: "3px solid var(--accent-dim)",
    paddingLeft: "0.85rem",
    marginBottom: "1rem",
  },
  muted: { color: "var(--muted)", fontSize: "0.85rem" },
  tabs: { display: "flex", gap: "0.5rem", marginBottom: "1rem" },
};

export default function App() {
  const [session, setSession] = useState(() => getStoredSession());
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [authError, setAuthError] = useState("");

  const [products, setProducts] = useState([]);
  const [selected, setSelected] = useState(() => new Set());
  const [catalogError, setCatalogError] = useState("");
  const [checkoutMsg, setCheckoutMsg] = useState("");
  const [orders, setOrders] = useState([]);
  const [ordersError, setOrdersError] = useState("");
  const [loading, setLoading] = useState(false);

  const token = session?.access_token;

  const loadProducts = useCallback(async () => {
    setCatalogError("");
    try {
      const list = await apiFetch("/catalog/products");
      setProducts(list);
    } catch (e) {
      setCatalogError(e.message);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    setOrdersError("");
    try {
      const list = await apiFetch("/orders/orders", { token });
      setOrders(list);
    } catch (e) {
      setOrdersError(e.message);
    }
  }, [token]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    if (token) loadOrders();
    else setOrders([]);
  }, [token, loadOrders]);

  async function handleAuth(e) {
    e.preventDefault();
    setAuthError("");
    setLoading(true);
    try {
      const path =
        mode === "login" ? "/auth/login" : "/auth/register";
      const body =
        mode === "login"
          ? { username, password }
          : { username, password, email: email || undefined };
      const data = await apiFetch(path, { method: "POST", body });
      const next = {
        access_token: data.access_token,
        user_id: data.user_id,
        username: data.username,
      };
      setSession(next);
      setStoredSession(next);
      setPassword("");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    setSession(null);
    setStoredSession(null);
    setSelected(new Set());
    setCheckoutMsg("");
  }

  function toggleProduct(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setCheckoutMsg("");
  }

  function selectAll() {
    setSelected(new Set(products.map((p) => p.id)));
    setCheckoutMsg("");
  }

  function clearSelection() {
    setSelected(new Set());
    setCheckoutMsg("");
  }

  async function checkout() {
    if (!token) return;
    if (selected.size === 0) {
      setCheckoutMsg("Select at least one product.");
      return;
    }
    setCheckoutMsg("");
    setLoading(true);
    try {
      await apiFetch("/orders/checkout", {
        method: "POST",
        token,
        body: { product_ids: [...selected] },
      });
      setCheckoutMsg("Checkout completed. Order saved to your account.");
      await loadOrders();
    } catch (e) {
      setCheckoutMsg(e.message);
    } finally {
      setLoading(false);
    }
  }

  const selectedList = useMemo(
    () => products.filter((p) => selected.has(p.id)),
    [products, selected]
  );

  return (
    <div style={styles.layout}>
      <header style={{ marginBottom: "2rem" }}>
        <h1 style={styles.title}>Device Store</h1>
        <p style={styles.subtitle}>
          Microservices demo: auth, catalog, and orders (in-memory per
          container).
        </p>
      </header>

      {!session ? (
        <section style={styles.card}>
          <div style={styles.tabs}>
            <button
              type="button"
              style={mode === "login" ? styles.btn : styles.btnGhost}
              onClick={() => {
                setMode("login");
                setAuthError("");
              }}
            >
              Log in
            </button>
            <button
              type="button"
              style={mode === "register" ? styles.btn : styles.btnGhost}
              onClick={() => {
                setMode("register");
                setAuthError("");
              }}
            >
              Register
            </button>
          </div>
          <form onSubmit={handleAuth}>
            <div style={styles.row}>
              <div style={styles.field}>
                <label style={styles.label} htmlFor="username">
                  Username
                </label>
                <input
                  id="username"
                  style={styles.input}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
              <div style={styles.field}>
                <label style={styles.label} htmlFor="password">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  style={styles.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  required
                />
              </div>
              {mode === "register" && (
                <div style={styles.field}>
                  <label style={styles.label} htmlFor="email">
                    Email (optional)
                  </label>
                  <input
                    id="email"
                    type="email"
                    style={styles.input}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>
              )}
            </div>
            <div style={{ marginTop: "1rem" }}>
              <button type="submit" style={styles.btn} disabled={loading}>
                {loading ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
              </button>
            </div>
            {authError ? <p style={styles.error}>{authError}</p> : null}
          </form>
        </section>
      ) : (
        <>
          <section style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem",
              }}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 600 }}>{session.username}</p>
                <p style={styles.subtitle}>Signed in · user id in JWT</p>
              </div>
              <button type="button" style={styles.btnDanger} onClick={logout}>
                Log out
              </button>
            </div>
          </section>

          <section style={styles.card}>
            <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.15rem" }}>
              Products
            </h2>
            <p style={styles.subtitle}>
              Choose any combination, then checkout. Duplicates in one checkout
              are ignored.
            </p>
            {catalogError ? (
              <p style={styles.error}>{catalogError}</p>
            ) : (
              <>
                <div style={{ marginTop: "1rem" }}>
                  {products.map((p) => (
                    <label key={p.id} style={styles.product}>
                      <input
                        type="checkbox"
                        style={styles.cb}
                        checked={selected.has(p.id)}
                        onChange={() => toggleProduct(p.id)}
                      />
                      <div>
                        <strong>{p.name}</strong>
                        <div style={styles.muted}>{p.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
                <div style={{ ...styles.row, marginTop: "1rem" }}>
                  <button type="button" style={styles.btnGhost} onClick={selectAll}>
                    Select all
                  </button>
                  <button type="button" style={styles.btnGhost} onClick={clearSelection}>
                    Clear
                  </button>
                  <button
                    type="button"
                    style={styles.btn}
                    onClick={checkout}
                    disabled={loading}
                  >
                    Checkout ({selected.size})
                  </button>
                </div>
                {selectedList.length > 0 && (
                  <p style={{ ...styles.muted, marginTop: "0.75rem" }}>
                    Selected: {selectedList.map((p) => p.name).join(", ")}
                  </p>
                )}
                {checkoutMsg ? (
                  <p
                    style={{
                      marginTop: "0.75rem",
                      color: checkoutMsg.includes("completed")
                        ? "var(--accent)"
                        : "var(--danger)",
                    }}
                  >
                    {checkoutMsg}
                  </p>
                ) : null}
              </>
            )}
          </section>

          <section style={styles.card}>
            <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.15rem" }}>
              Your orders
            </h2>
            <p style={styles.subtitle}>Stored in memory on the order service.</p>
            <button
              type="button"
              style={{ ...styles.btnGhost, marginTop: "0.75rem" }}
              onClick={loadOrders}
            >
              Refresh
            </button>
            {ordersError ? <p style={styles.error}>{ordersError}</p> : null}
            {!ordersError && orders.length === 0 ? (
              <p style={{ ...styles.muted, marginTop: "0.75rem" }}>No orders yet.</p>
            ) : null}
            <div style={{ marginTop: "1rem" }}>
              {[...orders].reverse().map((o) => (
                <div key={o.order_id} style={styles.order}>
                  <div style={{ fontWeight: 600 }}>Order {o.order_id.slice(0, 8)}…</div>
                  <div style={styles.muted}>{o.created_at}</div>
                  <ul style={{ margin: "0.5rem 0 0", paddingLeft: "1.1rem" }}>
                    {o.items.map((i) => (
                      <li key={i.product_id}>
                        {i.name}{" "}
                        <span style={styles.muted}>({i.category})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
