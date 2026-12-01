import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import PersonalSavingsPage from './pages/PersonalSavingsPage';
import CreateGoalPage from './pages/CreateGoalPage';
import GoalDetailsPage from './pages/GoalDetailsPage';
import GroupsPage from './pages/GroupsPage';
import CreateGroupPage from './pages/CreateGroupPage';
import TripDetailsPage from './pages/TripDetailsPage';
import SpendingRequestsPage from './pages/SpendingRequestsPage';
import TransactionsPage from './pages/TransactionsPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/savings" element={<PersonalSavingsPage />} />
              <Route path="/savings/new" element={<CreateGoalPage />} />
              <Route path="/savings/:id" element={<GoalDetailsPage />} />
              <Route path="/groups" element={<GroupsPage />} />
              <Route path="/groups/new" element={<CreateGroupPage />} />
              <Route path="/groups/:id" element={<TripDetailsPage />} />
              <Route path="/spending-requests" element={<SpendingRequestsPage />} />
              <Route path="/transactions" element={<TransactionsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
