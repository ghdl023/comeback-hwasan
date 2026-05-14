"use client";

import { useAuth } from "@/components/auth/auth-provider";
import {
  getWorkouts,
  getWorkoutSetsByUser,
  getExercises,
  getBodyRecord,
  saveBodyRecord,
  getMemos,
  addMemo,
  updateMemo,
  deleteMemo,
  addWorkout,
  addWorkoutSets,
  deleteExerciseSetsFromWorkouts,
  getMemosByUserMonth,
  getBodyRecordsByMonth,
  getLatestBodyRecord,
  updateWorkoutExerciseOrder,
  updateWorkoutFields,
  getCalendarSettings,
  saveCalendarSettings,
  DEFAULT_CALENDAR_SETTINGS,
  getWorkoutTemplates,
  deleteWorkout,
  deleteWorkoutTemplate,
  unlinkWorkoutsByTemplateId,
} from "@/lib/firebase/firestore";
import type {
  Workout,
  WorkoutSet,
  WorkoutTemplate,
  Exercise,
  MuscleGroup,
  Memo,
  BodyRecord,
  CalendarSettings,
} from "@/lib/types";
import { MUSCLE_GROUP_LABELS, DEFAULT_SET_FIELDS, EXERCISE_CATEGORY_LABELS } from "@/lib/types";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { AppShell } from "@/components/layout/app-shell";
import { ExerciseSelector, type ExistingDayExercise } from "@/components/workout/exercise-selector";
import { SetEditor } from "@/components/workout/set-editor";
import { SortableExerciseList } from "@/components/workout/sortable-exercise-list";
import { FloatingTimer } from "@/components/timer/floating-timer";
import { WorkoutHistoryCalendar } from "@/components/dashboard/workout-history-calendar";
import { CalendarSettingsModal } from "@/components/dashboard/calendar-settings-modal";
import { BodyInfoChart } from "@/components/dashboard/body-info-chart";
import { TemplateCreate } from "@/components/workout/template-create";
import { useRestTimer } from "@/components/timer/rest-timer-context";
import {
  Loader2,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  CalendarCheck,
  CalendarDays,
  Repeat,
  Dumbbell,
  Clock,
  Weight,
  Plus,
  ArrowLeft,
  Save,
  StickyNote,
  Check,
  Trash2,
  Activity,
  ClipboardList,
  CircleCheck,
  MoreVertical,
  X,
  Moon,
  Sun,
  Wand2,
} from "lucide-react";

type DetailTab = "exercises" | "body" | "memo";

interface DayCell {
  date: Date;
  isCurrentMonth: boolean;
}

interface WeekRow {
  weekNumber: number;
  days: DayCell[];
}

interface DayInfo {
  duration: number;
  setCount: number;
  workoutCount: number;
  muscleGroups: { name: string; count: number; exerciseCount: number }[];
  bodyWeight: number | null;
  bodySkeletalMuscle: number | null;
  bodyFat: number | null;
  memoText: string | null;
  templateName: string | null;
  templateColor: string | null;
  isRestDay: boolean;
}

let _dashCache: {
  uid: string;
  workouts: Workout[];
  sets: WorkoutSet[];
  exercises: Exercise[];
  calendarSettings: CalendarSettings;
  templates: WorkoutTemplate[];
} | null = null;

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const { timerState, timerTarget, clearTimer, setOnCompleteSet } = useRestTimer();
  const hasCached = user && _dashCache?.uid === user.uid;
  const [workouts, setWorkouts] = useState<Workout[]>(hasCached ? _dashCache!.workouts : []);
  const [sets, setSets] = useState<WorkoutSet[]>(hasCached ? _dashCache!.sets : []);
  const [exercises, setExercises] = useState<Exercise[]>(hasCached ? _dashCache!.exercises : []);
  const [loading, setLoading] = useState(!hasCached);
  const today = useMemo(() => new Date(), []);
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [currentMonth, setCurrentMonth] = useState(() => {
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const monthPickerRef = useRef<HTMLDivElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);

  const [detailOpen, setDetailOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<DetailTab>("exercises");

  const [bodyWeight, setBodyWeight] = useState("");
  const [skeletalMuscle, setSkeletalMuscle] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [bodySaving, setBodySaving] = useState(false);
  const [bodyChartRefreshKey, setBodyChartRefreshKey] = useState(0);

  const [memos, setMemos] = useState<Memo[]>([]);
  const [memoAddOpen, setMemoAddOpen] = useState(false);
  const [memoContent, setMemoContent] = useState("");
  const [memoShowOnCalendar, setMemoShowOnCalendar] = useState(false);
  const [memoSaving, setMemoSaving] = useState(false);
  const [editingMemo, setEditingMemo] = useState<Memo | null>(null);
  const [isNewMemo, setIsNewMemo] = useState(false);
  const memoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [monthlyMemos, setMonthlyMemos] = useState<Memo[]>([]);
  const [monthlyBodyRecords, setMonthlyBodyRecords] = useState<BodyRecord[]>(
    [],
  );
  const [adjacentMemos, setAdjacentMemos] = useState<{ prev: Memo[]; next: Memo[] }>({ prev: [], next: [] });
  const [adjacentBodyRecords, setAdjacentBodyRecords] = useState<{ prev: BodyRecord[]; next: BodyRecord[] }>({ prev: [], next: [] });
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [swipeAnimating, setSwipeAnimating] = useState(false);
  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);
  const swipeDirection = useRef<"horizontal" | "vertical" | null>(null);
  const calendarWidthRef = useRef(0);
  const swipeSkipTransition = useRef(false);
  const monthFetchVersion = useRef(0);
  const [exerciseSelectorOpen, setExerciseSelectorOpen] = useState(false);
  const [templateCreateOpen, setTemplateCreateOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);
  const [recommendedExercisesModalOpen, setRecommendedExercisesModalOpen] = useState(false);
  const [selectedRecommendedCategory, setSelectedRecommendedCategory] = useState<string | null>(null);
  const [selectedRecommendedExercises, setSelectedRecommendedExercises] = useState<Set<string>>(new Set());
  const [templates, setTemplates] = useState<WorkoutTemplate[]>(hasCached ? _dashCache!.templates : []);
  const [editingTemplate, setEditingTemplate] = useState<WorkoutTemplate | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ type: "exercise" | "memo"; id: string; label: string } | null>(null);
  const [expandedExercises, setExpandedExercises] = useState<Set<string>>(
    new Set(),
  );
  const [setEditExerciseId, setSetEditExerciseId] = useState<string | null>(
    null,
  );
  const [historyCalendarOpen, setHistoryCalendarOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [calendarSettings, setCalendarSettings] = useState<CalendarSettings>(hasCached ? _dashCache!.calendarSettings : { ...DEFAULT_CALENDAR_SETTINGS });
  const exerciseSelectorBackRef = useRef<(() => boolean) | null>(null);

  const prevDetailRef = useRef(false);
  const prevSelectorRef = useRef(false);
  const prevSetEditorRef = useRef<string | null>(null);
  const prevHistoryRef = useRef(false);
  const prevTemplateRef = useRef(false);
  const isPopStateRef = useRef(false);

  // 알림 클릭으로 세트 에디터 진입 (백그라운드 → 포그라운드 OR 앱 재시작)
  const pendingSetEditorRef = useRef<{ exerciseId: string; date: string } | null>(null);

  // URL 파라미터 확인 (앱이 완전히 닫혔다가 알림 클릭으로 재시작된 경우)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exerciseId = params.get("open_exercise");
    const date = params.get("date");
    if (exerciseId && date) {
      pendingSetEditorRef.current = { exerciseId, date };
      window.history.replaceState({}, "", "/");
    }
  }, []);

  // SW 메시지 수신 (앱이 백그라운드에 있다가 알림 클릭으로 포커스된 경우)
  useEffect(() => {
    const handler = (event: Event) => {
      const { exerciseId, date } = (event as CustomEvent).detail as { exerciseId: string; date: string };
      if (!exerciseId || !date) return;
      if (!loading) {
        setSelectedDate(new Date(date));
        setSetEditExerciseId(exerciseId);
      } else {
        pendingSetEditorRef.current = { exerciseId, date };
      }
    };
    window.addEventListener("openSetEditor", handler);
    return () => window.removeEventListener("openSetEditor", handler);
  }, [loading]);

  // 데이터 로딩 완료 후 pending 세트 에디터 진입 처리
  useEffect(() => {
    if (loading || !pendingSetEditorRef.current) return;
    const { exerciseId, date } = pendingSetEditorRef.current;
    pendingSetEditorRef.current = null;
    setSelectedDate(new Date(date));
    setSetEditExerciseId(exerciseId);
  }, [loading]);

  useEffect(() => {
    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      prevDetailRef.current = detailOpen;
      prevSelectorRef.current = exerciseSelectorOpen;
      prevSetEditorRef.current = setEditExerciseId;
      prevHistoryRef.current = historyCalendarOpen;
      prevTemplateRef.current = templateCreateOpen;
      return;
    }

    if (detailOpen && !prevDetailRef.current) {
      window.history.pushState({ view: "detail" }, "");
    }
    if (exerciseSelectorOpen && !prevSelectorRef.current) {
      window.history.pushState({ view: "selector" }, "");
    }
    if (setEditExerciseId && !prevSetEditorRef.current) {
      window.history.pushState({ view: "setEditor" }, "");
    }
    if (historyCalendarOpen && !prevHistoryRef.current) {
      window.history.pushState({ view: "history" }, "");
    }
    if (templateCreateOpen && !prevTemplateRef.current) {
      window.history.pushState({ view: "templateCreate" }, "");
    }

    prevDetailRef.current = detailOpen;
    prevSelectorRef.current = exerciseSelectorOpen;
    prevSetEditorRef.current = setEditExerciseId;
    prevHistoryRef.current = historyCalendarOpen;
    prevTemplateRef.current = templateCreateOpen;
  }, [detailOpen, exerciseSelectorOpen, setEditExerciseId, historyCalendarOpen, templateCreateOpen]);

  useEffect(() => {
    window.history.replaceState({ view: "root" }, "");

    const handlePopState = () => {
      isPopStateRef.current = true;

      if (templateCreateOpen) {
        setTemplateCreateOpen(false);
      } else if (setEditExerciseId) {
        setSetEditExerciseId(null);
      } else if (exerciseSelectorOpen) {
        if (exerciseSelectorBackRef.current) {
          const handled = exerciseSelectorBackRef.current();
          if (handled) {
            window.history.pushState({ view: "selectorInner" }, "");
            return;
          }
        }
        setExerciseSelectorOpen(false);
      } else if (historyCalendarOpen) {
        setHistoryCalendarOpen(false);
      } else if (detailOpen) {
        setDetailOpen(false);
      } else {
        window.history.pushState({ view: "root" }, "");
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [detailOpen, exerciseSelectorOpen, setEditExerciseId, historyCalendarOpen]);

  useEffect(() => {
    if (setEditExerciseId) return;
    const handler = (_idx: number, docId?: string) => {
      if (docId) {
        setSets((prev) => prev.map((s) => s.id === docId ? { ...s, completed: true } : s));
      }
    };
    setOnCompleteSet(handler);
    return () => setOnCompleteSet(undefined);
  }, [setEditExerciseId, setOnCompleteSet]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const fetchData = async () => {
      try {
        const [w, s, e, cs, tmpl] = await Promise.all([
          getWorkouts(user.uid).catch(() => [] as Workout[]),
          getWorkoutSetsByUser(user.uid).catch(() => [] as WorkoutSet[]),
          getExercises(user.uid).catch(() => [] as Exercise[]),
          getCalendarSettings(user.uid).catch(() => ({ ...DEFAULT_CALENDAR_SETTINGS })),
          getWorkoutTemplates(user.uid).catch(() => [] as WorkoutTemplate[]),
        ]);
        setWorkouts(w);
        setSets(s);
        setExercises(e);
        setCalendarSettings(cs);
        setTemplates(tmpl);
        _dashCache = { uid: user.uid, workouts: w, sets: s, exercises: e, calendarSettings: cs, templates: tmpl };
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user]);

  const selectedDateStr = useMemo(() => {
    return `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;
  }, [selectedDate]);

  const recentTwoWeeksWorkouts = useMemo(() => {
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
    return workouts.filter(w => new Date(w.performed_at) >= twoWeeksAgo);
  }, [workouts]);

  useEffect(() => {
    if (!user) return;
    setBodyWeight("");
    setSkeletalMuscle("");
    setBodyFat("");
    getBodyRecord(user.uid, selectedDateStr)
      .then(async (body) => {
        if (body) {
          setBodyWeight(body.weight?.toString() || "");
          setSkeletalMuscle(body.skeletal_muscle?.toString() || "");
          setBodyFat(body.body_fat?.toString() || "");
        } else {
          const latest = await getLatestBodyRecord(user.uid);
          if (latest) {
            setBodyWeight(latest.weight?.toString() || "");
            setSkeletalMuscle(latest.skeletal_muscle?.toString() || "");
            setBodyFat(latest.body_fat?.toString() || "");
          }
        }
      })
      .catch((err) => console.error("Body record fetch error:", err));
  }, [user, selectedDateStr]);

  useEffect(() => {
    if (!user) return;
    setMemos([]);
    getMemos(user.uid, selectedDateStr)
      .then(setMemos)
      .catch((err) => console.error("Memos fetch error:", err));
  }, [user, selectedDateStr]);

  useEffect(() => {
    if (!user) return;
    const version = ++monthFetchVersion.current;
    const y = currentMonth.getFullYear();
    const m = currentMonth.getMonth();
    const prevDate = new Date(y, m - 1, 1);
    const nextDate = new Date(y, m + 1, 1);
    Promise.all([
      getMemosByUserMonth(user.uid, y, m),
      getBodyRecordsByMonth(user.uid, y, m),
      getMemosByUserMonth(user.uid, prevDate.getFullYear(), prevDate.getMonth()),
      getBodyRecordsByMonth(user.uid, prevDate.getFullYear(), prevDate.getMonth()),
      getMemosByUserMonth(user.uid, nextDate.getFullYear(), nextDate.getMonth()),
      getBodyRecordsByMonth(user.uid, nextDate.getFullYear(), nextDate.getMonth()),
    ])
      .then(([memos, bodies, prevMemos, prevBodies, nextMemos, nextBodies]) => {
        if (monthFetchVersion.current !== version) return;
        setMonthlyMemos(memos);
        setMonthlyBodyRecords(bodies);
        setAdjacentMemos({ prev: prevMemos, next: nextMemos });
        setAdjacentBodyRecords({ prev: prevBodies, next: nextBodies });
      })
      .catch(console.error);
  }, [user, currentMonth]);

  const handleSaveBody = async () => {
    if (!user) return;
    setBodySaving(true);
    try {
      const saved = await saveBodyRecord({
        user_id: user.uid,
        date: selectedDateStr,
        weight: bodyWeight ? parseFloat(bodyWeight) : null,
        skeletal_muscle: skeletalMuscle ? parseFloat(skeletalMuscle) : null,
        body_fat: bodyFat ? parseFloat(bodyFat) : null,
      });
      const prefix = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}`;
      if (selectedDateStr.startsWith(prefix)) {
        setMonthlyBodyRecords((prev) => {
          const filtered = prev.filter((b) => b.date !== selectedDateStr);
          return [...filtered, saved];
        });
      }
      setBodyChartRefreshKey((k) => k + 1);
    } catch (err) {
      console.error("Body record save error:", err);
    } finally {
      setBodySaving(false);
    }
  };

  const handleOpenMemoAdd = async () => {
    if (!user) return;
    setMemoSaving(true);
    try {
      const newMemo = await addMemo({
        user_id: user.uid,
        date: selectedDateStr,
        content: "",
        show_on_calendar: false,
      });
      setEditingMemo(newMemo);
      setMemoContent("");
      setMemoShowOnCalendar(false);
      setIsNewMemo(true);
      setMemoAddOpen(true);
    } catch (err) {
      console.error("Memo create error:", err);
    } finally {
      setMemoSaving(false);
    }
  };

  const debouncedMemoSave = useCallback((memo: Memo, content: string, showOnCalendar: boolean) => {
    if (memoSaveTimerRef.current) clearTimeout(memoSaveTimerRef.current);
    memoSaveTimerRef.current = setTimeout(async () => {
      try {
        await updateMemo(memo.id, { content, show_on_calendar: showOnCalendar });
      } catch (err) {
        console.error("Memo auto-save error:", err);
      }
    }, 500);
  }, []);

  const getRecentSetsForExercise = useCallback((exerciseId: string): Pick<WorkoutSet, "reps" | "weight" | "rest_seconds" | "speed" | "duration_seconds" | "incline">[] => {
    const workoutDateMap = new Map(workouts.map((w) => [w.id, w.performed_at]));
    const exerciseSets = sets.filter((s) => s.exercise_id === exerciseId);
    if (exerciseSets.length === 0) return [];
    const withDate = exerciseSets.map((s) => ({ ...s, date: workoutDateMap.get(s.workout_id) || "" }));
    withDate.sort((a, b) => b.date.localeCompare(a.date));
    const latestDate = withDate[0].date;
    const latestWorkoutId = withDate[0].workout_id;
    const recentSets = withDate
      .filter((s) => s.date === latestDate && s.workout_id === latestWorkoutId)
      .sort((a, b) => a.set_number - b.set_number);
    return recentSets.map((s) => ({ reps: s.reps, weight: s.weight, rest_seconds: s.rest_seconds }));
  }, [workouts, sets]);

  const getExercisesByRecentCategory = useCallback((muscleGroup: string): { exercise: Exercise; latestDate: string; highestWeightSet: WorkoutSet | null }[] => {
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    const workoutDateMap = new Map(workouts.map((w) => [w.id, w.performed_at]));
    const exerciseSetsMap = new Map<string, WorkoutSet[]>();

    sets.forEach(s => {
      const workoutDate = workoutDateMap.get(s.workout_id);
      if (workoutDate && new Date(workoutDate) >= twoWeeksAgo) {
        if (!exerciseSetsMap.has(s.exercise_id)) {
          exerciseSetsMap.set(s.exercise_id, []);
        }
        exerciseSetsMap.get(s.exercise_id)!.push(s);
      }
    });

    const detailedExercises = exercises.filter(
      e => e.muscle_group === muscleGroup &&
           e.parent_id !== null &&
           exerciseSetsMap.has(e.id)
    );

    return detailedExercises.map(ex => {
      const exSets = exerciseSetsMap.get(ex.id) || [];
      const sortedSets = exSets.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const latestSet = sortedSets[0];
      const latestDate = latestSet?.created_at || "";
      const highestWeightSet = exSets.reduce((max, current) => {
        const currentWeight = current.weight || 0;
        const maxWeight = max?.weight || 0;
        return currentWeight > maxWeight ? current : max;
      }, null as WorkoutSet | null);

      return {
        exercise: ex,
        latestDate,
        highestWeightSet,
      };
    }).sort((a, b) => new Date(b.latestDate).getTime() - new Date(a.latestDate).getTime());
  }, [workouts, sets, exercises]);

  const handleAddRecommendedExercises = async () => {
    if (selectedRecommendedExercises.size === 0) return;
    const selectedExercises = exercises.filter(e => selectedRecommendedExercises.has(e.id));
    await handleExercisesSelected(selectedExercises);
    setRecommendedExercisesModalOpen(false);
    setSelectedRecommendedCategory(null);
    setSelectedRecommendedExercises(new Set());
  };

  const handleExercisesSelected = async (selectedExercises: Exercise[]) => {
    if (!user || selectedExercises.length === 0) return;
    try {
      const existingWorkout = dayWorkouts[0];
      let workout: Workout;

      if (existingWorkout) {
        workout = existingWorkout;
      } else {
        workout = await addWorkout({
          user_id: user.uid,
          title: selectedExercises.map((e) => e.name).join(", "),
          performed_at: selectedDateStr,
          duration_minutes: null,
          notes: null,
          exercise_order: [],
          template_id: null,
          template_name: null,
          template_color: null,
          is_rest_day: false,
        });
      }

      const setsToCreate: Omit<WorkoutSet, "id" | "created_at">[] = [];
      selectedExercises.forEach((ex) => {
        const fields = ex.set_fields || DEFAULT_SET_FIELDS;
        const recentSets = getRecentSetsForExercise(ex.id);
        if (recentSets.length > 0) {
          recentSets.forEach((rs, idx) => {
            setsToCreate.push({
              workout_id: workout.id,
              exercise_id: ex.id,
              set_number: idx + 1,
              reps: rs.reps,
              weight: rs.weight,
              rest_seconds: rs.rest_seconds,
              speed: rs.speed ?? null,
              duration_seconds: rs.duration_seconds ?? null,
              incline: rs.incline ?? null,
              rpe: rs.rpe ?? null,
              completed: false,
            });
          });
        } else {
          setsToCreate.push({
            workout_id: workout.id,
            exercise_id: ex.id,
            set_number: 1,
            reps: fields.includes("reps") ? 15 : null,
            weight: fields.includes("weight") ? 10 : null,
            rest_seconds: fields.includes("rest_seconds") ? 130 : null,
            speed: fields.includes("speed") ? 5 : null,
            duration_seconds: fields.includes("duration_seconds") ? 130 : null,
            incline: fields.includes("incline") ? 0 : null,
            rpe: null,
            completed: false,
          });
        }
      });
      const createdSets = await addWorkoutSets(setsToCreate);

      const newExerciseIds = selectedExercises.map((e) => e.id);
      let currentOrder = workout.exercise_order || [];
      if (currentOrder.length === 0 && existingWorkout) {
        const existingSets = sets.filter((s) => s.workout_id === workout.id);
        const seen = new Set<string>();
        existingSets
          .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
          .forEach((s) => {
            if (!seen.has(s.exercise_id)) {
              seen.add(s.exercise_id);
              currentOrder.push(s.exercise_id);
            }
          });
      }
      const updatedOrder = [...currentOrder, ...newExerciseIds.filter((id) => !currentOrder.includes(id))];
      await updateWorkoutExerciseOrder(workout.id, updatedOrder);

      if (existingWorkout) {
        setWorkouts((prev) =>
          prev.map((w) => w.id === workout.id ? { ...w, exercise_order: updatedOrder } : w)
        );
      } else {
        setWorkouts((prev) => [{ ...workout, exercise_order: updatedOrder }, ...prev]);
      }

      setExercises((prev) => {
        const existingIds = new Set(prev.map((e) => e.id));
        const newExercises = selectedExercises.filter((e) => !existingIds.has(e.id));
        return newExercises.length > 0 ? [...prev, ...newExercises] : prev;
      });
      setSets((prev) => [...prev, ...createdSets]);
    } catch (err) {
      console.error("Workout create error:", err);
    }
  };

  const handleToggleExerciseExpand = (exerciseId: string) => {
    setExpandedExercises((prev) => {
      const next = new Set(prev);
      if (next.has(exerciseId)) next.delete(exerciseId);
      else next.add(exerciseId);
      return next;
    });
  };

  const requestDeleteExercise = (exerciseId: string) => {
    const ex = exerciseMap.get(exerciseId);
    setDeleteConfirm({ type: "exercise", id: exerciseId, label: ex?.name || "운동" });
  };

  const requestDeleteMemo = (memoId: string) => {
    const memo = memos.find((m) => m.id === memoId);
    const preview = memo?.content?.slice(0, 20) || "메모";
    setDeleteConfirm({ type: "memo", id: memoId, label: preview });
  };

  const executeDelete = async () => {
    if (!deleteConfirm || !user) return;
    const { type, id } = deleteConfirm;
    setDeleteConfirm(null);
    if (type === "exercise") {
      const wIds = dayWorkouts.map((w) => w.id);
      if (timerTarget?.exerciseId === id && wIds.includes(timerTarget?.workoutId)) {
        clearTimer();
      }
      try {
        await deleteExerciseSetsFromWorkouts(wIds, id);
        setSets((prev) =>
          prev.filter(
            (s) => !(s.exercise_id === id && wIds.includes(s.workout_id)),
          ),
        );
      } catch (err) {
        console.error("Delete exercise sets error:", err);
      }
    } else if (type === "memo") {
      try {
        await deleteMemo(id);
        setMemos((prev) => prev.filter((m) => m.id !== id));
        setMonthlyMemos((prev) => prev.filter((m) => m.id !== id));
      } catch (err) {
        console.error("Memo delete error:", err);
      }
    }
  };

  const handleOpenEditMemo = (memo: Memo) => {
    setEditingMemo(memo);
    setMemoContent(memo.content);
    setMemoShowOnCalendar(memo.show_on_calendar);
    setIsNewMemo(false);
  };

  const handleUpdateMemo = async () => {
    if (!editingMemo || !memoContent.trim()) return;
    setMemoSaving(true);
    try {
      await updateMemo(editingMemo.id, {
        content: memoContent.trim(),
        show_on_calendar: memoShowOnCalendar,
      });
      setMemos((prev) =>
        prev.map((m) =>
          m.id === editingMemo.id
            ? {
                ...m,
                content: memoContent.trim(),
                show_on_calendar: memoShowOnCalendar,
              }
            : m,
        ),
      );
      {
        const prefix = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}`;
        if (editingMemo.date.startsWith(prefix)) {
          if (memoShowOnCalendar) {
            setMonthlyMemos((prev) => {
              const exists = prev.some((m) => m.id === editingMemo.id);
              if (exists)
                return prev.map((m) =>
                  m.id === editingMemo.id
                    ? {
                        ...m,
                        content: memoContent.trim(),
                        show_on_calendar: true,
                      }
                    : m,
                );
              return [
                ...prev,
                {
                  ...editingMemo,
                  content: memoContent.trim(),
                  show_on_calendar: true,
                },
              ];
            });
          } else {
            setMonthlyMemos((prev) =>
              prev.filter((m) => m.id !== editingMemo.id),
            );
          }
        }
      }
      setEditingMemo(null);
      setMemoContent("");
      setMemoShowOnCalendar(false);
    } catch (err) {
      console.error("Memo update error:", err);
    } finally {
      setMemoSaving(false);
    }
  };

  useEffect(() => {
    if (!monthPickerOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (
        monthPickerRef.current &&
        !monthPickerRef.current.contains(e.target as Node)
      ) {
        setMonthPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [monthPickerOpen]);

  const handleSwipeTouchStart = useCallback((e: React.TouchEvent) => {
    if (swipeAnimating) return;
    swipeStartX.current = e.touches[0].clientX;
    swipeStartY.current = e.touches[0].clientY;
    swipeDirection.current = null;
    if (calendarRef.current) {
      calendarWidthRef.current = calendarRef.current.offsetWidth;
    }
  }, [swipeAnimating]);

  const handleSwipeTouchMove = useCallback((e: React.TouchEvent) => {
    if (swipeStartX.current === null || swipeStartY.current === null || swipeAnimating) return;
    const dx = e.touches[0].clientX - swipeStartX.current;
    const dy = e.touches[0].clientY - swipeStartY.current;
    if (!swipeDirection.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      swipeDirection.current = Math.abs(dx) > Math.abs(dy) ? "horizontal" : "vertical";
    }
    if (swipeDirection.current === "horizontal") {
      e.preventDefault();
      setSwipeOffset(dx);
    }
  }, [swipeAnimating]);

  const handleSwipeTouchEnd = useCallback((e: React.TouchEvent) => {
    if (swipeStartX.current === null || swipeAnimating) return;
    const dx = e.changedTouches[0].clientX - swipeStartX.current;
    swipeStartX.current = null;
    swipeStartY.current = null;
    if (swipeDirection.current !== "horizontal") {
      swipeDirection.current = null;
      setSwipeOffset(0);
      return;
    }
    swipeDirection.current = null;
    const w = calendarWidthRef.current || 300;
    const threshold = w * 0.25;
    if (Math.abs(dx) > threshold) {
      const targetOffset = dx > 0 ? w : -w;
      setSwipeOffset(targetOffset);
      setSwipeAnimating(true);
      setTimeout(() => {
        swipeSkipTransition.current = true;
        if (dx > 0) {
          setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
        } else {
          setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
        }
        setSwipeOffset(0);
        setSwipeAnimating(false);
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            swipeSkipTransition.current = false;
          });
        });
      }, 280);
    } else {
      setSwipeOffset(0);
      setSwipeAnimating(true);
      setTimeout(() => setSwipeAnimating(false), 280);
    }
  }, [swipeAnimating]);

  const setsByWorkoutId = useMemo(() => {
    const map = new Map<string, WorkoutSet[]>();
    sets.forEach((s) => {
      const arr = map.get(s.workout_id) || [];
      arr.push(s);
      map.set(s.workout_id, arr);
    });
    return map;
  }, [sets]);

  const exerciseMap = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises],
  );

  const dayInfoMap = useMemo(() => {
    const map = new Map<string, DayInfo>();
    const dayMgSets = new Map<string, Map<string, number>>();
    const dayMgExercises = new Map<string, Map<string, Set<string>>>();

    workouts.forEach((w) => {
      const d = new Date(w.performed_at);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const existing = map.get(key) || {
        duration: 0,
        setCount: 0,
        workoutCount: 0,
        muscleGroups: [],
        bodyWeight: null,
        bodySkeletalMuscle: null,
        bodyFat: null,
        memoText: null,
        templateName: null,
        templateColor: null,
        isRestDay: false,
      };
      if (w.template_id && w.template_name) {
        existing.templateName = w.template_name;
        existing.templateColor = w.template_color;
      }
      if (w.is_rest_day) {
        existing.isRestDay = true;
      }
      if (!dayMgSets.has(key)) dayMgSets.set(key, new Map());
      if (!dayMgExercises.has(key)) dayMgExercises.set(key, new Map());
      const mgCounts = dayMgSets.get(key)!;
      const mgExercises = dayMgExercises.get(key)!;
      existing.duration += w.duration_minutes || 0;
      existing.workoutCount += 1;
      const wSets = setsByWorkoutId.get(w.id) || [];
      existing.setCount += wSets.length;
      wSets.forEach((s) => {
        const ex = exerciseMap.get(s.exercise_id);
        if (ex) {
          const label = ex.muscle_group
            ? (MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group)
            : (EXERCISE_CATEGORY_LABELS[ex.category as keyof typeof EXERCISE_CATEGORY_LABELS] || ex.category);
          mgCounts.set(label, (mgCounts.get(label) || 0) + 1);
          if (!mgExercises.has(label)) mgExercises.set(label, new Set());
          mgExercises.get(label)!.add(s.exercise_id);
        }
      });
      existing.muscleGroups = Array.from(mgCounts.entries()).map(
        ([name, count]) => ({ name, count, exerciseCount: mgExercises.get(name)?.size || 0 }),
      );
      map.set(key, existing);
    });

    const addNonWorkoutInfo = (dateStr: string) => {
      const [y, m, d] = dateStr.split("-").map(Number);
      const key = `${y}-${m - 1}-${d}`;
      if (!map.has(key)) {
        map.set(key, {
          duration: 0,
          setCount: 0,
          workoutCount: 0,
          muscleGroups: [],
          bodyWeight: null,
          bodySkeletalMuscle: null,
          bodyFat: null,
          memoText: null,
          templateName: null,
          templateColor: null,
          isRestDay: false,
        });
      }
      return map.get(key)!;
    };

    const allBodyRecords = [...monthlyBodyRecords, ...adjacentBodyRecords.prev, ...adjacentBodyRecords.next];
    const allMemos = [...monthlyMemos, ...adjacentMemos.prev, ...adjacentMemos.next];

    allBodyRecords.forEach((b) => {
      const info = addNonWorkoutInfo(b.date);
      info.bodyWeight = b.weight;
      info.bodySkeletalMuscle = b.skeletal_muscle;
      info.bodyFat = b.body_fat;
    });

    allMemos.forEach((m) => {
      const info = addNonWorkoutInfo(m.date);
      if (!info.memoText) info.memoText = m.content;
    });

    return map;
  }, [
    workouts,
    setsByWorkoutId,
    exerciseMap,
    monthlyMemos,
    monthlyBodyRecords,
    adjacentMemos,
    adjacentBodyRecords,
  ]);

  const getDayInfo = (date: Date): DayInfo | null => {
    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
    return dayInfoMap.get(key) || null;
  };

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();

  const computeWeeks = useCallback((y: number, m: number): WeekRow[] => {
    const firstDay = new Date(y, m, 1);
    const lastDay = new Date(y, m + 1, 0);
    const startDow = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    const getWeekNumber = (d: Date) => {
      const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      target.setDate(target.getDate() + 3 - ((target.getDay() + 6) % 7));
      const jan4 = new Date(target.getFullYear(), 0, 4);
      jan4.setDate(jan4.getDate() + 3 - ((jan4.getDay() + 6) % 7));
      const diff = target.getTime() - jan4.getTime();
      return 1 + Math.round(diff / 604800000);
    };
    const totalCells = startDow + daysInMonth;
    const rowCount = totalCells <= 35 ? 5 : 6;
    const calendarStart = new Date(y, m, 1 - startDow);
    const rows: WeekRow[] = [];
    for (let w = 0; w < rowCount; w++) {
      const days: DayCell[] = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(
          calendarStart.getFullYear(),
          calendarStart.getMonth(),
          calendarStart.getDate() + w * 7 + d,
        );
        days.push({
          date,
          isCurrentMonth:
            date.getMonth() === m && date.getFullYear() === y,
        });
      }
      rows.push({ weekNumber: getWeekNumber(days[0].date), days });
    }
    return rows;
  }, []);

  const weeks = useMemo(() => computeWeeks(year, month), [year, month, computeWeeks]);

  const prevMonthDate = useMemo(() => new Date(year, month - 1, 1), [year, month]);
  const nextMonthDate = useMemo(() => new Date(year, month + 1, 1), [year, month]);
  const prevWeeks = useMemo(
    () => computeWeeks(prevMonthDate.getFullYear(), prevMonthDate.getMonth()),
    [prevMonthDate, computeWeeks],
  );
  const nextWeeks = useMemo(
    () => computeWeeks(nextMonthDate.getFullYear(), nextMonthDate.getMonth()),
    [nextMonthDate, computeWeeks],
  );

  const getWeekStats = (week: WeekRow) => {
    let duration = 0,
      setCount = 0;
    week.days.forEach((cell) => {
      const info = getDayInfo(cell.date);
      if (info) {
        duration += info.duration;
        setCount += info.setCount;
      }
    });
    return { duration, setCount };
  };

  const isTodayDate = (date: Date) =>
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const isSelected = (date: Date) => isSameDay(date, selectedDate);

  const handleDateClick = (date: Date) => {
    if (isSameDay(date, selectedDate)) {
      setDetailOpen(true);
      return;
    }
    setSelectedDate(date);
    setDetailOpen(false);
    if (date.getMonth() !== month || date.getFullYear() !== year) {
      setCurrentMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  };

  const handleToggleDetail = () => setDetailOpen((prev) => !prev);

  const handleGoToToday = () => {
    const t = new Date();
    setSelectedDate(t);
    setCurrentMonth(new Date(t.getFullYear(), t.getMonth(), 1));
    setDetailOpen(true);
  };

  const selectedDayInfo = getDayInfo(selectedDate);

  const selectedDateWorkoutIndex = useMemo(() => {
    const sorted = [...workouts].sort(
      (a, b) =>
        new Date(a.performed_at).getTime() - new Date(b.performed_at).getTime(),
    );
    const indexMap = new Map(sorted.map((w, i) => [w.id, i + 1]));
    const dw = sorted.find((w) => isSameDay(new Date(w.performed_at), selectedDate));
    if (!dw) return 0;
    return indexMap.get(dw.id) ?? 0;
  }, [selectedDate, workouts]);

  const selectedWeekIdx = useMemo(() => {
    for (let w = 0; w < weeks.length; w++) {
      for (const cell of weeks[w].days) {
        if (isSameDay(cell.date, selectedDate)) return w;
      }
    }
    return -1;
  }, [selectedDate, weeks]);

  const getRowFlex = (wIdx: number) => {
    if (selectedWeekIdx < 0) return 1;
    const totalRows = weeks.length;
    const expandAmount = 0.25;
    if (wIdx === selectedWeekIdx) return 1 + expandAmount;
    return 1 - expandAmount / (totalRows - 1);
  };

  const dayLabels = ["일", "월", "화", "수", "목", "금", "토"];

  const formatDuration = (mins: number) => {
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h${m}m` : `${h}.0h`;
    }
    return `${mins}분`;
  };

  const renderCalendarGrid = useCallback((gridWeeks: WeekRow[], gridYear: number, gridMonth: number, isMainPanel: boolean) => {
    const gridGetRowFlex = (wIdx: number) => {
      if (!isMainPanel) return 1;
      return getRowFlex(wIdx);
    };
    return (
      <div className="flex-1 flex flex-col">
        {gridWeeks.map((week, wIdx) => {
          const stats = getWeekStats(week);
          return (
            <div
              key={wIdx}
              className="grid grid-cols-[2.2rem_repeat(7,1fr)]"
              style={{
                flex: gridGetRowFlex(wIdx),
                minHeight: 0,
                transition: isMainPanel ? "flex 0.3s ease" : "none",
              }}
            >
              <div className="flex flex-col items-center justify-start pt-1.5 text-center" style={{ border: '0.5px solid rgba(200,200,200,0.25)', borderTop: '0.5px solid rgba(180,180,180,0.4)', borderBottom: '0.5px solid rgba(180,180,180,0.4)' }}>
                <span style={{ fontSize: `${Math.max(calendarSettings.fontSize + 1, 9)}px` }} className="font-semibold text-muted-foreground/80 leading-tight">
                  {week.weekNumber}주
                </span>
                {calendarSettings.showDuration && stats.duration > 0 && (
                  <span style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-muted-foreground/60 leading-tight mt-0.5">
                    {formatDuration(stats.duration)}
                  </span>
                )}
                {calendarSettings.showTotalSets && stats.setCount > 0 && (
                  <span style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-muted-foreground/60 leading-tight">
                    {stats.setCount}s
                  </span>
                )}
              </div>
              {week.days.map((cell, dIdx) => {
                const { date, isCurrentMonth } = cell;
                const info = getDayInfo(date);
                const todayDate = isTodayDate(date);
                const sel = isMainPanel && isSelected(date);
                const isSunday = date.getDay() === 0;
                const isSaturday = date.getDay() === 6;
                const isRestCell = info?.isRestDay;
                return (
                  <button
                    key={`${wIdx}-${dIdx}`}
                    className={`p-0.5 flex flex-col items-center transition-colors overflow-hidden relative ${sel ? "bg-primary/5" : ""} ${!isCurrentMonth ? "opacity-40" : ""}`}
                    style={{
                      border: '0.5px solid rgba(200,200,200,0.25)',
                      borderTop: '0.5px solid rgba(180,180,180,0.4)',
                      borderBottom: '0.5px solid rgba(180,180,180,0.4)',
                      ...(isRestCell ? {
                        backgroundImage: "url(/images/rest.png)",
                        backgroundSize: "contain",
                        backgroundRepeat: "no-repeat",
                        backgroundPosition: "center",
                      } : {}),
                    }}
                    onClick={() => isMainPanel && handleDateClick(date)}
                    data-testid={isMainPanel ? `button-date-${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}` : undefined}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0 ${
                        todayDate
                          ? "bg-primary text-primary-foreground"
                          : sel
                            ? "bg-primary/20 text-primary"
                            : isSunday
                              ? "text-red-400"
                              : isSaturday
                                ? "text-blue-400"
                                : "text-foreground"
                      }`}
                    >
                      {date.getDate()}
                    </div>
                    {info && isCurrentMonth && (
                      <div className="w-full mt-0.5 space-y-px overflow-hidden">
                        {calendarSettings.showDuration && info.duration > 0 && (
                          <div className="bg-sky-200 dark:bg-sky-800/40 rounded-sm px-0.5 py-px">
                            <p style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-gray-600 dark:text-sky-200 truncate text-left leading-tight">
                              {formatDuration(info.duration)}
                            </p>
                          </div>
                        )}
                        {calendarSettings.displayOrder.map((section) => {
                          if (section === "body") {
                            const showW = calendarSettings.showBodyWeight && info.bodyWeight != null;
                            const showS = calendarSettings.showBodySkeletalMuscle && info.bodySkeletalMuscle != null;
                            const showF = calendarSettings.showBodyFat && info.bodyFat != null;
                            if (!showW && !showS && !showF) return null;
                            return (
                              <div key="body" className="space-y-px">
                                {showW && (
                                  <div className="bg-emerald-200 dark:bg-emerald-800/40 rounded-sm px-0.5 py-px">
                                    <p style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-gray-600 dark:text-emerald-200 truncate text-left leading-tight">
                                      체중 {info.bodyWeight}kg
                                    </p>
                                  </div>
                                )}
                                {showS && (
                                  <div className="bg-emerald-200 dark:bg-emerald-800/40 rounded-sm px-0.5 py-px">
                                    <p style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-gray-600 dark:text-emerald-200 truncate text-left leading-tight">
                                      골격근 {info.bodySkeletalMuscle}kg
                                    </p>
                                  </div>
                                )}
                                {showF && (
                                  <div className="bg-emerald-200 dark:bg-emerald-800/40 rounded-sm px-0.5 py-px">
                                    <p style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-gray-600 dark:text-emerald-200 truncate text-left leading-tight">
                                      체지방 {info.bodyFat}%
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          }
                          if (section === "workout") {
                            if (info.muscleGroups.length === 0 && !info.templateName) return null;
                            return (
                              <div key="workout" className="space-y-px">
                                {info.templateName && (
                                  <div className="rounded-sm px-0.5 py-px" style={{ backgroundColor: info.templateColor ? `${info.templateColor}30` : undefined }}>
                                    <p style={{ fontSize: `${calendarSettings.fontSize}px`, color: info.templateColor || undefined }} className="truncate text-left leading-tight font-medium">
                                      {info.templateName}
                                    </p>
                                  </div>
                                )}
                                {info.muscleGroups.map((mg) => (
                                  <div
                                    key={mg.name}
                                    className="bg-sky-200 dark:bg-sky-800/40 rounded-sm px-0.5 py-px"
                                  >
                                    <p style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-gray-600 dark:text-sky-200 truncate text-left leading-tight">
                                      {mg.name} {calendarSettings.muscleGroupDisplayMode === "exercises" ? mg.exerciseCount : mg.count}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            );
                          }
                          if (section === "memo") {
                            if (!calendarSettings.showMemo || !info.memoText) return null;
                            return (
                              <div key="memo" className="bg-yellow-200 dark:bg-yellow-800/40 rounded-sm px-0.5 py-px">
                                <p style={{ fontSize: `${calendarSettings.fontSize}px` }} className="text-gray-600 dark:text-yellow-200 truncate text-left leading-tight">
                                  {info.memoText}
                                </p>
                              </div>
                            );
                          }
                          return null;
                        })}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }, [calendarSettings, getRowFlex, getWeekStats, getDayInfo, isTodayDate, isSelected, handleDateClick, formatDuration]);

  const dayWorkouts = useMemo(() => {
    return workouts.filter((w) =>
      isSameDay(new Date(w.performed_at), selectedDate),
    );
  }, [workouts, selectedDate]);

  const daySets = useMemo(() => {
    const wIds = new Set(dayWorkouts.map((w) => w.id));
    return sets.filter((s) => wIds.has(s.workout_id));
  }, [dayWorkouts, sets]);

  const groupedByExercise = useMemo(() => {
    return daySets.reduce(
      (acc, s) => {
        if (!acc[s.exercise_id]) acc[s.exercise_id] = [];
        acc[s.exercise_id].push(s);
        return acc;
      },
      {} as Record<string, WorkoutSet[]>,
    );
  }, [daySets]);

  const sortedExerciseEntries = useMemo(() => {
    const entries = Object.entries(groupedByExercise);
    const workout = dayWorkouts[0];
    const order = workout?.exercise_order;
    if (order && order.length > 0) {
      const orderMap = new Map(order.map((id, idx) => [id, idx]));
      return entries.sort(([aId], [bId]) => {
        const aIdx = orderMap.get(aId) ?? Infinity;
        const bIdx = orderMap.get(bId) ?? Infinity;
        return aIdx - bIdx;
      });
    }
    return entries.sort(([, aSets], [, bSets]) => {
      const aMin = Math.min(...aSets.map((s) => new Date(s.created_at).getTime()));
      const bMin = Math.min(...bSets.map((s) => new Date(s.created_at).getTime()));
      return aMin - bMin;
    });
  }, [groupedByExercise, dayWorkouts]);

  const dayTemplateInfo = useMemo(() => {
    const w = dayWorkouts[0];
    if (!w || !w.template_id) return null;
    return { id: w.template_id, name: w.template_name || "", color: w.template_color || "#3B82F6" };
  }, [dayWorkouts]);

  const isRestDay = useMemo(() => {
    return dayWorkouts.some((w) => w.is_rest_day);
  }, [dayWorkouts]);

  const handleToggleRestDay = async () => {
    if (!user) return;
    const newRestState = !isRestDay;
    const msg = newRestState ? "이 날짜를 휴식일로 지정하시겠습니까?" : "휴식일 지정을 해제하시겠습니까?";
    if (!window.confirm(msg)) return;
    try {
      if (dayWorkouts.length > 0) {
        const w = dayWorkouts[0];
        await updateWorkoutFields(w.id, { is_rest_day: newRestState });
        setWorkouts((prev) =>
          prev.map((wo) => wo.id === w.id ? { ...wo, is_rest_day: newRestState } : wo)
        );
      } else {
        const workout = await addWorkout({
          user_id: user.uid,
          title: "휴식",
          performed_at: selectedDateStr,
          duration_minutes: null,
          notes: null,
          exercise_order: [],
          template_id: null,
          template_name: null,
          template_color: null,
          is_rest_day: true,
        });
        setWorkouts((prev) => [workout, ...prev]);
      }
    } catch (err) {
      console.error("Toggle rest day error:", err);
    }
  };

  const handleLoadTemplate = async (template: WorkoutTemplate) => {
    if (!user) return;
    const confirmed = window.confirm(`'${template.name}' 템플릿으로 운동목록을 변경하시겠습니까?`);
    if (!confirmed) return;
    setTemplateSelectorOpen(false);
    try {
      for (const w of dayWorkouts) {
        await deleteWorkout(w.id);
      }
      const dayWIds = new Set(dayWorkouts.map((dw) => dw.id));
      setSets((prev) => prev.filter((s) => !dayWIds.has(s.workout_id)));
      setWorkouts((prev) => prev.filter((w) => !dayWIds.has(w.id)));

      const exerciseOrder = template.exercises
        .sort((a, b) => a.order - b.order)
        .map((te) => te.exercise_id);

      const workout = await addWorkout({
        user_id: user.uid,
        title: template.name,
        performed_at: selectedDateStr,
        duration_minutes: null,
        notes: null,
        exercise_order: exerciseOrder,
        template_id: template.id,
        template_name: template.name,
        template_color: template.color,
        is_rest_day: false,
      });

      const setsToCreate: Omit<WorkoutSet, "id" | "created_at">[] = [];
      template.exercises
        .sort((a, b) => a.order - b.order)
        .forEach((te) => {
          te.sets.forEach((s) => {
            setsToCreate.push({
              workout_id: workout.id,
              exercise_id: te.exercise_id,
              set_number: s.set_number,
              reps: s.reps,
              weight: s.weight,
              rest_seconds: s.rest_seconds,
              speed: s.speed ?? null,
              duration_seconds: s.duration_seconds ?? null,
              incline: s.incline ?? null,
              rpe: s.rpe ?? null,
              completed: false,
            });
          });
        });

      const createdSets = await addWorkoutSets(setsToCreate);
      setWorkouts((prev) => [workout, ...prev]);
      setSets((prev) => [...prev, ...createdSets]);

      const newExIds = new Set(template.exercises.map((te) => te.exercise_id));
      setExercises((prev) => {
        const existingIds = new Set(prev.map((e) => e.id));
        const missing = [...newExIds].filter((id) => !existingIds.has(id));
        if (missing.length === 0) return prev;
        return prev;
      });
    } catch (err) {
      console.error("Template load error:", err);
    }
  };

  const handleUnlinkTemplate = async () => {
    const w = dayWorkouts[0];
    if (!w) return;
    try {
      await updateWorkoutFields(w.id, {
        template_id: null as any,
        template_name: null as any,
        template_color: null as any,
      });
      setWorkouts((prev) =>
        prev.map((wo) =>
          wo.id === w.id ? { ...wo, template_id: null, template_name: null, template_color: null } : wo
        )
      );
    } catch (err) {
      console.error("Unlink template error:", err);
    }
    setTemplateMenuOpen(false);
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!user) return;
    try {
      const unlinkedIds = await unlinkWorkoutsByTemplateId(user.uid, templateId);
      await deleteWorkoutTemplate(templateId);
      setTemplates((prev) => prev.filter((t) => t.id !== templateId));
      if (unlinkedIds.length > 0) {
        setWorkouts((prev) =>
          prev.map((w) =>
            unlinkedIds.includes(w.id)
              ? { ...w, template_id: null, template_name: null, template_color: null }
              : w
          )
        );
      }
      setTemplateCreateOpen(false);
      setEditingTemplate(null);
    } catch (err) {
      console.error("Delete template error:", err);
    }
  };

  const handleOpenTemplateEdit = () => {
    if (!dayTemplateInfo) return;
    const tmpl = templates.find((t) => t.id === dayTemplateInfo.id);
    if (!tmpl) return;
    setEditingTemplate(tmpl);
    setTemplateCreateOpen(true);
    setTemplateMenuOpen(false);
  };

  const handleCopyAsNewTemplate = () => {
    setEditingTemplate(null);
    setTemplateCreateOpen(true);
    setTemplateMenuOpen(false);
  };

  const settingsSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSettingsChange = useCallback(
    (newSettings: CalendarSettings) => {
      setCalendarSettings(newSettings);
      if (settingsSaveTimerRef.current) clearTimeout(settingsSaveTimerRef.current);
      settingsSaveTimerRef.current = setTimeout(() => {
        if (user) {
          saveCalendarSettings(user.uid, newSettings).catch(console.error);
        }
      }, 500);
      window.dispatchEvent(new CustomEvent("quote-interval-changed", { detail: newSettings.quoteIntervalSeconds }));
      window.dispatchEvent(new CustomEvent("quote-icon-changed", { detail: newSettings.quoteIconId }));
      window.dispatchEvent(new CustomEvent("quote-visibility-changed", { detail: newSettings.showQuoteIcon }));
      window.dispatchEvent(new CustomEvent("quote-animation-changed", { detail: newSettings.showQuoteAnimation }));
    },
    [user],
  );

  const handleExerciseReorder = useCallback(async (newOrder: string[]) => {
    const workout = dayWorkouts[0];
    if (!workout) return;
    setWorkouts((prev) =>
      prev.map((w) =>
        w.id === workout.id ? { ...w, exercise_order: newOrder } : w
      )
    );
    try {
      await updateWorkoutExerciseOrder(workout.id, newOrder);
    } catch (err) {
      console.error("Reorder error:", err);
    }
  }, [dayWorkouts]);

  const totalSets = daySets.length;
  const totalVolume = useMemo(
    () =>
      daySets.reduce(
        (sum, s) => sum + (s.weight ? Number(s.weight) : 0) * (s.reps ?? 0),
        0,
      ),
    [daySets],
  );
  const totalDuration = useMemo(
    () => dayWorkouts.reduce((sum, w) => sum + (w.duration_minutes || 0), 0),
    [dayWorkouts],
  );
  const isTodaySelected = isTodayDate(selectedDate);

  const workoutDatesSet = useMemo(() => {
    const dates = new Set<string>();
    const workoutIdsWithSets = new Set(sets.map((s) => s.workout_id));
    workouts.forEach((w) => {
      if (workoutIdsWithSets.has(w.id)) {
        dates.add(w.performed_at);
      }
    });
    return dates;
  }, [workouts, sets]);

  const existingDayExercises: ExistingDayExercise[] = useMemo(() => {
    return sortedExerciseEntries.map(([exId, exSets]) => {
      const exercise = exerciseMap.get(exId);
      if (!exercise) return null;
      const allCompleted = exSets.length > 0 && exSets.every((s) => s.completed);
      return { exercise, completed: allCompleted };
    }).filter((item): item is ExistingDayExercise => item !== null);
  }, [sortedExerciseEntries, exerciseMap]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black">
        <img
          src="/images/background/bg-app-loading.jpg"
          alt="로딩"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (setEditExerciseId) {
    const editExercise = exerciseMap.get(setEditExerciseId);
    const editSets = daySets.filter((s) => s.exercise_id === setEditExerciseId);
    const editWorkoutId = dayWorkouts[0]?.id || "";
    const dayExerciseList = sortedExerciseEntries
      .map(([exId]) => ({
        exerciseId: exId,
        name: exerciseMap.get(exId)?.name || "알 수 없는 운동",
      }));
    return (
      <SetEditor
        exerciseId={setEditExerciseId}
        exercise={editExercise}
        sets={editSets}
        date={selectedDateStr}
        workoutId={editWorkoutId}
        userId={user!.uid}
        onClose={() => setSetEditExerciseId(null)}
        onSetsChanged={(updatedSets) => {
          setSets((prev) => {
            const otherSets = prev.filter(
              (s) =>
                !(
                  s.exercise_id === setEditExerciseId &&
                  dayWorkouts.some((w) => w.id === s.workout_id)
                ),
            );
            const firstOrigIdx = prev.findIndex(
              (s) =>
                s.exercise_id === setEditExerciseId &&
                dayWorkouts.some((w) => w.id === s.workout_id)
            );
            if (firstOrigIdx >= 0) {
              const before = otherSets.slice(0, firstOrigIdx);
              const after = otherSets.slice(firstOrigIdx);
              return [...before, ...updatedSets, ...after];
            }
            return [...otherSets, ...updatedSets];
          });
        }}
        dayExercises={dayExerciseList}
        onSwitchExercise={(newExerciseId) => setSetEditExerciseId(newExerciseId)}
      />
    );
  }

  if (memoAddOpen || editingMemo) {
    const isAdding = isNewMemo;
    const handleClose = async () => {
      if (memoSaveTimerRef.current) {
        clearTimeout(memoSaveTimerRef.current);
        memoSaveTimerRef.current = null;
      }
      if (editingMemo) {
        const trimmed = memoContent.trim();
        if (!trimmed) {
          await deleteMemo(editingMemo.id).catch(console.error);
          setMemos((prev) => prev.filter((m) => m.id !== editingMemo.id));
          setMonthlyMemos((prev) => prev.filter((m) => m.id !== editingMemo.id));
        } else {
          await updateMemo(editingMemo.id, { content: trimmed, show_on_calendar: memoShowOnCalendar }).catch(console.error);
          const updated = { ...editingMemo, content: trimmed, show_on_calendar: memoShowOnCalendar };
          setMemos((prev) => {
            const exists = prev.some((m) => m.id === editingMemo.id);
            if (exists) return prev.map((m) => m.id === editingMemo.id ? updated : m);
            return [updated, ...prev];
          });
          const prefix = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, "0")}`;
          if (editingMemo.date.startsWith(prefix)) {
            if (memoShowOnCalendar) {
              setMonthlyMemos((prev) => {
                const exists = prev.some((m) => m.id === editingMemo.id);
                if (exists) return prev.map((m) => m.id === editingMemo.id ? updated : m);
                return [updated, ...prev];
              });
            } else {
              setMonthlyMemos((prev) => prev.filter((m) => m.id !== editingMemo.id));
            }
          }
        }
      }
      setMemoAddOpen(false);
      setEditingMemo(null);
      setMemoContent("");
      setMemoShowOnCalendar(false);
      setIsNewMemo(false);
    };
    return (
      <div className="flex flex-col h-[100dvh] bg-background">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={handleClose}
            data-testid="button-memo-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-base font-bold">
            {isAdding ? "메모 추가" : "메모 수정"}
          </h1>
        </div>

        <div className="flex-1 flex flex-col px-4 py-4 overflow-hidden">
          <Textarea
            placeholder="메모를 입력하세요..."
            value={memoContent}
            onChange={(e) => {
              const val = e.target.value;
              setMemoContent(val);
              if (editingMemo) debouncedMemoSave(editingMemo, val, memoShowOnCalendar);
            }}
            className="flex-1 resize-none text-sm scrollbar-hide"
            style={{ maxHeight: "70vh" }}
            data-testid="textarea-memo"
          />
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t shrink-0 safe-area-bottom">
          <label
            className="flex items-center gap-2 cursor-pointer"
            data-testid="label-show-on-calendar"
          >
            <div
              className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                memoShowOnCalendar
                  ? "bg-primary border-primary"
                  : "border-muted-foreground/40"
              }`}
              onClick={() => {
                const next = !memoShowOnCalendar;
                setMemoShowOnCalendar(next);
                if (editingMemo) debouncedMemoSave(editingMemo, memoContent, next);
              }}
            >
              {memoShowOnCalendar && (
                <Check className="h-3 w-3 text-primary-foreground" />
              )}
            </div>
            <span className="text-sm text-muted-foreground">
              캘린더에서 보기
            </span>
          </label>

          <Button
            size="sm"
            className="h-9 px-5"
            disabled={!memoContent.trim() || memoSaving}
            onClick={handleClose}
            data-testid="button-memo-submit"
          >
            {memoSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isAdding ? (
              "추가"
            ) : (
              "수정"
            )}
          </Button>
        </div>
        {timerState.mode === "running" && timerTarget && (
          <FloatingTimer
            onNavigate={() => {
              handleClose();
              if (timerTarget) {
                const [y, m, d] = timerTarget.date.split("-").map(Number);
                setSelectedDate(new Date(y, m - 1, d));
                setCurrentMonth(new Date(y, m - 1, 1));
                setSetEditExerciseId(timerTarget.exerciseId);
              }
            }}
          />
        )}
      </div>
    );
  }

  const detailHeader = (
    <div
      className={`flex items-center justify-between px-4 py-2 bg-background cursor-pointer shrink-0 ${detailOpen ? "safe-area-top mt-3 pt-4" : ""}`}
      onClick={handleToggleDetail}
      data-testid="button-toggle-detail"
    >
      <div className="flex items-center gap-2.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            handleToggleDetail();
          }}
          data-testid="button-detail-toggle-icon"
        >
          {detailOpen ? (
            <ChevronDown className="h-5 w-5" />
          ) : (
            <ChevronUp className="h-5 w-5" />
          )}
        </Button>
        <div className="min-w-0">
          <p
            className="text-base font-bold leading-tight"
            data-testid="text-detail-date"
          >
            {selectedDateStr}
            {isTodaySelected && (
              <span className="text-xs text-primary font-semibold ml-1.5">
                오늘
              </span>
            )}
          </p>
          <p
            className="text-[11px] text-muted-foreground leading-tight mt-0.5"
            data-testid="text-workout-index"
          >
            {totalSets > 0
              ? `${selectedDateWorkoutIndex}번째 기록`
              : "기록 없음"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-0.5 shrink-0">
        {detailOpen && (
          <Button
            variant="ghost"
            size="icon"
            className={`h-7 w-7 ${isRestDay ? "text-indigo-500" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              handleToggleRestDay();
            }}
            data-testid="button-toggle-rest"
            title={isRestDay ? "휴식일 해제" : "휴식일 지정"}
          >
            {isRestDay ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>
        )}
        {!isTodaySelected && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={(e) => {
              e.stopPropagation();
              handleGoToToday();
            }}
            data-testid="button-go-today"
            title="오늘"
          >
            <CalendarCheck className="h-4 w-4" />
          </Button>
        )}
        {/* <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          data-testid="button-routine"
          title="루틴 (준비 중)"
          onClick={(e) => {
            e.stopPropagation();
            alert("루틴 기능은 준비 중입니다.");
          }}
        >
          <Repeat className="h-4 w-4" />
        </Button> */}
      </div>
    </div>
  );

  const tabBar = (
    <div
      className="flex border-t shrink-0 bg-background safe-area-bottom"
      data-testid="detail-tab-bar"
    >
      {[
        { key: "exercises" as DetailTab, label: "운동", icon: Dumbbell },
        { key: "body" as DetailTab, label: "신체", icon: Activity },
        { key: "memo" as DetailTab, label: "메모", icon: ClipboardList },
      ].map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            className={`flex-1 py-2 text-[11px] font-medium text-center transition-colors flex flex-col items-center gap-0.5 ${
              activeTab === tab.key
                ? "text-primary border-t-2 border-primary -mt-px"
                : "text-muted-foreground"
            }`}
            onClick={() => setActiveTab(tab.key)}
            data-testid={`tab-${tab.key}`}
          >
            <Icon className="h-4 w-4" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  const exercisesTab = (
    <div className="flex-1 overflow-y-auto scrollbar-hide">
      <div className="px-4 py-4 space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-base font-bold flex items-center gap-2" data-testid="text-section-title">
              {dayTemplateInfo ? (
                <>
                  <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: dayTemplateInfo.color }} />
                  {dayTemplateInfo.name}
                </>
              ) : (
                "운동 기록"
              )}
            </h2>
            <div className="flex items-center gap-2">
              {totalDuration > 0 && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {totalDuration}분
                </span>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setRecommendedExercisesModalOpen(true)}
                data-testid="button-recommended-exercises"
                title="지난운동 불러오기"
              >
                <Wand2 className="h-4 w-4" />
              </Button>
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setTemplateMenuOpen((v) => !v)}
                  data-testid="button-template-menu"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
                {templateMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-[40]" onClick={() => setTemplateMenuOpen(false)} />
                    <div className="absolute right-0 top-8 z-[41] bg-background border rounded-lg shadow-lg py-1 w-40" data-testid="template-dropdown">
                      {dayTemplateInfo ? (
                        <>
                          <button
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
                            onClick={handleOpenTemplateEdit}
                            data-testid="menu-template-edit"
                          >
                            템플릿 수정
                          </button>
                          <button
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
                            onClick={handleCopyAsNewTemplate}
                            data-testid="menu-template-copy"
                          >
                            새 템플릿으로 복사
                          </button>
                          <button
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors text-destructive"
                            onClick={handleUnlinkTemplate}
                            data-testid="menu-template-unlink"
                          >
                            템플릿 해제
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
                            onClick={() => {
                              setTemplateMenuOpen(false);
                              setEditingTemplate(null);
                              setTemplateCreateOpen(true);
                            }}
                            data-testid="menu-template-create"
                          >
                            템플릿으로 생성
                          </button>
                          <button
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors"
                            onClick={() => {
                              setTemplateMenuOpen(false);
                              setTemplateSelectorOpen(true);
                            }}
                            data-testid="menu-template-load"
                          >
                            템플릿 불러오기
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
            <span className="flex items-center gap-1">
              <Dumbbell className="h-4 w-4" />
              {totalSets}세트
            </span>
            <span className="flex items-center gap-1">
              <Weight className="h-4 w-4" />
              {totalVolume > 0 ?
                `${totalVolume.toFixed(1).toLocaleString()}kg`
                : "0kg"}
            </span>
          </div>
        </div>
        {totalSets > 0 ? (
          <SortableExerciseList
            entries={sortedExerciseEntries}
            exerciseMap={exerciseMap}
            expandedExercises={expandedExercises}
            onEditExercise={(id) => setSetEditExerciseId(id)}
            onToggleExpand={handleToggleExerciseExpand}
            onDeleteExercise={requestDeleteExercise}
            onReorder={handleExerciseReorder}
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-12 bg-[rgb(247,247,247)] dark:bg-slate-900 rounded-lg mx-4 mb-4">
            <img
              src="/images/cm/no-result.png"
              alt="운동 기록 없음"
              className="w-32 h-32 mb-4 opacity-75"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              하단 + 버튼을 클릭해 운동을 추가하세요.
            </p>
          </div>
        )}
      </div>
      {!isRestDay && (
        <button
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-colors"
          onClick={() => setExerciseSelectorOpen(true)}
          data-testid="button-add-more-workout"
        >
          <Plus className="h-7 w-7" />
        </button>
      )}
    </div>
  );

  const bodyTab = (
    <div className="flex-1 overflow-y-auto scrollbar-hide">
      <div className="px-4 py-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold" data-testid="text-body-section">
            신체정보
          </h2>
          <Button
            size="sm"
            className="h-8 px-4 text-xs gap-1.5"
            onClick={handleSaveBody}
            disabled={bodySaving}
            data-testid="button-save-body"
          >
            {bodySaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            저장
          </Button>
        </div>
        <Card className="p-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-medium text-muted-foreground">
                체중 (kg)
              </label>
              <Input
                type="number"
                step="0.1"
                placeholder="-"
                value={bodyWeight}
                onChange={(e) => setBodyWeight(e.target.value)}
                className="h-9 text-sm text-center"
                data-testid="input-body-weight"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-medium text-muted-foreground">
                골격근량 (kg)
              </label>
              <Input
                type="number"
                step="0.1"
                placeholder="-"
                value={skeletalMuscle}
                onChange={(e) => setSkeletalMuscle(e.target.value)}
                className="h-9 text-sm text-center"
                data-testid="input-skeletal-muscle"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-medium text-muted-foreground">
                체지방 (%)
              </label>
              <Input
                type="number"
                step="0.1"
                placeholder="-"
                value={bodyFat}
                onChange={(e) => setBodyFat(e.target.value)}
                className="h-9 text-sm text-center"
                data-testid="input-body-fat"
              />
            </div>
          </div>
        </Card>

        <div className="mt-4">
          <h2 className="text-sm font-bold mb-3" data-testid="text-body-chart-section">
            신체정보 변화 추이
          </h2>
          <BodyInfoChart userId={user?.uid || ""} refreshKey={bodyChartRefreshKey} />
        </div>
      </div>
    </div>
  );

  const memoTab = (
    <div className="flex-1 overflow-y-auto scrollbar-hide relative">
      <div className="px-4 py-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold" data-testid="text-memo-section">
            메모
          </h2>
        </div>
        {memos.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <StickyNote className="h-8 w-8 text-muted-foreground mx-auto" />
            <p className="text-sm text-muted-foreground">메모가 없습니다</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {memos.map((m) => (
              <Card
                key={m.id}
                className="p-3 cursor-pointer active:bg-muted/30 transition-colors"
                onClick={() => handleOpenEditMemo(m)}
                data-testid={`card-memo-${m.id}`}
              >
                <p className="text-sm whitespace-pre-wrap line-clamp-2">
                  {m.content}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  {m.show_on_calendar && (
                    <Badge
                      variant="secondary"
                      className="text-[9px] h-4 px-1.5"
                    >
                      캘린더 표시
                    </Badge>
                  )}
                  <span className="text-[10px] text-muted-foreground ml-auto">
                    {new Date(m.created_at).toLocaleTimeString("ko-KR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-[10px] text-destructive hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      requestDeleteMemo(m.id);
                    }}
                    data-testid={`button-delete-memo-${m.id}`}
                  >
                    삭제
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
      <button
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-colors"
        onClick={handleOpenMemoAdd}
        data-testid="button-open-memo-add"
      >
        <Plus className="h-7 w-7" />
      </button>
    </div>
  );

  return (
    <AppShell
      showHeader={!detailOpen}
      headerLeft={
        <div ref={monthPickerRef} className="relative">
          <button
            className="flex items-center gap-1.5 text-lg font-bold px-2 py-1 rounded-md hover:bg-muted/50 transition-colors"
            onClick={() => setMonthPickerOpen(!monthPickerOpen)}
            data-testid="button-month-picker"
          >
            {year}.{String(month + 1).padStart(2, "0")}
            <ChevronRight
              className={`h-4 w-4 text-muted-foreground transition-transform ${monthPickerOpen ? "rotate-90" : ""}`}
            />
          </button>
          {monthPickerOpen && (
            <div className="absolute top-full left-0 mt-1 bg-background border rounded-lg shadow-lg p-2 z-20 flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
                data-testid="button-prev-month"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium whitespace-nowrap min-w-[5.5rem] text-center">
                {year}년 {month + 1}월
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
                data-testid="button-next-month"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      }
      headerRight={
        <div className="flex items-center gap-0.5">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setHistoryCalendarOpen(true)}
            data-testid="button-history-calendar"
          >
            <CalendarDays className="h-6 w-6" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={() => setSettingsModalOpen(true)}
            data-testid="button-settings"
          >
            <Settings className="h-6 w-6" />
          </Button>
        </div>
      }
    >
      <div
        className="flex flex-col flex-1 overflow-hidden"
        data-testid="dashboard-calendar"
      >
        <div
          ref={calendarRef}
          className="flex flex-col select-none overflow-hidden"
          onTouchStart={handleSwipeTouchStart}
          onTouchMove={handleSwipeTouchMove}
          onTouchEnd={handleSwipeTouchEnd}
          style={{
            flex: detailOpen ? "0 0 0px" : "1 1 auto",
            opacity: detailOpen ? 0 : 1,
            transition: "flex 0.2s ease, opacity 0.15s ease",
            pointerEvents: detailOpen ? "none" : "auto",
          }}
        >
          <div className="grid grid-cols-[2.2rem_repeat(7,1fr)] text-center shrink-0 border-b">
            <div className="py-1.5" />
            {dayLabels.map((label, i) => (
              <div
                key={label}
                className={`py-1.5 text-[11px] font-medium ${i === 0 ? "text-red-400" : i === 6 ? "text-blue-400" : "text-muted-foreground"}`}
              >
                {label}
              </div>
            ))}
          </div>
          <div className="flex-1 overflow-hidden relative">
            <div
              className="flex h-full"
              style={{
                width: "300%",
                transform: `translateX(calc(-33.3333% + ${swipeOffset}px))`,
                transition: swipeSkipTransition.current ? "none" : (swipeAnimating || swipeOffset === 0 ? "transform 0.28s cubic-bezier(0.25,0.46,0.45,0.94)" : "none"),
              }}
            >
              <div className="flex flex-col" style={{ width: "33.3333%" }}>
                {renderCalendarGrid(prevWeeks, prevMonthDate.getFullYear(), prevMonthDate.getMonth(), false)}
              </div>
              <div className="flex flex-col" style={{ width: "33.3333%" }}>
                {renderCalendarGrid(weeks, year, month, true)}
              </div>
              <div className="flex flex-col" style={{ width: "33.3333%" }}>
                {renderCalendarGrid(nextWeeks, nextMonthDate.getFullYear(), nextMonthDate.getMonth(), false)}
              </div>
            </div>
          </div>
        </div>

        <div
          className="bg-background flex flex-col"
          style={{
            flex: detailOpen ? "1 1 auto" : "0 0 auto",
            transition: "flex 0.2s ease",
            overflow: "hidden",
            borderTop: "none",
          }}
          data-testid="detail-panel"
        >
          {detailHeader}
          {detailOpen ? (
            <>
              {activeTab === "exercises" && exercisesTab}
              {activeTab === "body" && bodyTab}
              {activeTab === "memo" && memoTab}
              {tabBar}
            </>
          ) : null}
        </div>
      </div>
      <ExerciseSelector
        open={exerciseSelectorOpen}
        onClose={() => setExerciseSelectorOpen(false)}
        onSelect={handleExercisesSelected}
        existingDayExercises={existingDayExercises}
        onBackRef={exerciseSelectorBackRef}
      />
      {templateCreateOpen && (
        <TemplateCreate
          userId={user!.uid}
          exercises={exercises}
          editTemplate={editingTemplate}
          currentSets={editingTemplate
            ? editingTemplate.exercises.sort((a, b) => a.order - b.order).map((te) => ({
                exercise_id: te.exercise_id,
                sets: te.sets,
              }))
            : sortedExerciseEntries.map(([exId, exSets]) => ({
                exercise_id: exId,
                sets: exSets.sort((a, b) => a.set_number - b.set_number).map((s) => ({
                  exercise_id: s.exercise_id,
                  set_number: s.set_number,
                  weight: s.weight,
                  reps: s.reps,
                  rest_seconds: s.rest_seconds,
                  speed: s.speed,
                  duration_seconds: s.duration_seconds,
                  incline: s.incline,
                  rpe: s.rpe,
                })),
              }))
          }
          onClose={() => {
            setTemplateCreateOpen(false);
            setEditingTemplate(null);
          }}
          onCreated={(tmpl) => {
            setTemplateCreateOpen(false);
            setEditingTemplate(null);
            setTemplates((prev) => {
              const exists = prev.findIndex((t) => t.id === tmpl.id);
              if (exists >= 0) {
                return prev.map((t) => t.id === tmpl.id ? tmpl : t);
              }
              return [tmpl, ...prev];
            });
            if (dayTemplateInfo && dayTemplateInfo.id === tmpl.id) {
              setWorkouts((prev) =>
                prev.map((w) =>
                  w.template_id === tmpl.id
                    ? { ...w, template_name: tmpl.name, template_color: tmpl.color }
                    : w
                )
              );
              updateWorkoutFields(dayWorkouts[0]?.id, {
                template_name: tmpl.name,
                template_color: tmpl.color,
              }).catch(console.error);
            }
          }}
          onDelete={handleDeleteTemplate}
        />
      )}
      {templateSelectorOpen && (
        <div className="fixed inset-0 z-[55] bg-black/50 flex items-end justify-center" onClick={() => setTemplateSelectorOpen(false)}>
          <div
            className="w-full max-w-lg bg-background rounded-t-2xl flex flex-col max-h-[60dvh] safe-area-bottom"
            onClick={(e) => e.stopPropagation()}
            data-testid="template-selector"
          >
            <div className="px-4 py-3 border-b flex items-center justify-between">
              <h3 className="text-base font-bold">템플릿 선택</h3>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setTemplateSelectorOpen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {templates.length === 0 ? (
                <div className="text-center py-8">
                  <Dumbbell className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">생성된 템플릿이 없습니다</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {templates.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      className="w-full flex items-center gap-3 px-3 py-3 rounded-lg border hover:bg-muted/30 transition-colors text-left"
                      onClick={() => handleLoadTemplate(tmpl)}
                      data-testid={`template-item-${tmpl.id}`}
                    >
                      <span className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: tmpl.color }} />
                      <span className="text-sm font-medium flex-1 truncate">{tmpl.name}</span>
                      <span className="text-xs text-muted-foreground shrink-0">{tmpl.exercises.length}종목</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {recommendedExercisesModalOpen && (
        <div className="fixed inset-0 z-[55] bg-black/50 flex items-end justify-center" onClick={() => {
          setRecommendedExercisesModalOpen(false);
          setSelectedRecommendedCategory(null);
          setSelectedRecommendedExercises(new Set());
        }}>
          <div
            className="w-full max-w-lg bg-background rounded-t-2xl flex flex-col max-h-[60dvh] safe-area-bottom"
            onClick={(e) => e.stopPropagation()}
            data-testid="recommended-exercises-modal"
          >
            {selectedRecommendedCategory === null ? (
              <>
                <div className="px-4 py-3 border-b">
                  <h3 className="text-base font-bold">지난운동 불러오기</h3>
                </div>
                <div className="flex-1 overflow-y-auto px-4 py-3">
                  <div className="grid grid-cols-3 gap-3">
                    {(Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[]).map((muscleGroup) => (
                      <button
                        key={muscleGroup}
                        onClick={() => setSelectedRecommendedCategory(muscleGroup)}
                        className="aspect-square flex items-center justify-center text-center px-2 py-2 text-sm font-medium hover:bg-muted/50 transition-colors border rounded-lg"
                        data-testid={`recommended-category-${muscleGroup}`}
                      >
                        {MUSCLE_GROUP_LABELS[muscleGroup]}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="px-4 py-3 border-b">
                  <h3 className="text-base font-bold">{selectedRecommendedCategory && MUSCLE_GROUP_LABELS[selectedRecommendedCategory as MuscleGroup]}</h3>
                </div>
                <div className="flex-1 overflow-y-auto px-4 py-3">
                  <p className="text-xs text-muted-foreground mb-3">
                    최근 2주일내에 기록된 내역이있는 운동목록입니다.
                  </p>
                  <div className="space-y-2">
                    {getExercisesByRecentCategory(selectedRecommendedCategory).map((item) => {
                      const { exercise: ex, latestDate, highestWeightSet } = item;
                      const dateStr = latestDate ? new Date(latestDate).toLocaleDateString('ko-KR') : '';
                      return (
                        <button
                          key={ex.id}
                          onClick={() => {
                            const newSet = new Set(selectedRecommendedExercises);
                            if (newSet.has(ex.id)) {
                              newSet.delete(ex.id);
                            } else {
                              newSet.add(ex.id);
                            }
                            setSelectedRecommendedExercises(newSet);
                          }}
                          className={`w-full text-left p-2.5 border rounded-lg transition-colors cursor-pointer ${
                            selectedRecommendedExercises.has(ex.id)
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'hover:bg-muted/50'
                          }`}
                          data-testid={`recommended-exercise-${ex.id}`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium truncate">{ex.name}</div>
                            <div className="flex items-center justify-between gap-2 mt-1">
                              <span className={`text-xs ${selectedRecommendedExercises.has(ex.id) ? 'text-blue-100' : 'text-muted-foreground'}`}>
                                {dateStr}
                              </span>
                              {highestWeightSet && (
                                <span className={`text-xs ${selectedRecommendedExercises.has(ex.id) ? 'text-blue-100' : 'text-muted-foreground'}`}>
                                  {highestWeightSet.weightUnit === 'lb'
                                    ? (highestWeightSet.weight ? (highestWeightSet.weight * 0.453592).toFixed(1) : '-')
                                    : (highestWeightSet.weight || '-')}
                                  kg × {highestWeightSet.reps || '-'}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="px-4 py-3 border-t flex items-center gap-2 bg-muted/30">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      setSelectedRecommendedCategory(null);
                      setSelectedRecommendedExercises(new Set());
                    }}
                  >
                    뒤로
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={handleAddRecommendedExercises}
                    disabled={selectedRecommendedExercises.size === 0}
                  >
                    추가({selectedRecommendedExercises.size})
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <WorkoutHistoryCalendar
        open={historyCalendarOpen}
        onClose={() => setHistoryCalendarOpen(false)}
        workoutDates={workoutDatesSet}
        onSelectDate={(dateStr) => {
          const [y, m, d] = dateStr.split("-").map(Number);
          const targetDate = new Date(y, m - 1, d);
          setSelectedDate(targetDate);
          setCurrentMonth(new Date(y, m - 1, 1));
          setHistoryCalendarOpen(false);
          setDetailOpen(true);
        }}
      />
      {!setEditExerciseId && timerState.mode === "running" && timerTarget && (
        <FloatingTimer
          onNavigate={() => {
            if (timerTarget) {
              const [y, m, d] = timerTarget.date.split("-").map(Number);
              const targetDate = new Date(y, m - 1, d);
              setSelectedDate(targetDate);
              setCurrentMonth(new Date(y, m - 1, 1));
              setSetEditExerciseId(timerTarget.exerciseId);
            }
          }}
        />
      )}
      <CalendarSettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        settings={calendarSettings}
        onSettingsChange={handleSettingsChange}
      />
      {deleteConfirm && (
        <div className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center" onClick={() => setDeleteConfirm(null)}>
          <div
            className="bg-background rounded-xl p-5 mx-6 max-w-sm w-full shadow-lg"
            onClick={(e) => e.stopPropagation()}
            data-testid="confirm-delete-dialog"
          >
            <p className="text-sm font-medium text-center mb-1">
              {deleteConfirm.type === "exercise" ? "운동 삭제" : "메모 삭제"}
            </p>
            <p className="text-xs text-muted-foreground text-center mb-4 break-keep">
              &lsquo;{deleteConfirm.label}&rsquo;{deleteConfirm.label.length > 20 ? "..." : ""}{deleteConfirm.type === "exercise" ? "의 모든 세트가" : "가"} 삭제됩니다.<br />삭제하시겠습니까?
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" className="flex-1 h-10 text-sm" onClick={() => setDeleteConfirm(null)} data-testid="button-delete-cancel">
                취소
              </Button>
              <Button variant="destructive" className="flex-1 h-10 text-sm" onClick={executeDelete} data-testid="button-delete-confirm">
                삭제
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
