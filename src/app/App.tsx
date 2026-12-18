import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { HomePage } from '../pages/HomePage';
import { ComingSoonPage } from '../pages/ComingSoonPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="trending" element={<ComingSoonPage moduleName="Module 3 — Food Discovery" />} />
          <Route path="ai" element={<ComingSoonPage moduleName="Module 5 — CampusLoop AI" />} />
          <Route path="gems" element={<ComingSoonPage moduleName="Module 6 — Local Gems" />} />
          <Route path="insights" element={<ComingSoonPage moduleName="Module 7 — Campus Intelligence" />} />
          <Route path="login" element={<ComingSoonPage moduleName="Module 2 — Student Platform" />} />
          <Route path="register" element={<ComingSoonPage moduleName="Module 2 — Student Platform" />} />
          <Route path="integrations/swiggy" element={<ComingSoonPage moduleName="Module 4 — Swiggy Integration" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
