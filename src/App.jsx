import { Route, Routes } from 'react-router-dom';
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
  const { user } = useAccount();
  return (
    <PoolSearchProvider key={user?.id ?? 'guest'}>
      <Routes>
        <Route path="/account" element={<Account />} />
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
