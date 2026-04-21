"use client";

import { createContext, useContext, useState, useRef, useCallback, useEffect, type ReactNode } from "react";
import { updateWorkoutSet } from "@/lib/firebase/firestore";

export type TimerState =
  | { mode: "idle" }
  | { mode: "running"; setIdx: number; setDocId: string; totalSec: number; remainSec: number }
  | { mode: "next"; nextSetIdx: number };

export interface TimerTarget {
  exerciseId: string;
  exerciseName: string;
  workoutId: string;
  date: string;
}

interface RestTimerContextValue {
  timerState: TimerState;
  setTimerState: React.Dispatch<React.SetStateAction<TimerState>>;
  restingSetIdx: number | null;
  setRestingSetIdx: React.Dispatch<React.SetStateAction<number | null>>;
  timerTarget: TimerTarget | null;
  setTimerTarget: (target: TimerTarget | null) => void;
  startRestTimer: (setIdx: number, restMmss: number | null, setDocId?: string) => void;
  stopTimer: (currentSetIdx: number) => void;
  clearTimer: () => void;
  completeSetGlobal: (idx: number) => void;
  setOnCompleteSet: (fn: ((idx: number, docId?: string) => void) | undefined) => void;
  adjustTimerDuration: (deltaSec: number) => void;
  timerRef: React.MutableRefObject<NodeJS.Timeout | null>;
}

const RestTimerContext = createContext<RestTimerContextValue | null>(null);

function mmssToSeconds(v: number | null): number {
  if (v === null || v === 0) return 0;
  const m = Math.floor(v / 100);
  const s = v % 100;
  return m * 60 + s;
}

// ─── Service Worker 헬퍼 ────────────────────────────────────────────────────

async function getSW(): Promise<ServiceWorker | null> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.ready.catch(() => null);
  return reg?.active ?? null;
}

function postToSW(msg: object) {
  getSW().then((sw) => sw?.postMessage(msg)).catch(() => {});
}

// ─── 알림 권한 ───────────────────────────────────────────────────────────────

async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}

// ─── Provider ────────────────────────────────────────────────────────────────

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [timerState, setTimerState] = useState<TimerState>({ mode: "idle" });
  const [restingSetIdx, setRestingSetIdx] = useState<number | null>(null);
  const [timerTarget, setTimerTarget] = useState<TimerTarget | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const onCompleteSetRef = useRef<((idx: number, docId?: string) => void) | undefined>(undefined);
  const timerTargetRef = useRef<TimerTarget | null>(null);

  // 백그라운드 정확도를 위해 endTime 기준으로 관리
  const timerEndTimeRef = useRef<number>(0);

  const setTimerTargetWrapped = useCallback((target: TimerTarget | null) => {
    timerTargetRef.current = target;
    setTimerTarget(target);
  }, []);

  const setOnCompleteSet = useCallback((fn: ((idx: number, docId?: string) => void) | undefined) => {
    onCompleteSetRef.current = fn;
  }, []);

  const lastRunningDocIdRef = useRef<string>("");

  useEffect(() => {
    if (timerState.mode === "running" && timerState.setDocId) {
      lastRunningDocIdRef.current = timerState.setDocId;
    }
  }, [timerState]);

  const completeSetGlobal = useCallback((idx: number) => {
    setRestingSetIdx(null);
    timerEndTimeRef.current = 0;
    // SW에 타이머 취소 알림 (이미 완료됐으므로 알림 필요 없음)
    postToSW({ type: "CANCEL_TIMER" });
    const docId = lastRunningDocIdRef.current;
    if (docId) {
      updateWorkoutSet(docId, { completed: true }).catch(console.error);
    }
    if (onCompleteSetRef.current) {
      onCompleteSetRef.current(idx, docId);
    }
  }, []);

  const startRestTimer = useCallback((setIdx: number, restMmss: number | null, setDocId?: string) => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;

    const totalSec = mmssToSeconds(restMmss);
    setRestingSetIdx(setIdx);

    if (totalSec <= 0) {
      setTimerState({ mode: "idle" });
      return;
    }

    const docId = setDocId || "";
    const endTime = Date.now() + totalSec * 1000;
    timerEndTimeRef.current = endTime;

    setTimerState({ mode: "running", setIdx, setDocId: docId, totalSec, remainSec: totalSec });

    // Service Worker에 백그라운드 알림 예약 (세트 에디터 진입 정보 포함)
    postToSW({
      type: "SCHEDULE_TIMER",
      endTime,
      exerciseName: timerTargetRef.current?.exerciseName ?? "",
      exerciseId: timerTargetRef.current?.exerciseId ?? "",
      date: timerTargetRef.current?.date ?? "",
    });

    // 알림 권한 요청 (최초 타이머 시작 시)
    requestNotificationPermission();

    // endTime 기준으로 remainSec 계산 (드리프트 없음)
    timerRef.current = setInterval(() => {
      setTimerState((prev) => {
        if (prev.mode !== "running") return prev;
        const remaining = Math.ceil((timerEndTimeRef.current - Date.now()) / 1000);
        if (remaining <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          setTimeout(() => completeSetGlobal(prev.setIdx), 0);
          return { mode: "next", nextSetIdx: prev.setIdx + 1 };
        }
        return { ...prev, remainSec: remaining };
      });
    }, 500); // 500ms 간격으로 체크 → 1초 오차 없음
  }, [completeSetGlobal]);

  // ─── 백그라운드 복귀 처리 (Page Visibility API) ───────────────────────────
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;

      setTimerState((prev) => {
        if (prev.mode !== "running") return prev;

        const remaining = Math.ceil((timerEndTimeRef.current - Date.now()) / 1000);

        if (remaining <= 0) {
          // 백그라운드에서 타이머가 이미 끝났음
          if (timerRef.current) clearInterval(timerRef.current);
          timerRef.current = null;
          setTimeout(() => completeSetGlobal(prev.setIdx), 0);
          return { mode: "next", nextSetIdx: prev.setIdx + 1 };
        }

        // 정확한 남은시간으로 즉시 업데이트
        return { ...prev, remainSec: remaining };
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [completeSetGlobal]);

  const stopTimer = useCallback((currentSetIdx: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    timerEndTimeRef.current = 0;
    completeSetGlobal(currentSetIdx);
    setTimerState({ mode: "next", nextSetIdx: currentSetIdx + 1 });
  }, [completeSetGlobal]);

  const adjustTimerDuration = useCallback((deltaSec: number) => {
    setTimerState((prev) => {
      if (prev.mode !== "running") return prev;
      const newEndTime = timerEndTimeRef.current + deltaSec * 1000;
      const newTotal = Math.max(1, prev.totalSec + deltaSec);
      const remaining = Math.ceil((newEndTime - Date.now()) / 1000);

      if (remaining <= 0) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        timerEndTimeRef.current = 0;
        setTimeout(() => completeSetGlobal(prev.setIdx), 0);
        return { mode: "next", nextSetIdx: prev.setIdx + 1 };
      }

      timerEndTimeRef.current = newEndTime;

      // SW에 새로운 endTime으로 재예약
      postToSW({
        type: "SCHEDULE_TIMER",
        endTime: newEndTime,
        exerciseName: timerTargetRef.current?.exerciseName ?? "",
        exerciseId: timerTargetRef.current?.exerciseId ?? "",
        date: timerTargetRef.current?.date ?? "",
      });

      return { ...prev, totalSec: newTotal, remainSec: remaining };
    });
  }, [completeSetGlobal]);

  const clearTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    timerEndTimeRef.current = 0;
    postToSW({ type: "CANCEL_TIMER" });
    setTimerState({ mode: "idle" });
    setRestingSetIdx(null);
    setTimerTarget(null);
    timerTargetRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, []);

  return (
    <RestTimerContext.Provider
      value={{
        timerState,
        setTimerState,
        restingSetIdx,
        setRestingSetIdx,
        timerTarget,
        setTimerTarget: setTimerTargetWrapped,
        startRestTimer,
        stopTimer,
        clearTimer,
        completeSetGlobal,
        setOnCompleteSet,
        adjustTimerDuration,
        timerRef,
      }}
    >
      {children}
    </RestTimerContext.Provider>
  );
}

export function useRestTimer() {
  const ctx = useContext(RestTimerContext);
  if (!ctx) throw new Error("useRestTimer must be used within RestTimerProvider");
  return ctx;
}
