import Recovery from './pages/Recovery';
import SubmitPool from './pages/SubmitPool';
import MySubmissions from './pages/MySubmissions';
import Account from './pages/Account';
import { AccountProvider, useAccount } from './context/Account';
import { lazy, Suspense, useLayoutEffect, useRef, useEffect } from 'react';
import Contact from './pages/Contact';
import { Route, Routes, useLocation } from 'react-router-dom';
import './App.css';
import { PoolSearchProvider } from './context/PoolSearchContext';
import Footer from './components/layout/Footer';
import Home from './pages/Home';

import MyOasis from './pages/MyOasis';
import NotFound from './pages/NotFound';
import PoolDetail from './pages/PoolDetail';
import SearchPage from './pages/SearchPage';

const MapViewPage = lazy(() => import('./pages/MapViewPage'));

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
  const previous = useRef();
  useEffect(() => {
    if (previous.current === key) return;
    previous.current = key;
    if (
      !/^\/(?:account|register|submit-pool|dashboard|contact|search|map|my-oasis|forgot-password|reset-password|pool\/[A-Za-z0-9_-]{1,100})?$/.test(
        pathname,
      )
    )
      return;
    fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: pathname }),
      referrerPolicy: 'no-referrer',
      keepalive: true,
    }).catch(() => {});
  }, [pathname, key]);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, key]);
  return (
    <PoolSearchProvider key={user?.id ?? 'guest'}>
      <Routes>
        <Route path="/forgot-password" element={<Recovery key={key} />} />
        <Route path="/reset-password" element={<Recovery key={key} />} />
        <Route path="/account" element={<Account key="login" />} />
        <Route path="/register" element={<Account key="signup" />} />
        <Route path="/submit-pool" element={<SubmitPool key={key} />} />
        <Route path="/dashboard" element={<MySubmissions />} />
        <Route path="/contact" element={<Contact key={key} />} />
        <Route path="/" element={<Home />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/pool/:id" element={<PoolDetail />} />
        <Route
          path="/map"
          element={
            <Suspense fallback={<p role="status">Loading map…</p>}>
              <MapViewPage key={key} />
            </Suspense>
          }
        />
        <Route path="/my-oasis" element={<MyOasis />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      <Footer />
    </PoolSearchProvider>
  );
}

export default App;
