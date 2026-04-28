import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ─── Workout / Set utils ──────────────────────────────────────────────────────

export const KG_TO_LB = 2.20462;
export const LB_TO_KG = 0.453592;
export const LB_STEP = 5;

/** mmss 포맷 숫자(e.g. 130 → "01:30")를 input 표시용 문자열로 변환 */
export function formatRestDisplay(v: number | null): string {
  if (v === null || v === 0) return "";
  const m = Math.floor(v / 100);
  const s = v % 100;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** mmss 포맷 숫자를 레이블 표시용 문자열로 변환 (null이면 "-") */
export function formatRestLabel(v: number | null): string {
  if (v === null) return "-";
  const m = Math.floor(v / 100);
  const s = v % 100;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** mmss 포맷 숫자 → 초 변환 */
export function mmssToSeconds(v: number | null): number {
  if (v === null || v === 0) return 0;
  const m = Math.floor(v / 100);
  const s = v % 100;
  return m * 60 + s;
}

/** 초 → "MM:SS" 문자열 변환 */
export function secondsToMMSS(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
