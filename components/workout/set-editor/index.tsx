"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import type { WorkoutSet, Exercise, MuscleGroup, SetFieldType } from "@/lib/types";
import {
  MUSCLE_GROUP_LABELS,
  DEFAULT_SET_FIELDS,
  SYSTEM_SET_FIELDS,
} from "@/lib/types";
import {
  updateWorkoutSet,
  deleteWorkoutSet,
  addSingleWorkoutSet,
  getExerciseStats,
  updateExerciseStats,
} from "@/lib/firebase/firestore";
import type { ExerciseStats } from "@/lib/types";
import { useRestTimer, type TimerState } from "@/components/timer/rest-timer-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Plus,
  Dumbbell,
  Loader2,
  Copy,
  Circle,
  ClipboardList,
  Search,
} from "lucide-react";
import { FloatingTimer } from "@/components/timer/floating-timer";

import type { LocalSet, DayExerciseInfo } from "@/lib/types";
import { mmssToSeconds } from "@/lib/utils";
import { SetRow } from "./SetRow";
import { BulkEditPopup } from "./BulkEditPopup";
import { ExerciseMemoScreen } from "./ExerciseMemoScreen";
import { ExerciseListPopup } from "./ExerciseListPopup";
import { StatsPanel } from "./StatsPanel";
import { ExerciseHistoryDetailModal } from "./ExerciseHistoryDetailModal";

interface SetEditorProps {
  exerciseId: string;
  exercise: Exercise | undefined;
  sets: WorkoutSet[];
  date: string;
  workoutId: string;
  userId: string;
  onClose: () => void;
  onSetsChanged: (updatedSets: WorkoutSet[]) => void;
  dayExercises?: DayExerciseInfo[];
  onSwitchExercise?: (exerciseId: string) => void;
}

export function SetEditor({
  exerciseId,
  exercise,
  sets,
  date,
  workoutId,
  userId,
  onClose,
  onSetsChanged,
  dayExercises,
  onSwitchExercise,
}: SetEditorProps) {
  const [localSets, setLocalSets] = useState<LocalSet[]>([]);
  const [expandedSet, setExpandedSet] = useState<number | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [exerciseListOpen, setExerciseListOpen] = useState(false);
  const [exerciseMemoOpen, setExerciseMemoOpen] = useState(false);
  const [historyDetailOpen, setHistoryDetailOpen] = useState(false);
  const [confirmResetIdx, setConfirmResetIdx] = useState<number | null>(null);
  const [exerciseStats, setExerciseStats] = useState<ExerciseStats | null>(null);
  const saveTimers = useRef<Record<string, NodeJS.Timeout>>({});
  const pendingSaves = useRef<Record<string, LocalSet>>({});
  const statsTimer = useRef<NodeJS.Timeout | null>(null);
  const exerciseStatsRef = useRef<ExerciseStats | null>(null);
  exerciseStatsRef.current = exerciseStats;

  const {
    timerState,
    restingSetIdx,
    startRestTimer: globalStartRestTimer,
    stopTimer: globalStopTimer,
    clearTimer: globalClearTimer,
    setTimerTarget,
    setOnCompleteSet,
    timerTarget,
    setRestingSetIdx,
    adjustTimerDuration,
  } = useRestTimer();

  const isTimerForThisExercise =
    timerTarget?.exerciseId === exerciseId && timerTarget?.workoutId === workoutId;
  const effectiveTimerState: TimerState = isTimerForThisExercise ? timerState : { mode: "idle" };
  const effectiveRestingSetIdx = isTimerForThisExercise ? restingSetIdx : null;

  const setsKey = useMemo(() => sets.map((s) => s.id).sort().join(","), [sets]);

  const syncToParent = useCallback(
    (updatedLocal: LocalSet[]) => {
      const synced = updatedLocal.map((s) => ({
        id: s.id,
        workout_id: s.workout_id,
        exercise_id: s.exercise_id,
        set_number: s.set_number,
        weight: s.weight,
        reps: s.reps,
        rest_seconds: s.rest_seconds,
        speed: s.speed,
        duration_seconds: s.duration_seconds,
        incline: s.incline,
        rpe: s.rpe,
        completed: s.completed,
        weightUnit: s.weightUnit,
        created_at:
          sets.find((orig) => orig.id === s.id)?.created_at || new Date().toISOString(),
      }));
      onSetsChanged(synced);
    },
    [sets, onSetsChanged]
  );

  useEffect(() => {
    const mapped = sets
      .filter((s) => s.exercise_id === exerciseId)
      .sort((a, b) => a.set_number - b.set_number)
      .map((s) => ({
        id: s.id,
        set_number: s.set_number,
        weight: s.weight,
        reps: s.reps,
        rest_seconds: s.rest_seconds ?? null,
        speed: s.speed ?? null,
        duration_seconds: s.duration_seconds ?? null,
        incline: s.incline ?? null,
        rpe: s.rpe ?? null,
        completed: s.completed ?? false,
        weightUnit: (s.weightUnit ?? "kg") as "kg" | "lb",
        workout_id: s.workout_id,
        exercise_id: s.exercise_id,
      }));
    setLocalSets(mapped);
  }, [setsKey, exerciseId]);

  // 운동 통계 캐시 문서 최초 로드
  useEffect(() => {
    getExerciseStats(userId, exerciseId)
      .then(setExerciseStats)
      .catch((err) => console.error("getExerciseStats error:", err));
  }, [userId, exerciseId]);

  // 세트 변경 시 통계 debounce 업데이트 (2초)
  useEffect(() => {
    if (localSets.length === 0) return;
    if (statsTimer.current) clearTimeout(statsTimer.current);
    statsTimer.current = setTimeout(() => {
      updateExerciseStats(userId, exerciseId, date, localSets, exerciseStatsRef.current)
        .then(() => getExerciseStats(userId, exerciseId))
        .then((updated) => { if (updated) setExerciseStats(updated); })
        .catch((err) => console.error("updateExerciseStats error:", err));
    }, 2000);
    return () => {
      if (statsTimer.current) clearTimeout(statsTimer.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localSets]);

  const localSetsRef = useRef(localSets);
  localSetsRef.current = localSets;

  useEffect(() => {
    if (!isTimerForThisExercise) return;
    const handler = (idx: number, _docId?: string) => {
      setLocalSets((prev) => {
        const updated = prev.map((p, i) => (i === idx ? { ...p, completed: true } : p));
        syncToParent(updated);
        return updated;
      });
    };
    setOnCompleteSet(handler);
    return () => {
      setOnCompleteSet(undefined);
    };
  }, [isTimerForThisExercise, setOnCompleteSet, syncToParent]);

  useEffect(() => {
    return () => {
      flushPendingSaves();
    };
  // flushPendingSaves는 ref만 사용하므로 deps 불필요
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const debouncedSave = useCallback((setData: LocalSet) => {
    if (setData.isNew) return;
    const key = setData.id;
    if (saveTimers.current[key]) clearTimeout(saveTimers.current[key]);
    pendingSaves.current[key] = setData;
    saveTimers.current[key] = setTimeout(() => {
      updateWorkoutSet(setData.id, {
        weight: setData.weight,
        reps: setData.reps,
        rest_seconds: setData.rest_seconds,
        speed: setData.speed,
        duration_seconds: setData.duration_seconds,
        incline: setData.incline,
        rpe: setData.rpe,
        completed: setData.completed,
        set_number: setData.set_number,
        weightUnit: setData.weightUnit,
      }).catch(console.error);
      delete saveTimers.current[key];
      delete pendingSaves.current[key];
    }, 600);
  }, []);

  // 대기 중인 debounce 저장을 즉시 실행
  const flushPendingSaves = useCallback(() => {
    Object.keys(saveTimers.current).forEach((key) => {
      clearTimeout(saveTimers.current[key]);
      const pending = pendingSaves.current[key];
      if (pending && !pending.isNew) {
        updateWorkoutSet(pending.id, {
          weight: pending.weight,
          reps: pending.reps,
          rest_seconds: pending.rest_seconds,
          speed: pending.speed,
          duration_seconds: pending.duration_seconds,
          incline: pending.incline,
          rpe: pending.rpe,
          completed: pending.completed,
          set_number: pending.set_number,
          weightUnit: pending.weightUnit,
        }).catch(console.error);
      }
    });
    saveTimers.current = {};
    pendingSaves.current = {};
  }, []);

  const startRestTimer = useCallback(
    (setIdx: number, restMmss: number | null, completeOldIdx?: number) => {
      setTimerTarget({
        exerciseId,
        exerciseName: exercise?.name ?? "",
        workoutId,
        date,
      });
      if (completeOldIdx !== undefined) {
        setRestingSetIdx(null);
        setLocalSets((prev) => {
          const updated = prev.map((p, i) =>
            i === completeOldIdx ? { ...p, completed: true } : p
          );
          if (updated[completeOldIdx] && !updated[completeOldIdx].isNew) {
            updateWorkoutSet(updated[completeOldIdx].id, { completed: true }).catch(console.error);
          }
          syncToParent(updated);
          return updated;
        });
      }
      const docId = localSetsRef.current[setIdx]?.id || "";
      globalStartRestTimer(setIdx, restMmss, docId);
    },
    [exerciseId, exercise?.name, workoutId, date, setTimerTarget, globalStartRestTimer, setRestingSetIdx, syncToParent]
  );

  const stopTimer = useCallback(
    (currentSetIdx: number) => {
      globalStopTimer(currentSetIdx);
    },
    [globalStopTimer]
  );

  const handleWeightUnitToggle = useCallback(
    (idx: number) => {
      setLocalSets((prev) => {
        const updated = prev.map((s, i) => {
          if (i !== idx) return s;
          const nextUnit: "kg" | "lb" = s.weightUnit === "kg" ? "lb" : "kg";
          const updatedSet = { ...s, weightUnit: nextUnit };
          if (!s.isNew) {
            updateWorkoutSet(s.id, { weightUnit: nextUnit }).catch(console.error);
          }
          return updatedSet;
        });
        syncToParent(updated);
        return updated;
      });
    },
    [syncToParent]
  );

  const handleStatusClick = (idx: number) => {
    const s = localSets[idx];
    if (s.completed) {
      setConfirmResetIdx(idx);
    } else {
      setLocalSets((prev) => {
        const updated = prev.map((p, i) => {
          if (i <= idx) {
            return { ...p, completed: true };
          }
          return p;
        });
        updated.forEach((set, i) => {
          if (i <= idx && !set.isNew) {
            updateWorkoutSet(set.id, { completed: true }).catch(console.error);
          }
        });
        syncToParent(updated);
        return updated;
      });
    }
  };

  const handleConfirmReset = () => {
    if (confirmResetIdx === null) return;
    const idx = confirmResetIdx;
    setLocalSets((prev) => {
      const updated = prev.map((p, i) => (i === idx ? { ...p, completed: false } : p));
      if (!updated[idx].isNew) {
        updateWorkoutSet(updated[idx].id, { completed: false }).catch(console.error);
      }
      syncToParent(updated);
      return updated;
    });
    setConfirmResetIdx(null);
  };

  const getSetStatus = (idx: number): "pending" | "done" => {
    if (localSets[idx]?.completed) return "done";
    return "pending";
  };

  const handleFieldChange = (idx: number, field: SetFieldType, value: number | null) => {
    setLocalSets((prev) => {
      const updated = prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
      debouncedSave(updated[idx]);
      return updated;
    });
  };

  const handleFieldAdjust = (idx: number, field: SetFieldType, delta: number) => {
    const isTimeField = field === "rest_seconds" || field === "duration_seconds";
    setLocalSets((prev) => {
      const updated = prev.map((p, i) => {
        if (i !== idx) return p;
        const current = p[field as keyof LocalSet] as number ?? 0;
        let newVal: number;
        if (isTimeField) {
          const currentSec = mmssToSeconds(current);
          const newSec = Math.max(0, currentSec + delta);
          const m = Math.floor(newSec / 60);
          const s = newSec % 60;
          newVal = m * 100 + s;
        } else {
          newVal = Math.max(0, current + delta);
        }
        return { ...p, [field]: newVal };
      });
      debouncedSave(updated[idx]);
      if (
        isTimeField &&
        field === "rest_seconds" &&
        isTimerForThisExercise &&
        effectiveRestingSetIdx === idx &&
        effectiveTimerState.mode === "running"
      ) {
        adjustTimerDuration(delta);
      }
      return updated;
    });
  };

  const handleDeleteSet = async (idx: number) => {
    const s = localSets[idx];
    if (deleteConfirm !== s.id) {
      setDeleteConfirm(s.id);
      return;
    }
    setDeleteConfirm(null);
    if (isTimerForThisExercise && timerState.mode === "running" && timerState.setDocId === s.id) {
      globalClearTimer();
    }
    if (isTimerForThisExercise && effectiveRestingSetIdx === idx) {
      globalClearTimer();
    }
    if (!s.isNew) {
      await deleteWorkoutSet(s.id).catch(console.error);
    }
    setLocalSets((prev) => {
      const filtered = prev.filter((_, i) => i !== idx);
      const renumbered = filtered.map((p, i) => ({ ...p, set_number: i + 1 }));
      syncToParent(renumbered);
      return renumbered;
    });
  };

  const activeSetFields = useMemo(() => {
    if (exercise?.set_fields && exercise.set_fields.length > 0) {
      if (exercise.category === "system" && !exercise.set_fields.includes("rpe")) {
        return [...exercise.set_fields, "rpe"] as typeof exercise.set_fields;
      }
      return exercise.set_fields;
    }
    if (exercise?.category === "system") return SYSTEM_SET_FIELDS;
    return DEFAULT_SET_FIELDS;
  }, [exercise]);

  const handleAddSet = async () => {
    const newSetNumber = localSets.length + 1;
    const lastSet = localSets[localSets.length - 1];
    setSaving(true);
    try {
      const created = await addSingleWorkoutSet({
        workout_id: workoutId,
        exercise_id: exerciseId,
        set_number: newSetNumber,
        weight: lastSet?.weight ?? (activeSetFields.includes("weight") ? 10 : null),
        reps: lastSet?.reps ?? (activeSetFields.includes("reps") ? 15 : null),
        rest_seconds: lastSet?.rest_seconds ?? (activeSetFields.includes("rest_seconds") ? 130 : null),
        speed: lastSet?.speed ?? (activeSetFields.includes("speed") ? 5 : null),
        duration_seconds:
          lastSet?.duration_seconds ?? (activeSetFields.includes("duration_seconds") ? 130 : null),
        incline: lastSet?.incline ?? (activeSetFields.includes("incline") ? 0 : null),
        rpe: lastSet?.rpe ?? null,
        completed: false,
      });
      const newLocal: LocalSet = {
        id: created.id,
        set_number: newSetNumber,
        weight: lastSet?.weight ?? (activeSetFields.includes("weight") ? 10 : null),
        reps: lastSet?.reps ?? (activeSetFields.includes("reps") ? 15 : null),
        rest_seconds: lastSet?.rest_seconds ?? (activeSetFields.includes("rest_seconds") ? 130 : null),
        speed: lastSet?.speed ?? (activeSetFields.includes("speed") ? 5 : null),
        duration_seconds:
          lastSet?.duration_seconds ?? (activeSetFields.includes("duration_seconds") ? 130 : null),
        incline: lastSet?.incline ?? (activeSetFields.includes("incline") ? 0 : null),
        rpe: lastSet?.rpe ?? null,
        completed: false,
        weightUnit: lastSet?.weightUnit ?? "kg",
        workout_id: workoutId,
        exercise_id: exerciseId,
      };
      setLocalSets((prev) => {
        const updated = [...prev, newLocal];
        syncToParent(updated);
        return updated;
      });
    } catch (err) {
      console.error("Add set error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    flushPendingSaves();
    const updatedSets = localSets.filter((s) => !s.isNew).map((s) => ({
      id: s.id,
      workout_id: s.workout_id,
      exercise_id: s.exercise_id,
      set_number: s.set_number,
      weight: s.weight,
      reps: s.reps,
      rest_seconds: s.rest_seconds,
      speed: s.speed,
      duration_seconds: s.duration_seconds,
      incline: s.incline,
      rpe: s.rpe,
      completed: s.completed,
      weightUnit: s.weightUnit,
      created_at:
        sets.find((orig) => orig.id === s.id)?.created_at || new Date().toISOString(),
    }));
    onSetsChanged(updatedSets);
    onClose();
  };

  const handleSwitchExercise = useCallback(
    (newExerciseId: string) => {
      flushPendingSaves();
      const updatedSets = localSets.filter((ls) => !ls.isNew).map((ls) => ({
        id: ls.id,
        workout_id: ls.workout_id,
        exercise_id: ls.exercise_id,
        set_number: ls.set_number,
        weight: ls.weight,
        reps: ls.reps,
        rest_seconds: ls.rest_seconds,
        speed: ls.speed,
        duration_seconds: ls.duration_seconds,
        incline: ls.incline,
        rpe: ls.rpe,
        completed: ls.completed,
        weightUnit: ls.weightUnit,
        created_at:
          sets.find((orig) => orig.id === ls.id)?.created_at || new Date().toISOString(),
      }));
      onSetsChanged(updatedSets);
      if (onSwitchExercise) onSwitchExercise(newExerciseId);
    },
    [localSets, sets, onSetsChanged, onSwitchExercise, flushPendingSaves]
  );

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" data-testid="set-editor">
      {/* 헤더 */}
      <div className="flex items-center gap-3 px-4 py-3 border-b shrink-0 safe-area-top pt-8">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={handleClose}
          data-testid="button-set-editor-back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <p className="text-base font-bold leading-tight" data-testid="text-set-editor-date">
          {date}
        </p>
      </div>

      {/* 운동 전환 도트 */}
      {dayExercises && dayExercises.length > 0 && (
        <div
          className="flex items-center justify-center gap-2 px-4 py-2.5 border-b shrink-0 cursor-pointer"
          onClick={() => setExerciseListOpen(true)}
          data-testid="button-exercise-dots"
        >
          {dayExercises.map((de) => (
            <div key={de.exerciseId} className="flex items-center justify-center">
              {de.exerciseId === exerciseId ? (
                <div className="w-3.5 h-3.5 rounded-full bg-primary" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-muted-foreground/30" />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* 운동 이름 */}
        <div className="px-4 py-3 border-b">
          <div className="flex items-center gap-2">
            {/* <Dumbbell className="h-5 w-5 text-primary" /> */}
            <h2 className="text-lg font-bold flex-1">{exercise?.name || "운동"}</h2>
              <button
                className="shrink-0 active:scale-90 transition-transform flex items-center justify-center"
                onClick={() => setExerciseMemoOpen(true)}
                data-testid="button-exercise-memo"
              >
                <ClipboardList className="h-5 w-5 text-muted-foreground" />
              </button>
              <button
                className="shrink-0 active:scale-90 transition-transform flex items-center justify-center"
                onClick={() => {
                  const name = exercise?.name || "운동";
                  const searchName = name.includes(":") ? name.split(":")[0] : name;
                  const q = encodeURIComponent(searchName);
                  window.open(
                    `https://www.youtube.com/results?search_query=${q}&sp=EgIYAQ%253D%253D`,
                    "_blank"
                  );
                }}
                data-testid="button-youtube-search"
              >
                <Search className="h-5 w-5 text-muted-foreground" />
              </button>
          </div>
          {exercise?.muscle_group && (
            <Badge variant="outline" className="text-xs h-5 px-2 mt-1">
              {MUSCLE_GROUP_LABELS[exercise.muscle_group as MuscleGroup] || exercise.muscle_group}
            </Badge>
          )}

          {/* 요약 통계 */}
          <StatsPanel
            localSets={localSets}
            date={date}
            stats={exerciseStats}
            onDetailsClick={() => setHistoryDetailOpen(true)}
          />
        </div>

        {/* 세트 목록 */}
        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 py-3">
          <div className="space-y-2">
            {localSets.map((s, idx) => (
              <SetRow
                key={s.id || idx}
                set={s}
                idx={idx}
                isExpanded={expandedSet === idx}
                isDeleteReady={deleteConfirm === s.id}
                status={getSetStatus(idx)}
                activeSetFields={activeSetFields}
                onToggleExpand={() => setExpandedSet(expandedSet === idx ? null : idx)}
                onDelete={() => handleDeleteSet(idx)}
                onStatusClick={() => handleStatusClick(idx)}
                onFieldChange={(field, value) => handleFieldChange(idx, field, value)}
                onFieldAdjust={(field, delta) => handleFieldAdjust(idx, field, delta)}
                onWeightUnitToggle={() => handleWeightUnitToggle(idx)}
                onRpeChange={(v) => {
                  const updated = [...localSets];
                  updated[idx] = { ...updated[idx], rpe: v };
                  setLocalSets(updated);
                  syncToParent(updated);
                  debouncedSave(updated[idx]);
                }}
              />
            ))}
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="px-4 py-3 border-t shrink-0">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-sm flex-1"
              onClick={() => setBulkEditOpen(true)}
              data-testid="button-bulk-edit"
            >
              일괄수정
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 text-sm flex-1 gap-1"
              data-testid="button-load-sets"
              disabled
            >
              <Copy className="h-3.5 w-3.5" /> 세트 불러오기
            </Button>
            <Button
              size="sm"
              className="h-9 text-sm flex-1 gap-1"
              onClick={handleAddSet}
              disabled={saving}
              data-testid="button-add-set"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              세트 추가
            </Button>
          </div>
        </div>

      </div>

      {/* 완료 해제 확인 다이얼로그 */}
      {confirmResetIdx !== null && (
        <div
          className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center"
          onClick={() => setConfirmResetIdx(null)}
        >
          <div
            className="bg-background rounded-xl p-5 mx-6 max-w-sm w-full shadow-lg"
            onClick={(e) => e.stopPropagation()}
            data-testid="confirm-reset-dialog"
          >
            <p className="text-sm font-medium text-center mb-4">
              이미 완료된 세트입니다.
              <br />
              체크를 해제하시겠습니까?
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="flex-1 h-10 text-sm"
                onClick={() => setConfirmResetIdx(null)}
                data-testid="button-confirm-cancel"
              >
                취소
              </Button>
              <Button
                className="flex-1 h-10 text-sm"
                onClick={handleConfirmReset}
                data-testid="button-confirm-ok"
              >
                확인
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 일괄수정 팝업 */}
      {bulkEditOpen && (
        <BulkEditPopup
          sets={localSets}
          restingSetIdx={effectiveRestingSetIdx}
          onAdjustTimer={adjustTimerDuration}
          onApply={(updated) => {
            setLocalSets(updated);
            syncToParent(updated);
            setBulkEditOpen(false);
          }}
          onCancel={() => setBulkEditOpen(false)}
          onSave={async (updated) => {
            setSaving(true);
            try {
              for (const s of updated) {
                if (!s.isNew) {
                  await updateWorkoutSet(s.id, {
                    weight: s.weight,
                    reps: s.reps,
                    rest_seconds: s.rest_seconds,
                    speed: s.speed,
                    duration_seconds: s.duration_seconds,
                    incline: s.incline,
                    rpe: s.rpe,
                  });
                }
              }
              setLocalSets(updated);
              syncToParent(updated);
              setBulkEditOpen(false);
            } catch (err) {
              console.error("Bulk save error:", err);
            } finally {
              setSaving(false);
            }
          }}
        />
      )}

      {/* 운동 목록 팝업 */}
      {dayExercises && (
        <ExerciseListPopup
          open={exerciseListOpen}
          onClose={() => setExerciseListOpen(false)}
          dayExercises={dayExercises}
          currentExerciseId={exerciseId}
          onSwitchExercise={handleSwitchExercise}
        />
      )}

      {/* 운동별 메모 화면 */}
      <ExerciseMemoScreen
        open={exerciseMemoOpen}
        onClose={() => setExerciseMemoOpen(false)}
        userId={userId}
        exerciseId={exerciseId}
        exerciseName={exercise?.name || "운동"}
      />

      {/* 운동 상세 히스토리 및 차트 모달 */}
      <ExerciseHistoryDetailModal
        open={historyDetailOpen}
        onClose={() => setHistoryDetailOpen(false)}
        userId={userId}
        exerciseId={exerciseId}
        exerciseName={exercise?.name || ""}
        muscleGroup={exercise?.muscle_group}
      />

      {/* 다른 운동의 타이머가 실행 중일 때 플로팅 버튼 */}
      {!isTimerForThisExercise && timerState.mode === "running" && timerTarget && (
        <FloatingTimer
          onNavigate={() => {
            if (onSwitchExercise && timerTarget.exerciseId) {
              onSwitchExercise(timerTarget.exerciseId);
            }
          }}
        />
      )}
    </div>
  );
}
