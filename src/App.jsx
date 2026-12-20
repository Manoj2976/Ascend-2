import { Suspense, lazy, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { StoreProvider, useStore } from "./lib/store";
import { AuthProvider, useAuth } from "./lib/auth";
import { NowProvider, UIProvider, useUI } from "./lib/ui";
import { Fab, Sidebar, TabBar, Background } from "./components/Layout";
import ReminderEngine from "./components/ReminderEngine";
import ReminderBanner from "./components/ReminderBanner";
import SyncBanner from "./components/SyncBanner";
import { SyncProvider } from "./lib/sync";
import TaskModal from "./components/TaskModal";
import GoalModal from "./components/GoalModal";
import AppModal from "./components/AppModal";
import TimetableModal from "./components/TimetableModal";
import FoodModal from "./components/FoodModal";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import { prefetchMainRoutesWhenIdle, routeLoaders } from "./lib/routeLoaders";

// Secondary screens load on first visit, keeping the initial phone/iPad
// download focused on sign-in + dashboard. Dashboard/Login stay eager.
const Tasks = lazy(routeLoaders["/tasks"]);
const Calendar = lazy(routeLoaders["/calendar"]);
const Timetable = lazy(routeLoaders["/timetable"]);
const Targets = lazy(routeLoaders["/targets"]);
const Journal = lazy(routeLoaders["/journal"]);
const Diet = lazy(routeLoaders["/diet"]);
const Insights = lazy(routeLoaders["/insights"]);
const Placement = lazy(routeLoaders["/placement"]);
const Settings = lazy(routeLoaders["/settings"]);
const More = lazy(routeLoaders["/more"]);
const Signup = lazy(routeLoaders["/signup"]);
const VerifyEmail = lazy(routeLoaders["/verify-email"]);
const ResetPassword = lazy(routeLoaders["/reset-password"]);

const RouteFallback = () => (
  <div className="card route-loading" role="status" aria-label="Loading">
    <span className="route-loading-dot" />
  </div>
);

// light | dark | auto (follow the OS)
function useTheme(theme) {
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "auto" && mq.matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#62a7ea" : "#62a7ea");
    };
    apply();
    mq.addEventListener?.("change", apply);
    return () => mq.removeEventListener?.("change", apply);
  }, [theme]);
}

function Shell() {
  const { state } = useStore();
  const { pathname } = useLocation();
  // Each page opens at the top (no inherited mid-list scroll position).
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  // Warm main-page chunks during idle time so navigation feels instant.
  useEffect(() => prefetchMainRoutesWhenIdle(), []);
  const { openTask } = useUI();
  useTheme(state.settings.theme);

  // "N" opens a new task from anywhere
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        openTask();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openTask]);

  return (
    <div className="app">
      <Background />
      <Sidebar />
      <main className="main">
        <SyncBanner />
        <ReminderBanner />
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/calendar" element={<Calendar />} />
          <Route path="/timetable" element={<Timetable />} />
          <Route path="/targets" element={<Targets />} />
          <Route path="/journal" element={<Journal />} />
          <Route path="/diet" element={<Diet />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/placement" element={<Placement />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/more" element={<More />} />
          <Route path="/login" element={<Navigate to="/" replace />} />
          <Route path="/signup" element={<Navigate to="/" replace />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/reset-password" element={<Navigate to="/" replace />} />
          <Route path="/forgot-password" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <TabBar />
      <Fab />
      <ReminderEngine />
      <TaskModal />
      <GoalModal />
      <AppModal />
      <TimetableModal />
      <FoodModal />
    </div>
  );
}

// Logged-out visitors only ever see the two account pages
function AuthRoutes() {
  useTheme("light");
  return (
    <Suspense fallback={<RouteFallback />}>
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ResetPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </Suspense>
  );
}

function Root() {
  const { auth, storageKey } = useAuth();
  const { pathname } = useLocation();
  // Verification / password-reset links work whether or not this browser
  // is signed in (a reset also invalidates that signed-in session).
  if (pathname === "/verify-email" || pathname === "/reset-password" || pathname === "/forgot-password") {
    return <AuthRoutes />;
  }
  if (auth.status === "out") return <AuthRoutes />;
  // key: switching accounts remounts the store so it loads that account's data
  return (
    <StoreProvider key={storageKey} storageKey={storageKey} seedName={auth.status === "user" ? auth.name : ""}>
      <NowProvider>
        <SyncProvider storageKey={storageKey}>
          <UIProvider>
            <Shell />
          </UIProvider>
        </SyncProvider>
      </NowProvider>
    </StoreProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
