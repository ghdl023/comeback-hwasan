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
  addExercise,
  updateExercise,
  deleteExercise,
  findCustomParentByName,
} from "@/lib/firebase/firestore";
import type { Exercise, MuscleGroup, ExerciseCategory, SetFieldType } from "@/lib/types";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUP_ICONS,
  EXERCISE_CATEGORIES,
  EXERCISE_CATEGORY_LABELS,
  SET_FIELD_LABELS,
  DEFAULT_SET_FIELDS,
  getCategoryLabel,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  Search,
  Plus,
  X,
  ChevronRight,
  Loader2,
  Dumbbell,
  Check,
  Settings2,
  UserPlus,
  HeartPulse,
  PersonStanding,
  StretchHorizontal,
} from "lucide-react";

export interface ExistingDayExercise {
  exercise: Exercise;
  completed: boolean;
}

interface ExerciseSelectorProps {
  open: boolean;
  onClose: () => void;
  onSelect: (exercises: Exercise[]) => void;
  onAddExercise?: () => void;
  initialSelected?: Exercise[];
  existingDayExercises?: ExistingDayExercise[];
  onBackRef?: React.MutableRefObject<(() => boolean) | null>;
}

type ViewLevel = "muscle_groups" | "exercises" | "sub_exercises" | "add_custom" | "edit_custom";

interface NavigationState {
  level: ViewLevel;
  muscleGroup?: MuscleGroup;
  category?: ExerciseCategory;
  parentExercise?: Exercise;
  editExercise?: Exercise;
}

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
  const [muscleGroupCounts, setMuscleGroupCounts] = useState<
    Record<string, number>
  >({});
  const [categoryCounts, setCategoryCounts] = useState<
    Record<string, number>
  >({});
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

  const loadChildExercises = async (parent: Exercise, isCustom = false) => {
    if (!user) return;
    setLoading(true);
    try {
      // 커스텀 컨텍스트에서는 사용자 본인 운동만 조회 (시스템 운동 혼입 방지)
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
    [existingDayExercises],
  );

  const handleSelectExercise = (exercise: Exercise) => {
    if (existingExerciseIds.has(exercise.id)) return;
    setSelected((prev) => {
      const exists = prev.find((e) => e.id === exercise.id);
      if (exists) {
        return prev.filter((e) => e.id !== exercise.id);
      }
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
      if (searching) {
        setSearchQuery("");
        return true;
      }
      if (nav.level === "sub_exercises" || nav.level === "exercises" || nav.level === "add_custom" || nav.level === "edit_custom") {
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
    if (nav.level === "exercises" && nav.muscleGroup) {
      return MUSCLE_GROUP_LABELS[nav.muscleGroup];
    }
    if (nav.level === "exercises" && nav.category) {
      return EXERCISE_CATEGORY_LABELS[nav.category];
    }
    if (nav.level === "sub_exercises" && nav.parentExercise) {
      return nav.parentExercise.name;
    }
    if (nav.level === "add_custom") {
      return "커스텀 운동 추가";
    }
    if (nav.level === "edit_custom") {
      return "커스텀 운동 수정";
    }
    return "운동 선택";
  }, [nav, isSearching]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-background flex flex-col"
      data-testid="exercise-selector"
    >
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
            onCreated={(ex) => {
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
              setNav({ level: "sub_exercises", category: "custom" as ExerciseCategory, parentExercise: ex });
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
                  // 커스텀 parent인 경우에만 parent도 삭제 (시스템 운동은 삭제하면 안 됨)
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
                          ? MUSCLE_GROUP_LABELS[
                              ex.muscle_group as MuscleGroup
                            ] || ex.muscle_group
                          : "-"}
                      </p>
                      <p
                        className={`text-[10px] font-medium leading-tight text-center line-clamp-2 ${item.completed ? "text-muted-foreground" : ""}`}
                      >
                        {ex.name}
                      </p>
                      {item.completed && (
                        <p className="text-[8px] text-primary font-semibold">
                          완료
                        </p>
                      )}
                    </div>
                  );
                })}
                {selected
                  .filter(
                    (ex) =>
                      !existingDayExercises.some(
                        (e) => e.exercise.id === ex.id,
                      ),
                  )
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
                          ? MUSCLE_GROUP_LABELS[
                              ex.muscle_group as MuscleGroup
                            ] || ex.muscle_group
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
              (ex) =>
                !existingDayExercises.some((e) => e.exercise.id === ex.id),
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

const CATEGORY_ICONS: Record<ExerciseCategory, React.ReactNode> = {
  system: <Settings2 className="h-6 w-6 text-blue-500" />,
  custom: <UserPlus className="h-6 w-6 text-violet-500" />,
  cardio: <HeartPulse className="h-6 w-6 text-red-500" />,
  fullbody: <PersonStanding className="h-6 w-6 text-green-500" />,
  stretching: <StretchHorizontal className="h-6 w-6 text-amber-500" />,
};

function MuscleGroupsView({
  counts,
  categoryCounts,
  onSelect,
  onSelectCategory,
}: {
  counts: Record<string, number>;
  categoryCounts: Record<string, number>;
  onSelect: (mg: MuscleGroup) => void;
  onSelectCategory: (cat: ExerciseCategory) => void;
}) {
  return (
    <div className="p-4 space-y-5">
      <div>
        <p className="text-xs font-semibold text-muted-foreground mb-2 px-0.5">카테고리</p>
        <div className="grid grid-cols-5 gap-2">
          {EXERCISE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl border border-border/60 bg-card shadow-sm hover:shadow-md hover:border-primary/30 active:bg-muted transition-all text-center"
              onClick={() => onSelectCategory(cat)}
              data-testid={`button-category-${cat}`}
            >
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted/60 shrink-0">
                {CATEGORY_ICONS[cat]}
              </div>
              <div>
                <p className="font-medium text-xs leading-tight">
                  {EXERCISE_CATEGORY_LABELS[cat]}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {categoryCounts[cat] || 0}개
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-muted-foreground mb-2 px-0.5">운동 부위</p>
        <div className="grid grid-cols-3 gap-3">
          {MUSCLE_GROUPS.map((mg) => (
            <button
              key={mg}
              className="flex flex-col items-center gap-2 p-3.5 rounded-xl border border-border/60 bg-card shadow-sm hover:shadow-md hover:border-primary/30 active:bg-muted transition-all text-center"
              onClick={() => onSelect(mg)}
              data-testid={`button-muscle-group-${mg}`}
            >
              <div className="flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10 shrink-0 overflow-hidden">
                <img
                  src={MUSCLE_GROUP_ICONS[mg]}
                  alt={MUSCLE_GROUP_LABELS[mg]}
                  className="w-10 h-10 object-contain"
                />
              </div>
              <div>
                <p className="font-medium text-sm leading-tight">
                  {MUSCLE_GROUP_LABELS[mg]}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {counts[mg] || 0}개
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const ALL_SET_FIELDS: SetFieldType[] = ["weight", "reps", "rest_seconds", "speed", "duration_seconds", "incline", "rpe"];

function AddCustomExerciseView({
  userId,
  onCreated,
}: {
  userId: string;
  onCreated: (ex: Exercise) => void;
}) {
  const [parentName, setParentName] = useState("");
  const [detailName, setDetailName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string>("");
  const [selectedFields, setSelectedFields] = useState<SetFieldType[]>([...DEFAULT_SET_FIELDS, "rpe"]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleField = (field: SetFieldType) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleSubmit = async () => {
    const trimmedParent = parentName.trim();
    const trimmedDetail = detailName.trim();
    if (!trimmedParent) {
      setError("운동명을 입력해주세요.");
      return;
    }
    if (!trimmedDetail) {
      setError("운동 상세명을 입력해주세요.");
      return;
    }
    if (selectedFields.length === 0) {
      setError("운동방식을 하나 이상 선택해주세요.");
      return;
    }
    setError("");
    setSubmitting(true);

    try {
      const mgValue = muscleGroup || null;

      let parentId: string | null = null;
      // 사용자 본인의 커스텀 운동에서만 기존 parent 검색 (시스템 운동과 이름이 겹쳐도 영향 없음)
      const existingParent = await findCustomParentByName(userId, trimmedParent);
      if (existingParent) {
        parentId = existingParent.id;
      } else {
        const newParent = await addExercise({
          user_id: userId,
          name: trimmedParent,
          category: "custom",
          muscle_group: mgValue,
          parent_id: null,
          set_fields: selectedFields,
        });
        parentId = newParent.id;
      }

      const created = await addExercise({
        user_id: userId,
        name: trimmedDetail,
        category: "custom",
        muscle_group: mgValue,
        parent_id: parentId,
        set_fields: selectedFields,
      });
      onCreated(created);
    } catch {
      setError("운동 추가에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 py-4 space-y-5">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">주요 운동부위 (선택)</label>
        <select
          value={muscleGroup}
          onChange={(e) => setMuscleGroup(e.target.value)}
          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
          data-testid="select-custom-muscle-group"
        >
          <option value="">미선택</option>
          {MUSCLE_GROUPS.map((mg) => (
            <option key={mg} value={mg}>{MUSCLE_GROUP_LABELS[mg]}</option>
          ))}
        </select>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          운동부위를 선택하면 해당 부위의 운동목록에도 표시됩니다.
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동명 (중분류) *</label>
        <Input
          placeholder="예: 스쿼트"
          value={parentName}
          onChange={(e) => { setParentName(e.target.value.slice(0, 30)); setError(""); }}
          maxLength={30}
          data-testid="input-custom-exercise-name"
        />
        <p className="text-[11px] text-muted-foreground text-right">{parentName.length}/30</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동 상세명 *</label>
        <Input
          placeholder="예: 바벨 스쿼트"
          value={detailName}
          onChange={(e) => { setDetailName(e.target.value.slice(0, 30)); setError(""); }}
          maxLength={30}
          data-testid="input-custom-exercise-detail-name"
        />
        <p className="text-[11px] text-muted-foreground text-right">{detailName.length}/30</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동방식</label>
        <div className="flex flex-wrap gap-2">
          {ALL_SET_FIELDS.map((field) => {
            const active = selectedFields.includes(field);
            return (
              <button
                key={field}
                type="button"
                onClick={() => toggleField(field)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/50 text-muted-foreground border-border hover:bg-muted"
                }`}
                data-testid={`toggle-set-field-${field}`}
              >
                {SET_FIELD_LABELS[field]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-500" data-testid="text-custom-exercise-error">{error}</p>
      )}

      <Button
        className="w-full"
        size="lg"
        disabled={submitting}
        onClick={handleSubmit}
        data-testid="button-submit-custom-exercise"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "운동 추가하기"}
      </Button>
    </div>
  );
}

function EditCustomExerciseView({
  exercise,
  onUpdated,
}: {
  exercise: Exercise;
  onUpdated: () => void;
}) {
  const [name, setName] = useState(exercise.name);
  const [muscleGroup, setMuscleGroup] = useState<string>(exercise.muscle_group || "");
  const [selectedFields, setSelectedFields] = useState<SetFieldType[]>(
    exercise.set_fields?.length > 0 ? [...exercise.set_fields] : []
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleField = (field: SetFieldType) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("운동명을 입력해주세요.");
      return;
    }
    if (selectedFields.length === 0) {
      setError("운동방식을 하나 이상 선택해주세요.");
      return;
    }
    setError("");
    setSubmitting(true);

    try {
      await updateExercise(exercise.id, {
        name: trimmed,
        muscle_group: muscleGroup || null,
        set_fields: selectedFields,
      });
      onUpdated();
    } catch {
      setError("운동 수정에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 py-4 space-y-5">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동명</label>
        <Input
          placeholder="운동명 입력"
          value={name}
          onChange={(e) => { setName(e.target.value.slice(0, 30)); setError(""); }}
          maxLength={30}
          data-testid="input-edit-custom-exercise-name"
        />
        <p className="text-[11px] text-muted-foreground text-right">{name.length}/30</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">주요 운동부위</label>
        <select
          value={muscleGroup}
          onChange={(e) => setMuscleGroup(e.target.value)}
          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
          data-testid="select-edit-custom-muscle-group"
        >
          <option value="">선택</option>
          {MUSCLE_GROUPS.map((mg) => (
            <option key={mg} value={mg}>{MUSCLE_GROUP_LABELS[mg]}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동방식</label>
        <div className="flex flex-wrap gap-2">
          {ALL_SET_FIELDS.map((field) => {
            const active = selectedFields.includes(field);
            return (
              <button
                key={field}
                type="button"
                onClick={() => toggleField(field)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/50 text-muted-foreground border-border hover:bg-muted"
                }`}
                data-testid={`toggle-edit-set-field-${field}`}
              >
                {SET_FIELD_LABELS[field]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-500" data-testid="text-edit-custom-exercise-error">{error}</p>
      )}

      <Button
        className="w-full"
        size="lg"
        disabled={submitting}
        onClick={handleSubmit}
        data-testid="button-submit-edit-custom-exercise"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "수정하기"}
      </Button>
    </div>
  );
}

function CustomExerciseListView({
  exercises,
  selected,
  onSelectExercise,
  existingIds = new Set(),
  onEdit,
  onDelete,
  onClickExercise,
  showChevron,
}: {
  exercises: Exercise[];
  selected: Exercise[];
  onSelectExercise: (ex: Exercise) => void;
  existingIds?: Set<string>;
  onEdit: (ex: Exercise) => void;
  onDelete: (ex: Exercise) => void;
  onClickExercise?: (ex: Exercise) => void;
  showChevron: boolean;
}) {
  if (exercises.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
          <Dumbbell className="h-6 w-6 text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">등록된 커스텀 운동이 없습니다</p>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {exercises.map((ex) => {
        const isSelected = selected.some((s) => s.id === ex.id);
        const isExisting = existingIds.has(ex.id);
        return (
          <div
            key={ex.id}
            className={`flex items-center ${isExisting ? "opacity-50" : ""}`}
          >
            <button
              className="flex-1 flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50 active:bg-muted transition-colors text-left min-w-0"
              onClick={() => {
                if (isExisting) return;
                if (showChevron && onClickExercise) {
                  onClickExercise(ex);
                } else {
                  onSelectExercise(ex);
                }
              }}
              data-testid={`button-exercise-${ex.id}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium truncate">{ex.name}</p>
                  <CustomBadge />
                </div>
                {ex.muscle_group && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group}
                  </p>
                )}
              </div>
              {isExisting ? (
                <span className="text-xs text-muted-foreground shrink-0">추가됨</span>
              ) : showChevron ? (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : null}
            </button>
            <div className="flex items-center gap-0.5 pr-2 shrink-0">
              {!showChevron && (
                <>
                  <button
                    className="p-2 text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => onEdit(ex)}
                    data-testid={`button-edit-custom-${ex.id}`}
                  >
                    <Settings2 className="h-4 w-4" />
                  </button>
                  <button
                    className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                    onClick={() => onDelete(ex)}
                    data-testid={`button-delete-custom-${ex.id}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </>
              )}
              {!showChevron && !isExisting && (
                <button
                  className={`pl-1 py-3.5 shrink-0 transition-colors ${
                    isSelected ? "text-primary" : "text-muted-foreground"
                  }`}
                  onClick={() => onSelectExercise(ex)}
                  data-testid={`button-toggle-exercise-${ex.id}`}
                >
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      isSelected
                        ? "border-primary bg-primary"
                        : "border-muted-foreground/30"
                    }`}
                  >
                    {isSelected && (
                      <Check className="h-3 w-3 text-primary-foreground" />
                    )}
                  </div>
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CustomBadge() {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400">
      커스텀
    </span>
  );
}

function ExerciseListView({
  exercises,
  selected,
  onClickExercise,
  onSelectExercise,
  showChevron,
  existingIds = new Set(),
}: {
  exercises: Exercise[];
  selected: Exercise[];
  onClickExercise?: (ex: Exercise) => void;
  onSelectExercise: (ex: Exercise) => void;
  showChevron: boolean;
  existingIds?: Set<string>;
}) {
  if (exercises.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
          <Dumbbell className="h-6 w-6 text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">등록된 운동이 없습니다</p>
        <p className="text-xs text-muted-foreground mt-1">
          운동목록에서 운동을 추가해주세요
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {exercises.map((ex) => {
        const isSelected = selected.some((s) => s.id === ex.id);
        const isExisting = existingIds.has(ex.id);
        return (
          <div
            key={ex.id}
            className={`flex items-center ${isExisting ? "opacity-50" : ""}`}
          >
            <button
              className="flex-1 flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50 active:bg-muted transition-colors text-left min-w-0"
              onClick={() => {
                if (isExisting) return;
                if (showChevron && onClickExercise) {
                  onClickExercise(ex);
                } else {
                  onSelectExercise(ex);
                }
              }}
              data-testid={`button-exercise-${ex.id}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-medium truncate">{ex.name}</p>
                  {ex.user_id !== "system" && ex.category === "custom" && <CustomBadge />}
                </div>
                {ex.category && ex.category !== "custom" && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {getCategoryLabel(ex.category)}
                  </p>
                )}
              </div>
              {isExisting ? (
                <span className="text-xs text-muted-foreground shrink-0">
                  추가됨
                </span>
              ) : showChevron ? (
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              ) : null}
            </button>
            {!showChevron && !isExisting && (
              <button
                className={`px-4 py-3.5 shrink-0 transition-colors ${
                  isSelected ? "text-primary" : "text-muted-foreground"
                }`}
                onClick={() => onSelectExercise(ex)}
                data-testid={`button-toggle-exercise-${ex.id}`}
              >
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                    isSelected
                      ? "border-primary bg-primary"
                      : "border-muted-foreground/30"
                  }`}
                >
                  {isSelected && (
                    <svg
                      className="w-3 h-3 text-primary-foreground"
                      viewBox="0 0 12 12"
                      fill="none"
                    >
                      <path
                        d="M2 6l3 3 5-5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SearchResultsView({
  results,
  selected,
  onSelect,
  existingIds = new Set(),
}: {
  results: Exercise[];
  selected: Exercise[];
  onSelect: (ex: Exercise) => void;
  existingIds?: Set<string>;
}) {
  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <Search className="h-8 w-8 text-muted-foreground mb-3" />
        <p className="text-sm text-muted-foreground">검색 결과가 없습니다</p>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {results.map((ex) => {
        const isSelected = selected.some((s) => s.id === ex.id);
        const isExisting = existingIds.has(ex.id);
        return (
          <button
            key={ex.id}
            className={`w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50 active:bg-muted transition-colors text-left ${isExisting ? "opacity-50" : ""}`}
            onClick={() => {
              if (!isExisting) onSelect(ex);
            }}
            data-testid={`button-search-result-${ex.id}`}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-medium truncate">{ex.name}</p>
                {ex.user_id !== "system" && ex.category === "custom" && <CustomBadge />}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                {ex.muscle_group && (
                  <span className="text-xs text-muted-foreground">
                    {MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] ||
                      ex.muscle_group}
                  </span>
                )}
                {ex.category && (
                  <span className="text-xs text-muted-foreground">
                    {getCategoryLabel(ex.category)}
                  </span>
                )}
              </div>
            </div>
            {isExisting ? (
              <span className="text-xs text-muted-foreground shrink-0">
                추가됨
              </span>
            ) : (
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${
                  isSelected
                    ? "border-primary bg-primary"
                    : "border-muted-foreground/30"
                }`}
              >
                {isSelected && (
                  <svg
                    className="w-3 h-3 text-primary-foreground"
                    viewBox="0 0 12 12"
                    fill="none"
                  >
                    <path
                      d="M2 6l3 3 5-5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
