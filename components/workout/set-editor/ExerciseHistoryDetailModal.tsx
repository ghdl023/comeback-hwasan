"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { getExerciseWorkoutsByYear } from "@/lib/firebase/firestore";
import type { Workout, WorkoutSet, MuscleGroup } from "@/lib/types";
import { MUSCLE_GROUP_LABELS } from "@/lib/types";
import {
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ExerciseHistoryDetailModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup?: MuscleGroup | null;
}

interface DateGroupedSets {
  date: string;
  workout: Workout;
  sets: WorkoutSet[];
}

interface DayStatsRow {
  date: string;
  setCount: number;
  maxWeight: number;
  maxWeightReps: number;
  max1RM: number;
  volume: number;
}

function calc1RM(weight: number, reps: number): number {
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

function toDateStr(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// GitHub-style calendar 컴포넌트
const MONTH_LABELS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DOW_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

function WorkoutCalendarChart({
  workoutDates,
}: {
  workoutDates: string[];
}) {
  const dateSet = useMemo(() => new Set(workoutDates), [workoutDates]);

  const { weeks, monthLabels } = useMemo(() => {
    const year = new Date().getFullYear();
    const yearStart = new Date(year, 0, 1);
    const yearEnd   = new Date(year, 11, 31);

    const gridStart = new Date(yearStart);
    gridStart.setDate(gridStart.getDate() - gridStart.getDay());

    const weeks: (string | null)[][] = [];
    const monthLabels: { label: string; weekIndex: number }[] = [];
    let lastMonth = -1;
    const cur = new Date(gridStart);

    while (cur <= yearEnd) {
      const week: (string | null)[] = [];
      for (let dow = 0; dow < 7; dow++) {
        const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
        week.push(cur >= yearStart && cur <= yearEnd ? ds : null);
        cur.setDate(cur.getDate() + 1);
      }
      const firstValid = week.find((d) => d !== null);
      if (firstValid) {
        const m = new Date(firstValid + "T00:00:00").getMonth();
        if (m !== lastMonth) {
          monthLabels.push({ label: MONTH_LABELS[m], weekIndex: weeks.length });
          lastMonth = m;
        }
      }
      weeks.push(week);
    }
    return { weeks, monthLabels };
  }, []);

  const CELL = 11;
  const GAP = 2;
  const DOW_W = 24;

  return (
    <div className="w-full">
      <div className="overflow-x-auto pb-1">
      <div style={{ display: "inline-flex", flexDirection: "column", minWidth: "max-content" }}>
        <div style={{ display: "flex", paddingLeft: DOW_W, marginBottom: 4 }}>
          {weeks.map((_, wi) => {
            const ml = monthLabels.find((m) => m.weekIndex === wi);
            return (
              <div
                key={wi}
                style={{ width: CELL + GAP, fontSize: 9, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}
              >
                {ml ? ml.label : ""}
              </div>
            );
          })}
        </div>

        <div style={{ display: "flex" }}>
          <div style={{ width: DOW_W, display: "flex", flexDirection: "column", gap: GAP, marginRight: 0 }}>
            {DOW_LABELS.map((label, i) => (
              <div
                key={i}
                style={{ height: CELL, fontSize: 9, color: "var(--muted-foreground)", display: "flex", alignItems: "center" }}
              >
                {label}
              </div>
            ))}
          </div>

          {weeks.map((week, wi) => (
            <div key={wi} style={{ display: "flex", flexDirection: "column", gap: GAP, marginRight: GAP }}>
              {week.map((ds, di) => {
                const hit = ds !== null && dateSet.has(ds);
                const isToday = ds === toDateStr(new Date());
                return (
                  <div
                    key={di}
                    title={ds ?? ""}
                    className={
                      ds === null
                        ? ""
                        : hit
                        ? "bg-primary"
                        : isToday
                        ? "ring-1 ring-primary bg-muted/30"
                        : "bg-muted/30 ring-1 ring-border"
                    }
                    style={{ width: CELL, height: CELL, borderRadius: 2 }}
                  />
                );
              })}
            </div>
          ))}
        </div>

      </div>
      </div>
      <p className="text-[10px] text-muted-foreground text-center mt-2">
        {workoutDates.length === 0
          ? "해당 기간 운동 기록이 없습니다."
          : <>총 <span className="font-bold text-primary">{workoutDates.length}일</span> 운동 완료</>
        }
      </p>
    </div>
  );
}

export function ExerciseHistoryDetailModal({
  open,
  onClose,
  userId,
  exerciseId,
  exerciseName,
  muscleGroup,
}: ExerciseHistoryDetailModalProps) {
  const [loading, setLoading] = useState(false);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [activeTab, setActiveTab] = useState("history");
  const chartScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    setLoading(true);
    getExerciseWorkoutsByYear(userId, exerciseId)
      .then(({ workouts: w, sets: s }) => {
        setWorkouts(w);
        setSets(s);
      })
      .catch((err) => console.error("Failed to load exercise history:", err))
      .finally(() => setLoading(false));
  }, [open, userId, exerciseId]);

  // 차트 탭 노출시 가로 스크롤을 끝으로 이동
  useEffect(() => {
    if (activeTab === "chart" && chartScrollRef.current) {
      try {
        const scrollContainer = chartScrollRef.current;
        const maxScroll = scrollContainer.scrollWidth - scrollContainer.clientWidth;
        if (maxScroll > 0) {
          scrollContainer.scrollLeft = maxScroll;
        }
      } catch (err) {
        // 스크롤 오류 무시
      }
    }
  }, [activeTab]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, DateGroupedSets>();

    sets.forEach((set) => {
      const workout = workouts.find((w) => w.id === set.workout_id);
      if (!workout) return;

      const date = workout.performed_at.split("T")[0];
      if (!map.has(date)) {
        map.set(date, { date, workout, sets: [] });
      }
      map.get(date)!.sets.push(set);
    });

    return Array.from(map.values())
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((group) => ({
        ...group,
        sets: group.sets.sort((a, b) => a.set_number - b.set_number),
      }));
  }, [sets, workouts]);

  const chartData = useMemo(() => {
    const dateStatsMap = new Map<string, { weight: number; reps: number }>();

    sets.forEach((set) => {
      if (!set.weight || set.weight <= 0 || !set.reps || set.reps <= 0) return;

      const workout = workouts.find((w) => w.id === set.workout_id);
      if (!workout) return;

      const date = workout.performed_at.split("T")[0];
      const current = dateStatsMap.get(date);

      if (!current || set.weight > current.weight) {
        dateStatsMap.set(date, {
          weight: set.weight,
          reps: set.reps,
        });
      }
    });

    return Array.from(dateStatsMap.entries())
      .map(([date, stats]) => ({
        date,
        weight: Number(stats.weight),
        reps: Number(stats.reps),
        label: `${stats.weight}kgx${stats.reps}`,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [sets, workouts]);

  const statsTable = useMemo(() => {
    const dateStats = new Map<string, DayStatsRow>();

    sets.forEach((set) => {
      const workout = workouts.find((w) => w.id === set.workout_id);
      if (!workout) return;

      const date = workout.performed_at.split("T")[0];
      if (!dateStats.has(date)) {
        dateStats.set(date, {
          date,
          setCount: 0,
          maxWeight: 0,
          maxWeightReps: 0,
          max1RM: 0,
          volume: 0,
        });
      }

      const stats = dateStats.get(date)!;
      stats.setCount += 1;

      if (set.weight && set.weight > 0 && set.reps && set.reps > 0) {
        stats.volume += set.weight * set.reps;

        if (set.weight > stats.maxWeight) {
          stats.maxWeight = set.weight;
          stats.maxWeightReps = set.reps;
        }

        const oneRM = calc1RM(set.weight, set.reps);
        if (oneRM > stats.max1RM) {
          stats.max1RM = oneRM;
        }
      }
    });

    return Array.from(dateStats.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [sets, workouts]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-lg bg-background rounded-t-2xl flex flex-col h-[85dvh] safe-area-bottom"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b flex items-center justify-between shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold truncate">{exerciseName}</h2>
            {muscleGroup && (
              <Badge variant="outline" className="text-[9px] h-4 px-1.5 mt-1">
                {MUSCLE_GROUP_LABELS[muscleGroup]}
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Tabs & Content */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* 탭 버튼 */}
            <div className="grid grid-cols-2 border-b bg-muted/30 shrink-0">
              <button
                className={`py-2 text-xs font-medium transition-colors ${
                  activeTab === "history"
                    ? "border-b-2 border-primary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={(e) => { e.stopPropagation(); setActiveTab("history"); }}
              >
                히스토리
              </button>
              <button
                className={`py-2 text-xs font-medium transition-colors ${
                  activeTab === "chart"
                    ? "border-b-2 border-primary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                onClick={(e) => { e.stopPropagation(); setActiveTab("chart"); }}
              >
                통계
              </button>
            </div>

            {/* History Tab */}
            {activeTab === "history" && (
              <div className="flex-1 overflow-hidden flex flex-col">
              {/* 상단 고정 영역: Calendar */}
              <div className="px-4 py-3 shrink-0 border-b">
                <p className="text-[10px] font-medium text-muted-foreground mb-2">
                  {new Date().getFullYear()}년 운동 기록
                </p>
                <WorkoutCalendarChart
                  workoutDates={groupedByDate.map((g) => g.date)}
                />
              </div>

              {/* 하단 스크롤 영역: Date Grouped Sets */}
              <div className="flex-1 overflow-y-auto scrollbar-hide">
                <div className="px-4 py-3">
                  <p className="text-[10px] font-medium text-muted-foreground mb-2">
                    운동 세트 기록
                  </p>
                  <div className="space-y-1.5">
                    {groupedByDate.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-3">
                        올해 기록이 없습니다
                      </p>
                    ) : (
                      groupedByDate.map((group) => (
                        <div
                          key={group.date}
                          className="border rounded-lg p-2 space-y-1"
                        >
                          <div className="flex items-center gap-1.5">
                            <p className="text-[10px] font-semibold">{group.date}</p>
                            <p className="text-[9px] text-muted-foreground">
                              {group.sets.length}세트
                            </p>
                          </div>
                          <div className="space-y-0.5 pl-3">
                            {group.sets.map((set) => {
                              const validSet =
                                set.weight && set.weight > 0 && set.reps && set.reps > 0;
                              return (
                                <p
                                  key={set.id}
                                  className="text-[9px] text-muted-foreground leading-tight"
                                >
                                  {set.set_number}세트{" "}
                                  {validSet ? (
                                    <>
                                      {set.weight}kg {set.reps}회
                                      {set.rest_seconds && (
                                        <>
                                          {" "}
                                          휴식
                                          {Math.floor(set.rest_seconds / 60)}
                                          :
                                          {String(set.rest_seconds % 60).padStart(2, "0")}
                                        </>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-muted-foreground/50">-</span>
                                  )}
                                </p>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
              </div>
            )}

            {/* Chart Tab (Stats Table) */}
            {activeTab === "chart" && (
              <div className="flex-1 overflow-hidden flex flex-col">
              {/* 스크롤 영역: Stats Table */}
              <div className="flex-1 overflow-y-auto scrollbar-hide">
                <div className="px-4 py-3">
                  <p className="text-[10px] font-medium text-muted-foreground mb-1.5">
                    날짜별 통계
                  </p>
                  {statsTable.length === 0 ? (
                    <p className="text-xs text-muted-foreground text-center py-3">
                      통계 데이터가 없습니다
                    </p>
                  ) : (
                    <div className="rounded-lg border overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="h-6">
                            <TableHead className="text-[9px] font-medium px-1.5 py-1">
                              날짜
                            </TableHead>
                            <TableHead className="text-[9px] font-medium px-1.5 py-1 text-center">
                              세트
                            </TableHead>
                            <TableHead className="text-[9px] font-medium px-1.5 py-1 text-center">
                              최대무게
                            </TableHead>
                            <TableHead className="text-[9px] font-medium px-1.5 py-1 text-center">
                              1RM
                            </TableHead>
                            <TableHead className="text-[9px] font-medium px-1.5 py-1 text-center">
                              볼륨
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {statsTable.map((row) => (
                            <TableRow key={row.date} className="h-6">
                              <TableCell className="text-[9px] px-1.5 py-0.5 font-mono">
                                {row.date}
                              </TableCell>
                              <TableCell className="text-[9px] px-1.5 py-0.5 text-center">
                                {row.setCount}
                              </TableCell>
                              <TableCell className="text-[9px] px-1.5 py-0.5 text-center">
                                {row.maxWeight > 0
                                  ? `${row.maxWeight}×${row.maxWeightReps}`
                                  : "-"}
                              </TableCell>
                              <TableCell className="text-[9px] px-1.5 py-0.5 text-center">
                                {row.max1RM > 0 ? `${row.max1RM}` : "-"}
                              </TableCell>
                              <TableCell className="text-[9px] px-1.5 py-0.5 text-center">
                                {row.volume > 0 ? `${Math.round(row.volume)}` : "-"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
