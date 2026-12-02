import { createBrowserRouter, createRoutesFromElements, Route, Navigate } from 'react-router-dom';
import Loginpage from '../Pages/Loginpage';
import DashboardPage from '../src/pages/DashboardPage';
import FeedbackPage from '../Pages/FeedbackPage';
import SetupPage from '../Pages/SetupPage';
import ProtectedRoute from './ProtectedRoute';

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      <Route path="/setup" element={<SetupPage />} />
      <Route path="/login" element={<Loginpage />} />
      <Route path="/feedback/:restaurantId" element={<FeedbackPage />} />
      <Route path="/feedback" element={<FeedbackPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/dashboard/copilot" element={<DashboardPage />} />
        <Route path="/dashboard/feedback" element={<DashboardPage />} />
        <Route path="/dashboard/settings" element={<DashboardPage />} />
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </>,
  ),
);

export default router;
