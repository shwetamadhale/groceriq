import { Navigate, Route, Routes } from "react-router-dom";
import {
  OnboardingOnly,
  ProtectedRoute,
  PublicOnlyRoute,
  RequireOnboarding,
} from "./components/RouteGuards";
import AppLayout from "./components/AppLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";
import Meals from "./pages/Meals";
import Shopping from "./pages/Shopping";
import Insights from "./pages/Insights";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<OnboardingOnly />}>
          <Route path="/onboarding" element={<Onboarding />} />
        </Route>

        <Route element={<RequireOnboarding />}>
          <Route element={<AppLayout />}>
            <Route path="/app" element={<Dashboard />} />
            <Route path="/app/meals" element={<Meals />} />
            <Route path="/app/shopping" element={<Shopping />} />
            <Route path="/app/insights" element={<Insights />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}