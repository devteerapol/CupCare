import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import Home from './pages/Home';
import History from './pages/History';
import Points from './pages/Points';
import Rewards from './pages/Rewards';
import Profile from './pages/Profile';

import MyQr from './pages/MyQr';

export default function App() {
  return (
    <Routes>

      <Route element={<AppLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/history" element={<History />} />
        <Route path="/points" element={<Points />} />
        <Route path="/rewards" element={<Rewards />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/my-qr" element={<MyQr />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
