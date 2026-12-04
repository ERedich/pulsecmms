import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import {
  AUTH_USER_UPDATED_EVENT,
  clearSession,
  getAccessToken,
  getStoredUser,
  type AuthUser,
} from "../../lib/auth";
import { GlobalSearchProvider } from "../../lib/globalSearch";
import { AiChatPanel } from "../ai/AiChatPanel";
import { BackNavigationProvider } from "./backNavigation";
import { Sidebar } from "./Sidebar";
import { TopNavbar } from "./TopNavbar";

export function AppShell() {
  const token = getAccessToken();
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [location.key]);

  useEffect(() => {
    function onUserUpdated() {
      setUser(getStoredUser());
    }
    window.addEventListener(AUTH_USER_UPDATED_EVENT, onUserUpdated);
    return () => {
      window.removeEventListener(AUTH_USER_UPDATED_EVENT, onUserUpdated);
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    function onChange() {
      if (media.matches) setSidebarOpen(false);
    }
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSidebarOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [sidebarOpen]);

  if (!token || !user) {
    clearSession();
    return <Navigate to="/login" replace />;
  }

  return (
    <GlobalSearchProvider>
      <BackNavigationProvider>
        <div className="min-h-screen bg-background font-sans text-on-surface antialiased">
          {sidebarOpen ? (
            <button
              type="button"
              aria-label="Navigation schließen"
              className="fixed inset-0 z-[99] bg-black/40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
          ) : null}

          <Sidebar
            user={user}
            open={sidebarOpen}
            onNavigate={() => setSidebarOpen(false)}
            onOpenAi={() => {
              setSidebarOpen(false);
              setAiChatOpen(true);
            }}
          />

          <div className="relative z-0 flex h-dvh flex-col overflow-hidden pl-0 lg:pl-72">
            <TopNavbar
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((value) => !value)}
            />
            <main
              ref={mainRef}
              className="panel-shell w-full min-h-0 flex-1 overflow-auto bg-background"
            >
              <div className="w-full pb-20">
                <Outlet />
              </div>
            </main>
          </div>

          <AiChatPanel
            open={aiChatOpen}
            onClose={() => setAiChatOpen(false)}
          />
        </div>
      </BackNavigationProvider>
    </GlobalSearchProvider>
  );
}
