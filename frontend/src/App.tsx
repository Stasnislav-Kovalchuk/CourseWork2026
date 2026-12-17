import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { Layout, RequireRole } from './components/Layout';
import { ToastProvider } from './components/ui';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { DoctorPage } from './pages/DoctorPage';
import { DoctorsPage } from './pages/DoctorsPage';
import { DoctorHistoryPage, DoctorSchedulePage } from './pages/doctor/DoctorPages';
import { HomePage } from './pages/HomePage';
import { MyAppointmentsPage, NotificationsPage, ProfilePage } from './pages/patient/PatientPages';

export default function App() {
  return (
    <BrowserRouter>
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
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
