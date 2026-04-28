"use client";

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  getExercises,
  getExercisesByMuscleGroup,
  getExercisesByCategory,
  getChildExercises,
  getCustomChildExercises,
  getExerciseCountsByMuscleGroup,
  getExerciseCountsByCategory,
  deleteExercise,
} from "@/lib/firebase/firestore";
import type { Exercise, MuscleGroup, ExerciseCategory } from "@/lib/types";
import { MUSCLE_GROUP_LABELS } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Search, Plus, X, Loader2, Check } from "lucide-react";

import type { ExerciseSelectorProps, NavigationState } from "@/lib/types";
import { MuscleGroupsView } from "./MuscleGroupsView";
import { ExerciseListView } from "./ExerciseListView";
import { CustomExerciseListView } from "./CustomExerciseListView";
import { SearchResultsView } from "./SearchResultsView";
import { AddCustomExerciseView } from "./AddCustomExerciseView";
import { EditCustomExerciseView } from "./EditCustomExerciseView";

export type { ExistingDayExercise } from "@/lib/types";

export function ExerciseSelector({
  open,
  onClose,
  onSelect,
  onAddExercise,
  initialSelected = [],
  existingDayExercises = [],
  onBackRef,
}: ExerciseSelectorProps) {
  const { user } = useAuth();
  const [nav, setNav] = useState<NavigationState>({ level: "muscle_groups" });
  const [searchQuery, setSearchQuery] = useState("");
  const [selected, setSelected] = useState<Exercise[]>(initialSelected);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [muscleGroupCounts, setMuscleGroupCounts] = useState<Record<string, number>>({});
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && user) {
      setNav({ level: "muscle_groups" });
      setSearchQuery("");
      setSelected(initialSelected);
      if (Object.keys(muscleGroupCounts).length === 0) loadMuscleGroupCounts();
      if (Object.keys(categoryCounts).length === 0) loadCategoryCounts();
      if (allExercises.length === 0) loadAllExercises();
    }
  }, [open, user]);

  const loadMuscleGroupCounts = async () => {
    if (!user) return;
    try {
      const counts = await getExerciseCountsByMuscleGroup(user.uid);
      setMuscleGroupCounts(counts);
    } catch {
      setMuscleGroupCounts({});
    }
  };

  const loadCategoryCounts = async () => {
    if (!user) return;
    try {
      const counts = await getExerciseCountsByCategory(user.uid);
      setCategoryCounts(counts);
    } catch {
      setCategoryCounts({});
    }
  };

  const loadAllExercises = async () => {
    if (!user) return;
    try {
      const all = await getExercises(user.uid);
      setAllExercises(all);
    } catch {
      setAllExercises([]);
    }
  };

  const loadExercisesForMuscleGroup = async (mg: MuscleGroup) => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getExercisesByMuscleGroup(user.uid, mg);
      setExercises(data);
    } catch {
      setExercises([]);
    } finally {
      setLoading(false);
    }
  };

  const loadExercisesForCategory = async (cat: ExerciseCategory) => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getExercisesByCategory(user.uid, cat);
      setExercises(data);
    } catch {
      setExercises([]);
    } finally {
      setLoading(false);
    }
  };

  const loadChildExercises = async (parent: Exercise, isCustom = false) => {
    if (!user) return;
    setLoading(true);
    try {
      const data = isCustom
        ? await getCustomChildExercises(user.uid, parent.id)
        : await getChildExercises(user.uid, parent.id);
      setExercises(data);
    } catch {
      setExercises([]);
    } finally {
      setLoading(false);
    }
  };

  const handleMuscleGroupClick = (mg: MuscleGroup) => {
    setNav({ level: "exercises", muscleGroup: mg });
    loadExercisesForMuscleGroup(mg);
  };

  const handleCategoryClick = (cat: ExerciseCategory) => {
    setNav({ level: "exercises", category: cat });
    loadExercisesForCategory(cat);
  };

  const handleExerciseClick = (exercise: Exercise) => {
    setNav({
      level: "sub_exercises",
      muscleGroup: nav.muscleGroup,
      category: nav.category,
      parentExercise: exercise,
    });
    loadChildExercises(exercise);
  };

  const existingExerciseIds = useMemo(
    () => new Set(existingDayExercises.map((e) => e.exercise.id)),
    [existingDayExercises]
  );

  const handleSelectExercise = (exercise: Exercise) => {
    if (existingExerciseIds.has(exercise.id)) return;
    setSelected((prev) => {
      const exists = prev.find((e) => e.id === exercise.id);
      if (exists) return prev.filter((e) => e.id !== exercise.id);
      return [...prev, exercise];
    });
  };

  const handleRemoveSelected = (exerciseId: string) => {
    setSelected((prev) => prev.filter((e) => e.id !== exerciseId));
  };

  const handleBack = () => {
    if (nav.level === "add_custom" || nav.level === "edit_custom") {
      setNav({ level: "exercises", category: "custom" as ExerciseCategory });
      loadExercisesForCategory("custom" as ExerciseCategory);
    } else if (nav.level === "sub_exercises") {
      if (nav.category) {
        setNav({ level: "exercises", category: nav.category });
        loadExercisesForCategory(nav.category);
      } else if (nav.muscleGroup) {
        setNav({ level: "exercises", muscleGroup: nav.muscleGroup });
        loadExercisesForMuscleGroup(nav.muscleGroup);
      } else {
        setNav({ level: "muscle_groups" });
        setExercises([]);
      }
    } else {
      setNav({ level: "muscle_groups" });
      setExercises([]);
    }
  };

  useEffect(() => {
    if (!onBackRef) return;
    const searching = searchQuery.trim().length > 0;
    onBackRef.current = () => {
      if (searching) { setSearchQuery(""); return true; }
      if (
        nav.level === "sub_exercises" ||
        nav.level === "exercises" ||
        nav.level === "add_custom" ||
        nav.level === "edit_custom"
      ) {
        handleBack();
        return true;
      }
      return false;
    };
    return () => { onBackRef.current = null; };
  }, [nav, searchQuery]);

  const handleConfirm = () => {
    onSelect(selected);
    onClose();
  };

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return allExercises.filter((e) => e.name.toLowerCase().includes(q));
  }, [searchQuery, allExercises]);

  const isSearching = searchQuery.trim().length > 0;

  const headerTitle = useMemo(() => {
    if (isSearching) return "검색 결과";
    if (nav.level === "muscle_groups") return "운동 부위 선택";
    if (nav.level === "exercises" && nav.muscleGroup) return MUSCLE_GROUP_LABELS[nav.muscleGroup];
    if (nav.level === "exercises" && nav.category) return nav.category;
    if (nav.level === "sub_exercises" && nav.parentExercise) return nav.parentExercise.name;
    if (nav.level === "add_custom") return "커스텀 운동 추가";
    if (nav.level === "edit_custom") return "커스텀 운동 수정";
    return "운동 선택";
  }, [nav, isSearching]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-background flex flex-col"
      data-testid="exercise-selector"
    >
      {/* 헤더 */}
      <div className="flex items-center gap-2 mt-3 px-3 pt-4 pb-2.5 border-b bg-background shrink-0 safe-area-top">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 h-9 w-9"
          onClick={
            isSearching
              ? () => setSearchQuery("")
              : nav.level === "muscle_groups"
                ? onClose
                : handleBack
          }
          data-testid="button-selector-back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>

        <div className="flex-1 relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="운동 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-9 text-sm"
            data-testid="input-exercise-search"
          />
          {searchQuery && (
            <button
              className="absolute right-2.5 top-1/2 -translate-y-1/2"
              onClick={() => setSearchQuery("")}
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          )}
        </div>

        {nav.level !== "add_custom" && (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 h-9 w-9"
            onClick={() => setNav({ level: "add_custom" })}
            data-testid="button-selector-add"
          >
            <Plus className="h-5 w-5" />
          </Button>
        )}
      </div>

      {!isSearching && nav.level !== "muscle_groups" && (
        <div className="px-4 py-2 border-b bg-muted/30">
          <p className="text-sm font-medium text-foreground">{headerTitle}</p>
        </div>
      )}

      {/* 콘텐츠 */}
      <div className="flex-1 overflow-y-auto overscroll-contain scrollbar-hide">
        {isSearching ? (
          <SearchResultsView
            results={searchResults}
            selected={selected}
            onSelect={handleSelectExercise}
            existingIds={existingExerciseIds}
          />
        ) : nav.level === "add_custom" ? (
          <AddCustomExerciseView
            userId={user?.uid || ""}
            onCreated={() => {
              setNav({ level: "exercises", category: "custom" as ExerciseCategory });
              loadExercisesForCategory("custom" as ExerciseCategory);
              loadMuscleGroupCounts();
              loadCategoryCounts();
              loadAllExercises();
            }}
          />
        ) : nav.level === "edit_custom" && nav.editExercise ? (
          <EditCustomExerciseView
            exercise={nav.editExercise}
            onUpdated={() => {
              setNav({ level: "exercises", category: "custom" as ExerciseCategory });
              loadExercisesForCategory("custom" as ExerciseCategory);
              loadMuscleGroupCounts();
              loadCategoryCounts();
              loadAllExercises();
            }}
          />
        ) : nav.level === "muscle_groups" ? (
          <MuscleGroupsView
            counts={muscleGroupCounts}
            categoryCounts={categoryCounts}
            onSelect={handleMuscleGroupClick}
            onSelectCategory={handleCategoryClick}
          />
        ) : loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : nav.level === "exercises" && nav.category === "custom" ? (
          <CustomExerciseListView
            exercises={exercises}
            selected={selected}
            onSelectExercise={handleSelectExercise}
            existingIds={existingExerciseIds}
            onEdit={(ex) => setNav({ level: "edit_custom", editExercise: ex })}
            onDelete={async (ex) => {
              if (!confirm(`"${ex.name}" 운동을 삭제하시겠습니까?`)) return;
              await deleteExercise(ex.id);
              loadExercisesForCategory("custom" as ExerciseCategory);
              loadMuscleGroupCounts();
              loadCategoryCounts();
              loadAllExercises();
            }}
            onClickExercise={(ex) => {
              setNav({
                level: "sub_exercises",
                category: "custom" as ExerciseCategory,
                parentExercise: ex,
              });
              loadChildExercises(ex, true);
            }}
            showChevron={true}
          />
        ) : nav.level === "sub_exercises" && nav.category === "custom" ? (
          <CustomExerciseListView
            exercises={exercises}
            selected={selected}
            onSelectExercise={handleSelectExercise}
            existingIds={existingExerciseIds}
            onEdit={(ex) => setNav({ level: "edit_custom", editExercise: ex })}
            onDelete={async (ex) => {
              if (!confirm(`"${ex.name}" 운동을 삭제하시겠습니까?`)) return;
              await deleteExercise(ex.id);
              if (nav.parentExercise && user) {
                const remaining = await getCustomChildExercises(user.uid, nav.parentExercise.id);
                if (remaining.length === 0) {
                  if (nav.parentExercise.user_id === user.uid) {
                    await deleteExercise(nav.parentExercise.id);
                  }
                  setNav({ level: "exercises", category: "custom" as ExerciseCategory });
                  loadExercisesForCategory("custom" as ExerciseCategory);
                } else {
                  loadChildExercises(nav.parentExercise, true);
                }
              }
              loadMuscleGroupCounts();
              loadCategoryCounts();
              loadAllExercises();
            }}
            showChevron={false}
          />
        ) : nav.level === "exercises" ? (
          <ExerciseListView
            exercises={exercises}
            selected={selected}
            onClickExercise={handleExerciseClick}
            onSelectExercise={handleSelectExercise}
            showChevron={true}
            existingIds={existingExerciseIds}
          />
        ) : (
          <ExerciseListView
            exercises={exercises}
            selected={selected}
            onSelectExercise={handleSelectExercise}
            showChevron={false}
            existingIds={existingExerciseIds}
          />
        )}
      </div>

      {/* 하단 선택 영역 */}
      <div className="border-t bg-background shrink-0 safe-area-bottom">
        {existingDayExercises.length > 0 || selected.length > 0 ? (
          <div className="px-3 pt-2.5 pb-2">
            <div className="overflow-x-auto scrollbar-hide">
              <div className="flex gap-2 pb-2 pt-2 px-1">
                {existingDayExercises.map((item) => {
                  const ex = item.exercise;
                  return (
                    <div
                      key={`existing-${ex.id}`}
                      className={`shrink-0 w-16 h-16 rounded-lg border flex flex-col items-center justify-center gap-0.5 p-1 relative ${
                        item.completed
                          ? "border-primary/30 bg-primary/5 opacity-50"
                          : "border-border/60 bg-card shadow-sm"
                      }`}
                      data-testid={`card-existing-${ex.id}`}
                    >
                      {item.completed && (
                        <div className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                          <Check className="h-2.5 w-2.5" />
                        </div>
                      )}
                      <p className="text-[9px] text-muted-foreground leading-tight text-center line-clamp-1">
                        {ex.muscle_group
                          ? MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group
                          : "-"}
                      </p>
                      <p className={`text-[10px] font-medium leading-tight text-center line-clamp-2 ${item.completed ? "text-muted-foreground" : ""}`}>
                        {ex.name}
                      </p>
                      {item.completed && (
                        <p className="text-[8px] text-primary font-semibold">완료</p>
                      )}
                    </div>
                  );
                })}
                {selected
                  .filter((ex) => !existingDayExercises.some((e) => e.exercise.id === ex.id))
                  .map((ex) => (
                    <button
                      key={ex.id}
                      className="shrink-0 w-16 h-16 rounded-lg border border-primary/40 bg-primary/5 shadow-sm flex flex-col items-center justify-center gap-0.5 p-1 relative group"
                      onClick={() => handleRemoveSelected(ex.id)}
                      data-testid={`card-selected-${ex.id}`}
                    >
                      <div className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center">
                        <X className="h-2.5 w-2.5" />
                      </div>
                      <p className="text-[9px] text-muted-foreground leading-tight text-center line-clamp-1">
                        {ex.muscle_group
                          ? MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group
                          : "-"}
                      </p>
                      <p className="text-[10px] font-medium leading-tight text-center line-clamp-2">
                        {ex.name}
                      </p>
                    </button>
                  ))}
              </div>
            </div>
            {selected.filter(
              (ex) => !existingDayExercises.some((e) => e.exercise.id === ex.id)
            ).length > 0 && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  className="h-9 px-5 text-sm"
                  onClick={handleConfirm}
                  data-testid="button-confirm-selection"
                >
                  완료
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="px-3 py-3 flex items-center justify-center">
            <p className="text-xs text-muted-foreground">운동을 선택해주세요</p>
          </div>
        )}
      </div>
    </div>
  );
}
