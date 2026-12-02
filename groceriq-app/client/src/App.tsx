import { Navigate, Route, Routes } from "react-router-dom";
import {
  OnboardingOnly,
  ProtectedRoute,
  PublicOnlyRoute,
  RequireOnboarding,
} from "./components/RouteGuards";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<OnboardingOnly />}>
          <Route path="/onboarding" element={<Onboarding />} />
        </Route>

        <Route element={<RequireOnboarding />}>
          <Route path="/app" element={<Dashboard />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}