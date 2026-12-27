import { readSession, writeStorage } from "../utils/storage";
import { createContext, useContext, useEffect, useRef, useState } from "react";

const Context = createContext({});
const tokenKey = "poolfinder.session";

// eslint-disable-next-line react-refresh/only-export-components
export const useAccount = () => useContext(Context);

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialToken] = useState(() => readSession(tokenKey));
  const session = useRef(initialToken);
  const [pending, setPending] = useState(Boolean(initialToken));
  const [offline, setOffline] = useState(false);

  async function request(path, method = "GET", data, signal) {
    const token = session.current;
    const response = await fetch("/api/" + path, {
      method,
      signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: JSON.stringify(data),
    });
    const result =
      response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (signal?.aborted || token !== session.current) return;
    if (
      response.status === 401 ||
      (path === "logout" && response.status === 204)
    ) {
      session.current = null;
      writeStorage("sessionStorage", tokenKey, null);
      setUser(null);
    }
    const signingIn = path === "login" || path === "register";
    if (
      !response.ok ||
      (path === "logout" ? response.status !== 204 : !result?.user?.id) ||
      (signingIn && (typeof result.token !== "string" || !result.token))
    )
      throw new Error(
        result?.error || "Account service unavailable. Please try again.",
      );
    setOffline(false);
    if (signingIn) {
      session.current = result.token;
      writeStorage("sessionStorage", tokenKey, result.token);
    }
    if (result.user) setUser(result.user);
  }

  useEffect(() => {
    if (!session.current) return;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => request("profile", "GET", undefined, controller.signal))
      .catch(() => {
        if (!controller.signal.aborted && session.current) setOffline(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setPending(false);
      });
    return () => controller.abort();
  }, []);
  if (pending) return <p role="status">Loading account…</p>;
  return (
    <Context.Provider value={{ user, request, offline }}>
      {children}
    </Context.Provider>
  );
}
