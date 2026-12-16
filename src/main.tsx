/**
 * [FE-03] Purpose: Loads the shared stylesheet and mounts the React application with React Router.
 * Related: index.html, App.tsx, index.css.
 */
import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import App from './App.tsx';
import './index.css';

const AdminApp = lazy(() => import('../admin_page/AdminApp'));

const adminLoadingFallback = (
  <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-sm font-medium text-[#52525B]">
    Đang tải hệ thống quản trị GPA...
  </div>
);

function RootRouter() {
  return (
    <Routes>
      <Route
        path="/admin"
        element={
          <Suspense fallback={adminLoadingFallback}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={adminLoadingFallback}>
            <AdminApp />
          </Suspense>
        }
      />
      <Route path="*" element={<App />} />
    </Routes>
  );
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <RootRouter />
  </BrowserRouter>
);
