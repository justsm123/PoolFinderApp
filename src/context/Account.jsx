import { createContext, useContext, useEffect, useState } from 'react';

const AccountContext = createContext({});
// eslint-disable-next-line react-refresh/only-export-components
export const useAccount = () => useContext(AccountContext);

async function memberRequest(path, method, data, signal) {
  const response = await fetch(
    path === 'login' ? '/api/auth/login' : '/api/member/' + path,
    {
      method,
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    },
  );
  const result = await response.json().catch(() => null);
  if (
    path === 'login' &&
    response.ok &&
    result?.role === 'admin' &&
    result.redirect === '/admin/dashboard'
  )
    return result;
  if (
    !response.ok ||
    !result ||
    !('user' in result) ||
    (!result.user?.id && method !== 'GET' && path !== 'logout')
  ) {
    throw new Error(result?.error || 'Account service unavailable. Try again.');
  }
  return result;
}

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);
  const [offline, setOffline] = useState(false);
  const [pending, setPending] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    memberRequest('profile', 'GET', undefined, signal)
      .then((value) => {
        if (!signal.aborted) setUser(value.user);
      })
      .catch(() => {
        if (!signal.aborted) setOffline(true);
      })
      .finally(() => {
        if (!signal.aborted) setPending(false);
      });
    return () => controller.abort();
  }, []);
  async function request(path, method, data) {
    const next = await memberRequest(path, method, data);
    if (next.role !== 'admin') setUser(next.user);
    setOffline(false);
    return next.redirect;
  }
  return (
    <AccountContext.Provider value={{ user, offline, pending, request }}>
      {children}
    </AccountContext.Provider>
  );
}
