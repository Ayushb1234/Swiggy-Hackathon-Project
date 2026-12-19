import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { ProtectedRoute } from '../components/auth/ProtectedRoute';
import { HomePage } from '../pages/HomePage';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ProfilePage } from '../pages/ProfilePage';
import { TrendingPage } from '../pages/TrendingPage';
import { RestaurantsPage } from '../pages/RestaurantsPage';
import { RestaurantDetailPage } from '../pages/RestaurantDetailPage';
import { SwiggyIntegrationPage } from '../pages/SwiggyIntegrationPage';
import { AiAssistantPage } from '../pages/AiAssistantPage';
import { LocalGemsPage } from '../pages/LocalGemsPage';
import { GemDetailPage } from '../pages/GemDetailPage';
import { AdminGemsPage } from '../pages/AdminGemsPage';
import { CampusInsightsPage } from '../pages/CampusInsightsPage';
import { PartnerRoute } from '../components/auth/PartnerRoute';
import { AdminRoute } from '../components/auth/AdminRoute';

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="trending" element={<TrendingPage />} />
          <Route path="restaurants" element={<RestaurantsPage />} />
          <Route path="restaurants/:slug" element={<RestaurantDetailPage />} />
          <Route path="gems" element={<LocalGemsPage />} />
          <Route path="gems/:id" element={<GemDetailPage />} />
          <Route element={<ProtectedRoute />}><Route path="insights" element={<CampusInsightsPage />} /></Route>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="integrations/swiggy" element={<SwiggyIntegrationPage />} />
            <Route path="ai" element={<AiAssistantPage />} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="admin/local-gems" element={<AdminGemsPage />} />
            <Route path="admin/insights" element={<CampusInsightsPage />} />
          </Route>
          <Route element={<PartnerRoute />}>
            <Route path="partner/insights" element={<CampusInsightsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
