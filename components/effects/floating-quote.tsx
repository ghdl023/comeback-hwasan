"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { getCalendarSettings, saveCalendarSettings } from "@/lib/firebase/firestore";
import { getQuoteIconSrc } from "@/lib/types";
import { X } from "lucide-react";
import Snowfall from "react-snowfall";

const ICON_SIZE = 64;
const AUTO_DISMISS_MS = 10000;
const BUBBLE_MAX_W = 240;
const LONG_PRESS_MS = 600;

function createPetalImages(): HTMLImageElement[] {
  if (typeof window === "undefined") return [];
  const colors = [
    "rgba(255, 182, 193, 0.85)",
    "rgba(255, 192, 203, 0.80)",
    "rgba(255, 160, 180, 0.75)",
    "rgba(248, 200, 220, 0.80)",
    "rgba(255, 175, 190, 0.70)",
  ];
  return colors.map((color) => {
    const canvas = document.createElement("canvas");
    canvas.width = 18;
    canvas.height = 18;
    const ctx = canvas.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(9, 2);
    ctx.bezierCurveTo(5, 0, 0, 4, 3, 10);
    ctx.bezierCurveTo(5, 14, 9, 16, 9, 16);
    ctx.bezierCurveTo(9, 16, 13, 14, 15, 10);
    ctx.bezierCurveTo(18, 4, 13, 0, 9, 2);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    const img = new Image();
    img.src = canvas.toDataURL();
    return img;
  });
}

export function FloatingQuote() {
  const { user } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [quotes, setQuotes] = useState<string[]>([]);
  const [intervalSeconds, setIntervalSeconds] = useState<number>(30);
  const [iconSrc, setIconSrc] = useState<string>("/images/icon/cm/cm01.png");
  const [currentQuote, setCurrentQuote] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [showCloseBtn, setShowCloseBtn] = useState(false);
  const [animationEnabled, setAnimationEnabled] = useState(true);

  const [position, setPosition] = useState({ x: -1, y: -1 });

  useEffect(() => { setMounted(true); }, []);
  const draggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const hasDraggedRef = useRef(false);
  const btnRef = useRef<HTMLDivElement>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settingsRef = useRef<{ showQuoteIcon: boolean } | null>(null);

  useEffect(() => {
    if (position.x === -1 && position.y === -1) {
      const fallback = {
        x: window.innerWidth - 16 - ICON_SIZE,
        y: window.innerHeight - 80 - ICON_SIZE,
      };
      const tryFindToday = () => {
        const now = new Date();
        const testId = `button-date-${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
        const el = document.querySelector(`[data-testid="${testId}"]`);
        if (el) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width / 2 - ICON_SIZE / 2;
          const cy = rect.top + rect.height / 2 - ICON_SIZE / 2;
          setPosition({
            x: Math.max(0, Math.min(cx, window.innerWidth - ICON_SIZE)),
            y: Math.max(0, Math.min(cy, window.innerHeight - ICON_SIZE)),
          });
        } else {
          setPosition(fallback);
        }
      };
      const timer = setTimeout(tryFindToday, 500);
      return () => clearTimeout(timer);
    }
  }, [position]);

  useEffect(() => {
    fetch("/data/quotes.json")
      .then((res) => res.json())
      .then((data) => setQuotes(data.quotes || []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!user?.uid) return;
    getCalendarSettings(user.uid).then((s) => {
      setIntervalSeconds(s.quoteIntervalSeconds);
      setIconSrc(getQuoteIconSrc(s.quoteIconId));
      setAnimationEnabled(s.showQuoteAnimation !== false);
      settingsRef.current = { showQuoteIcon: s.showQuoteIcon };
      if (!s.showQuoteIcon) setHidden(true);
    }).catch(() => {});
  }, [user?.uid]);

  useEffect(() => {
    const handleInterval = (e: Event) => {
      const val = (e as CustomEvent).detail;
      if (typeof val === "number") setIntervalSeconds(val);
    };
    const handleIcon = (e: Event) => {
      const val = (e as CustomEvent).detail;
      if (typeof val === "string") setIconSrc(getQuoteIconSrc(val));
    };
    const handleVisibility = (e: Event) => {
      const val = (e as CustomEvent).detail;
      if (typeof val === "boolean") setHidden(!val);
    };
    const handleAnimation = (e: Event) => {
      const val = (e as CustomEvent).detail;
      if (typeof val === "boolean") setAnimationEnabled(val);
    };
    window.addEventListener("quote-interval-changed", handleInterval);
    window.addEventListener("quote-icon-changed", handleIcon);
    window.addEventListener("quote-visibility-changed", handleVisibility);
    window.addEventListener("quote-animation-changed", handleAnimation);
    return () => {
      window.removeEventListener("quote-interval-changed", handleInterval);
      window.removeEventListener("quote-icon-changed", handleIcon);
      window.removeEventListener("quote-visibility-changed", handleVisibility);
      window.removeEventListener("quote-animation-changed", handleAnimation);
    };
  }, []);

  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const dismissQuote = useCallback(() => {
    clearDismissTimer();
    setFadeOut(true);
    setTimeout(() => {
      setVisible(false);
      setCurrentQuote(null);
      setFadeOut(false);
    }, 400);
  }, [clearDismissTimer]);

  const showRandomQuote = useCallback(() => {
    if (quotes.length === 0) return;
    clearDismissTimer();
    const idx = Math.floor(Math.random() * quotes.length);
    setCurrentQuote(quotes[idx]);
    setVisible(true);
    setFadeOut(false);
    dismissTimerRef.current = setTimeout(() => {
      dismissQuote();
    }, AUTO_DISMISS_MS);
  }, [quotes, clearDismissTimer, dismissQuote]);

  useEffect(() => {
    if (quotes.length === 0 || !user || intervalSeconds <= 0 || hidden) return;
    autoTimerRef.current = setInterval(() => {
      showRandomQuote();
    }, intervalSeconds * 1000);
    return () => {
      if (autoTimerRef.current) clearInterval(autoTimerRef.current);
    };
  }, [quotes, user, showRandomQuote, intervalSeconds, hidden]);

  const handleIconTap = useCallback(() => {
    if (showCloseBtn) {
      setShowCloseBtn(false);
      return;
    }
    if (visible) {
      dismissQuote();
    } else {
      showRandomQuote();
    }
  }, [visible, dismissQuote, showRandomQuote, showCloseBtn]);

  const handleHideIcon = useCallback(async () => {
    setHidden(true);
    setShowCloseBtn(false);
    if (visible) dismissQuote();
    if (user?.uid) {
      try {
        const s = await getCalendarSettings(user.uid);
        await saveCalendarSettings(user.uid, { ...s, showQuoteIcon: false });
        window.dispatchEvent(new CustomEvent("quote-visibility-changed", { detail: false }));
      } catch (err) {
        console.error("Hide quote icon error:", err);
      }
    }
  }, [user?.uid, visible, dismissQuote]);

  const clampPosition = useCallback((x: number, y: number) => {
    return {
      x: Math.max(0, Math.min(window.innerWidth - ICON_SIZE, x)),
      y: Math.max(0, Math.min(window.innerHeight - ICON_SIZE, y)),
    };
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      draggingRef.current = true;
      hasDraggedRef.current = false;
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        posX: position.x,
        posY: position.y,
      };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

      clearLongPress();
      longPressTimerRef.current = setTimeout(() => {
        if (!hasDraggedRef.current) {
          setShowCloseBtn(true);
        }
      }, LONG_PRESS_MS);
    },
    [position, clearLongPress],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!draggingRef.current) return;
      e.preventDefault();
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        hasDraggedRef.current = true;
        clearLongPress();
      }
      const newPos = clampPosition(
        dragStartRef.current.posX + dx,
        dragStartRef.current.posY + dy,
      );
      setPosition(newPos);
    },
    [clampPosition, clearLongPress],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      clearLongPress();
      const wasDragging = draggingRef.current;
      draggingRef.current = false;
      if (wasDragging && !hasDraggedRef.current && !showCloseBtn) {
        handleIconTap();
      }
    },
    [handleIconTap, clearLongPress, showCloseBtn],
  );

  const petalImages = useMemo(() => {
    if (!mounted) return [];
    return createPetalImages();
  }, [mounted]);

  if (!mounted || !user || position.x === -1 || hidden) return null;

  const bubbleLeft = Math.max(
    8,
    Math.min(position.x + ICON_SIZE / 2 - BUBBLE_MAX_W / 2, window.innerWidth - BUBBLE_MAX_W - 8)
  );
  const bubbleBottom = window.innerHeight - position.y + 8;
  const arrowLeft = position.x + ICON_SIZE / 2 - bubbleLeft;

  return (
    <>
      {visible && currentQuote && animationEnabled && petalImages.length > 0 && (
        <div
          className={`fixed inset-0 z-[9998] pointer-events-none transition-opacity duration-500 ${fadeOut ? "opacity-0" : "opacity-100"}`}
        >
          <Snowfall
            snowflakeCount={35}
            radius={[4, 16]}
            speed={[1.5, 4.0]}
            wind={[-0.5, 1.5]}
            rotationSpeed={[-1, 1]}
            images={petalImages}
            style={{ width: "100%", height: "100%", position: "absolute" }}
          />
        </div>
      )}

      {visible && currentQuote && (
        <div
          className={`fixed z-[9999] transition-opacity duration-400 ${fadeOut ? "opacity-0" : "opacity-100"}`}
          style={{
            left: bubbleLeft,
            bottom: bubbleBottom,
            maxWidth: BUBBLE_MAX_W,
            pointerEvents: "auto",
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            dismissQuote();
          }}
          data-testid="bubble-quote"
        >
          <div className="relative bg-white dark:bg-zinc-800 rounded-xl shadow-lg border border-gray-200 dark:border-zinc-700 px-3 py-2.5">
            <p className="text-sm leading-relaxed text-gray-800 dark:text-gray-200 break-keep">
              &ldquo;{currentQuote}&rdquo;
            </p>
            <svg
              className="absolute"
              width="14"
              height="8"
              viewBox="0 0 14 8"
              style={{
                bottom: -8,
                left: Math.max(12, Math.min(arrowLeft - 7, BUBBLE_MAX_W - 26)),
              }}
            >
              <path d="M0 0 L7 8 L14 0" className="fill-gray-200 dark:fill-zinc-700" />
              <path d="M1 0 L7 6.5 L13 0" className="fill-white dark:fill-zinc-800" />
            </svg>
          </div>
        </div>
      )}

      <div
        ref={btnRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="fixed z-[10000] rounded-full shadow-lg hover:shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing select-none touch-none"
        style={{
          left: position.x,
          top: position.y,
          width: ICON_SIZE,
          height: ICON_SIZE,
          overflow: "visible",
        }}
        data-testid="button-floating-quote"
      >
        <div className="w-full h-full rounded-full overflow-hidden">
          <img
            src={iconSrc}
            alt="청명"
            width={ICON_SIZE}
            height={ICON_SIZE}
            className="w-full h-full object-cover pointer-events-none"
            draggable={false}
          />
        </div>
        {showCloseBtn && (
          <button
            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center shadow-md z-10"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              handleHideIcon();
            }}
            data-testid="button-hide-quote-icon"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </>
  );
}
