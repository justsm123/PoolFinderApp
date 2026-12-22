import { createContext, useContext, useEffect, useState } from 'react';

const Context = createContext({});
const tokenKey = 'poolfinder.session';

// eslint-disable-next-line react-refresh/only-export-components
export const useAccount = () => useContext(Context);

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [pending, setPending] = useState(() =>
    Boolean(sessionStorage.getItem(tokenKey)),
  );
  const [offline, setOffline] = useState(false);

  async function request(path, method = 'GET', data, signal) {
    const token = sessionStorage.getItem(tokenKey);
    const response = await fetch('/api/' + path, {
      method,
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: JSON.stringify(data),
    });
    const result =
      response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (response.status === 401 || response.status === 204) {
      sessionStorage.removeItem(tokenKey);
      setUser(null);
    }
    if (!response.ok)
      throw new Error(
        result.error || 'Account service unavailable. Please try again.',
      );
    if (result.token) sessionStorage.setItem(tokenKey, result.token);
    if (result.user) setUser(result.user);
  }

  useEffect(() => {
    if (!sessionStorage.getItem(tokenKey)) return;
    const controller = new AbortController();
    Promise.resolve()
      .then(() => request('profile', 'GET', undefined, controller.signal))
      .catch(() => {
        if (!controller.signal.aborted && sessionStorage.getItem(tokenKey))
          setOffline(true);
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
