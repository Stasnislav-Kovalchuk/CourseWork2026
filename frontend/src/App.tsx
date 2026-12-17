import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { Layout, RequireRole } from './components/Layout';
import { ToastProvider } from './components/ui';
import { AdminAppointmentsPage } from './pages/admin/AdminAppointmentsPage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminDoctorsPage } from './pages/admin/AdminDoctorsPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminPatientsPage } from './pages/admin/AdminPatientsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSpecializationsPage } from './pages/admin/AdminSpecializationsPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { DoctorPage } from './pages/DoctorPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { DoctorHistoryPage, DoctorSchedulePage } from './pages/doctor/DoctorPages';
import { HomePage } from './pages/HomePage';
import { MyAppointmentsPage, NotificationsPage, ProfilePage } from './pages/patient/PatientPages';

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route element={<Layout />}>
              {/* Публічна частина */}
              <Route index element={<HomePage />} />
              <Route path="doctors" element={<DoctorsPage />} />
              <Route path="doctors/:id" element={<DoctorPage />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />

              {/* Кабінет пацієнта */}
              <Route element={<RequireRole roles={['PATIENT']} />}>
                <Route path="my/appointments" element={<MyAppointmentsPage />} />
                <Route path="my/profile" element={<ProfilePage />} />
                <Route path="my/notifications" element={<NotificationsPage />} />
              </Route>

              {/* Кабінет лікаря */}
              <Route element={<RequireRole roles={['DOCTOR']} />}>
                <Route path="doctor" element={<DoctorSchedulePage />} />
                <Route path="doctor/history" element={<DoctorHistoryPage />} />
              </Route>

              {/* Адмін-панель */}
              <Route element={<RequireRole roles={['ADMIN']} />}>
                <Route path="admin" element={<AdminDashboard />} />
                <Route path="admin/reports" element={<AdminReportsPage />} />
                <Route path="admin/appointments" element={<AdminAppointmentsPage />} />
                <Route path="admin/doctors" element={<AdminDoctorsPage />} />
                <Route path="admin/specializations" element={<AdminSpecializationsPage />} />
                <Route path="admin/patients" element={<AdminPatientsPage />} />
                <Route path="admin/notifications" element={<AdminNotificationsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
