import { useLayoutEffect, useRef } from 'react';
import PasswordRecovery from './pages/PasswordRecovery';
import Contact from './pages/Contact';
import { Route, Routes, useLocation } from 'react-router-dom';
import './App.css';
import Account from './pages/Account';
import { AccountProvider, useAccount } from './context/Account';
import { PoolSearchProvider } from './context/PoolSearchContext';
import Home from './pages/Home';
import MapViewPage from './pages/MapViewPage';
import MyOasis from './pages/MyOasis';
import NotFound from './pages/NotFound';
import PoolDetail from './pages/PoolDetail';
import SearchPage from './pages/SearchPage';

const App = () => (
  <AccountProvider>
    <Site />
  </AccountProvider>
);
function Site() {
  const { pathname, key } = useLocation();
  const lastVisit = useRef();
  useLayoutEffect(() => {
    if (lastVisit.current === key) return;
    lastVisit.current = key;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const page =
      /^\/(account|forgot-password|reset-password|contact|map|search|my-oasis|pool\/[a-zA-Z0-9_-]{1,100})?$/.test(
        pathname,
      )
        ? pathname
        : '/404';
    fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname, key]);
  const { user } = useAccount();
  return (
    <PoolSearchProvider key={user?.id ?? 'guest'}>
      <Routes>
        <Route path="/forgot-password" element={<PasswordRecovery />} />
        <Route path="/reset-password" element={<PasswordRecovery reset />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/account" element={<Account />} />
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/pool/:id" element={<PoolDetail />} />
        <Route path="/map" element={<MapViewPage />} />
        <Route path="/my-oasis" element={user ? <MyOasis /> : <Account />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PoolSearchProvider>
  );
}

export default App;
