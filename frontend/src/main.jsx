import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider, useAuth } from "./lib/auth.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import BookingPage from "./pages/BookingPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import Home from "./pages/Home.jsx";
import ManagePage from "./pages/ManagePage.jsx";
import SetupPage from "./pages/SetupPage.jsx";
import { Spinner } from "./components/ui.jsx";
import "./index.css";

function RequireAuth({ children }) {
  const { user, loading, configured } = useAuth();
  if (loading) return <Spinner />;
  if (!configured) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        Supabase is not configured yet. Add VITE_SUPABASE_URL and
        VITE_SUPABASE_ANON_KEY to frontend/.env (see frontend/.env.example).
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<App />}>
            <Route index element={<Home />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/b/:slug" element={<BookingPage />} />
            <Route path="/manage" element={<ManagePage />} />
            <Route
              path="/setup"
              element={
                <RequireAuth>
                  <SetupPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <DashboardPage />
                </RequireAuth>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  </React.StrictMode>
);
