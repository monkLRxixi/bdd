import { Suspense, lazy, useEffect, useRef } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AnimatePresence } from "motion/react";
import { Loader2 } from "lucide-react";

import { DownloadEvents } from "@/components/download-events";
import { CommandPalette } from "@/components/layout/command-palette";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar } from "@/components/layout/top-bar";
import { MotionProvider } from "@/components/motion/motion-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuthStore } from "@/stores/auth";
import { useSettingsStore } from "@/stores/settings";
import { useUiStore } from "@/stores/ui";

const HomePage = lazy(() =>
  import("@/pages/home").then((m) => ({ default: m.HomePage })),
);
const DownloadsPage = lazy(() =>
  import("@/pages/downloads").then((m) => ({ default: m.DownloadsPage })),
);
const AccountPage = lazy(() =>
  import("@/pages/account").then((m) => ({ default: m.AccountPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/settings").then((m) => ({ default: m.SettingsPage })),
);
const AboutPage = lazy(() =>
  import("@/pages/about").then((m) => ({ default: m.AboutPage })),
);

const altRoutes = ["/", "/downloads", "/account", "/settings", "/about"];

function PageFallback() {
  return (
    <div className="flex h-full min-h-[320px] w-full items-center justify-center text-muted-foreground">
      <Loader2 className="size-5 animate-spin" />
    </div>
  );
}

/** Route-level code splitting: each page loads on first visit. */
function lazyPage(Component: React.ComponentType) {
  return (
    <Suspense fallback={<PageFallback />}>
      <Component />
    </Suspense>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const resolved = useUiStore((state) => state.resolved);

  useEffect(() => {
    useAuthStore.getState().refresh();
    useSettingsStore.getState().load();
  }, []);

  // Global shortcuts: Ctrl/⌘+K for the palette, Alt+1…5 for direct navigation.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && key === "k") {
        event.preventDefault();
        const { commandOpen, setCommandOpen } = useUiStore.getState();
        setCommandOpen(!commandOpen);
        return;
      }
      if (event.altKey && !event.ctrlKey && !event.metaKey) {
        const index = Number(key) - 1;
        if (index >= 0 && index < altRoutes.length) {
          event.preventDefault();
          navigate(altRoutes[index]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  // Every route starts at the top of the scroll container.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <MotionProvider>
      <TooltipProvider delay={350}>
        <div className="flex h-screen w-full overflow-hidden bg-background">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main
              ref={mainRef}
              aria-labelledby="current-page-title"
              className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
            >
              <AnimatePresence mode="wait" initial={false}>
                <Routes location={location} key={location.pathname}>
                  <Route path="/" element={lazyPage(HomePage)} />
                  <Route path="/downloads" element={lazyPage(DownloadsPage)} />
                  <Route path="/account" element={lazyPage(AccountPage)} />
                  <Route path="/settings" element={lazyPage(SettingsPage)} />
                  <Route path="/about" element={lazyPage(AboutPage)} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AnimatePresence>
            </main>
          </div>
        </div>
        <DownloadEvents />
        <CommandPalette />
        <Toaster theme={resolved} position="bottom-right" />
      </TooltipProvider>
    </MotionProvider>
  );
}
