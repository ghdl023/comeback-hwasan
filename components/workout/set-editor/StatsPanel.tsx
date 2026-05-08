"use client";

import { useMemo } from "react";
import { Dumbbell, TrendingUp, BarChart2 } from "lucide-react";
import type { ExerciseStats, LocalSet } from "@/lib/types";

interface StatsPanelProps {
  localSets: LocalSet[];
  date: string;
  stats: ExerciseStats | null;
  onDetailsClick?: () => void;
}

/** Epley 공식으로 1RM 추정 */
function calc1RM(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

function fmt1dp(v: number): string {
  return Number.isInteger(v) ? `${v}` : v.toFixed(1);
}

function fmtWeight(v: number | null | undefined): string {
  if (v === null || v === undefined || v === 0) return "-";
  return `${fmt1dp(v)}kg`;
}

function fmtWR(w: number | null | undefined, r: number | null | undefined): string {
  if (!w || !r) return "-";
  return `${fmt1dp(w)}kg × ${r}회`;
}

export function StatsPanel({ localSets, date, stats, onDetailsClick }: StatsPanelProps) {
  // ── 현재 세션 계산 ──────────────────────────────────────────────────────────
  const current = useMemo(() => {
    const valid = localSets.filter(
      (s) => s.weight !== null && s.weight > 0 && s.reps !== null && s.reps > 0
    );
    if (valid.length === 0) return null;

    const maxWeightSet = valid.reduce((m, s) => ((s.weight ?? 0) > (m.weight ?? 0) ? s : m));
    const volume = localSets.reduce((sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0), 0);
    const max1RM = valid.reduce((m, s) => {
      const v = calc1RM(s.weight!, s.reps!);
      return v > m ? v : m;
    }, 0);

    return {
      maxWeight: maxWeightSet.weight ?? 0,
      maxWeightReps: maxWeightSet.reps ?? 0,
      volume: Math.round(volume * 10) / 10,
      max1RM,
    };
  }, [localSets]);

  // ── 이전 세션 (현재 날짜 제외 가장 최근) ─────────────────────────────────────
  const prev = useMemo(
    () => stats?.recent_sessions.find((s) => s.date !== date) ?? null,
    [stats, date]
  );

  // ── 역대 최고 (현재 값과 비교하여 더 높은 쪽 표시) ─────────────────────────────
  const best = useMemo(() => {
    if (!stats) return null;
    return {
      maxWeight: Math.max(stats.best_weight, current?.maxWeight ?? 0),
      maxWeightReps:
        (current?.maxWeight ?? 0) > stats.best_weight
          ? (current?.maxWeightReps ?? 0)
          : stats.best_weight_reps,
      max1RM: Math.max(stats.best_1rm, current?.max1RM ?? 0),
      volume: Math.max(stats.best_volume, current?.volume ?? 0),
    };
  }, [stats, current]);

  return (
    <div
      className={`pt-2 grid grid-cols-3 gap-2 shrink-0 ${
        onDetailsClick ? "cursor-pointer hover:opacity-80 transition-opacity" : ""
      }`}
      onClick={onDetailsClick}
    >
      {/* ── 최대 무게 ── */}
      <div className="bg-card rounded-xl border shadow-sm p-2.5 flex flex-col gap-1">
        <div className="flex items-center gap-1 text-muted-foreground">
          <Dumbbell className="h-3 w-3 shrink-0" />
          <span className="text-[10px] font-medium">최대 무게</span>
        </div>
        <p className="text-sm font-bold leading-tight">
          {current ? fmtWR(current.maxWeight, current.maxWeightReps) : "-"}
        </p>
        <div className="space-y-0.5">
          <p className="text-[10px] text-muted-foreground leading-tight">
            <span className="text-muted-foreground/60">이전</span>{" "}
            {prev ? fmtWR(prev.max_weight, prev.max_weight_reps) : "-"}
          </p>
          <p className="text-[10px] text-muted-foreground leading-tight">
            <span className="text-muted-foreground/60">최고</span>{" "}
            {best ? fmtWR(best.maxWeight, best.maxWeightReps) : "-"}
          </p>
        </div>
      </div>

      {/* ── 최대 1RM ── */}
      <div className="bg-card rounded-xl border shadow-sm p-2.5 flex flex-col gap-1">
        <div className="flex items-center gap-1 text-muted-foreground">
          <TrendingUp className="h-3 w-3 shrink-0" />
          <span className="text-[10px] font-medium">최대 1RM</span>
        </div>
        <p className="text-sm font-bold leading-tight">
          {current?.max1RM ? `${fmt1dp(current.max1RM)}kg` : "-"}
        </p>
        <div className="space-y-0.5">
          <p className="text-[10px] text-muted-foreground leading-tight">
            <span className="text-muted-foreground/60">이전</span>{" "}
            {prev?.max_1rm ? `${fmt1dp(prev.max_1rm)}kg` : "-"}
          </p>
          <p className="text-[10px] text-muted-foreground leading-tight">
            <span className="text-muted-foreground/60">최고</span>{" "}
            {best?.max1RM ? `${fmt1dp(best.max1RM)}kg` : "-"}
          </p>
        </div>
      </div>

      {/* ── 전체 볼륨 ── */}
      <div className="bg-card rounded-xl border shadow-sm p-2.5 flex flex-col gap-1">
        <div className="flex items-center gap-1 text-muted-foreground">
          <BarChart2 className="h-3 w-3 shrink-0" />
          <span className="text-[10px] font-medium">전체 볼륨</span>
        </div>
        <p className="text-sm font-bold leading-tight">
          {current?.volume ? fmtWeight(current.volume) : "-"}
        </p>
        <div className="space-y-0.5">
          <p className="text-[10px] text-muted-foreground leading-tight">
            <span className="text-muted-foreground/60">이전</span>{" "}
            {prev?.volume ? fmtWeight(prev.volume) : "-"}
          </p>
          <p className="text-[10px] text-muted-foreground leading-tight">
            <span className="text-muted-foreground/60">최고</span>{" "}
            {best?.volume ? fmtWeight(best.volume) : "-"}
          </p>
        </div>
      </div>
    </div>
  );
}