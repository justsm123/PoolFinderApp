import SubmitPool from './pages/SubmitPool';
import MySubmissions from './pages/MySubmissions';
import Account from './pages/Account';
import { AccountProvider, useAccount } from './context/Account';
import { useLayoutEffect, useRef } from 'react';
import Contact from './pages/Contact';
import { Route, Routes, useLocation } from 'react-router-dom';
import './App.css';
import { PoolSearchProvider } from './context/PoolSearchContext';
import Home from './pages/Home';
import MapViewPage from './pages/MapViewPage';
import MyOasis from './pages/MyOasis';
import NotFound from './pages/NotFound';
import PoolDetail from './pages/PoolDetail';
import SearchPage from './pages/SearchPage';

function App() {
  return (
    <AccountProvider>
      <Site />
    </AccountProvider>
  );
}

function Site() {
  const { user } = useAccount();
  const { pathname, key } = useLocation();
  const lastVisit = useRef();
  useLayoutEffect(() => {
    if (lastVisit.current === key) return;
    lastVisit.current = key;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const page =
      /^\/(account|register|submit-pool|dashboard|contact|map|search|my-oasis|pool\/[a-zA-Z0-9_-]{1,100})?$/.test(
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
  return (
    <PoolSearchProvider key={user?.id ?? 'guest'}>
      <Routes>
        <Route path="/account" element={<Account key="login" />} />
        <Route path="/register" element={<Account key="signup" />} />
        <Route path="/submit-pool" element={<SubmitPool />} />
        <Route path="/dashboard" element={<MySubmissions />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/pool/:id" element={<PoolDetail />} />
        <Route path="/map" element={<MapViewPage />} />
        <Route path="/my-oasis" element={<MyOasis />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </PoolSearchProvider>
  );
}

export default App;
