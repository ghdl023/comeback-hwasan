"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { AuthProvider } from "@/components/auth/auth-provider";
import { RestTimerProvider } from "@/components/timer/rest-timer-context";
import { FloatingQuote } from "@/components/effects/floating-quote";

export function ClientProviders({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    if (!("serviceWorker" in navigator)) return;

    // 타이머 Service Worker 등록
    navigator.serviceWorker
      .register("/timer-sw.js", { scope: "/" })
      .catch((err) => console.warn("[SW] 등록 실패:", err));

    // SW → 앱: 알림 클릭 시 세트 에디터 오픈 메시지 수신
    const handleSWMessage = (event: MessageEvent) => {
      if (event.data?.type === "OPEN_SET_EDITOR") {
        window.dispatchEvent(
          new CustomEvent("openSetEditor", {
            detail: {
              exerciseId: event.data.exerciseId,
              date: event.data.date,
            },
          })
        );
      }
    };

    navigator.serviceWorker.addEventListener("message", handleSWMessage);
    return () => navigator.serviceWorker.removeEventListener("message", handleSWMessage);
  }, []);

  if (!mounted) return null;

  return (
    <ThemeProvider>
      <AuthProvider>
        <RestTimerProvider>
          {children}
          <FloatingQuote />
        </RestTimerProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
