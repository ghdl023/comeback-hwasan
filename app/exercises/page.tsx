"use client";

import { useAuth } from "@/components/auth/auth-provider";
import {
  getExercises,
  addExercise,
  updateExercise,
  deleteExercise,
  getExercisesByMuscleGroup,
  findParentExerciseByName,
} from "@/lib/firebase/firestore";
import type { Exercise, MuscleGroup, SetFieldType } from "@/lib/types";
import { EXERCISE_CATEGORIES, EXERCISE_CATEGORY_LABELS, MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, SET_FIELD_LABELS, DEFAULT_SET_FIELDS, getCategoryLabel } from "@/lib/types";
import type { ExerciseCategory } from "@/lib/types";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/layout/app-shell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  Plus,
  Trash2,
  ListChecks,
  Search,
  Pencil,
  Check,
  X,
  Settings2,
} from "lucide-react";

const ALL_SET_FIELDS: SetFieldType[] = ["weight", "reps", "rest_seconds", "speed", "duration_seconds", "incline", "rpe"];

export default function ExercisesPage() {
  const { user, appUser } = useAuth();
  const router = useRouter();
  const isSuperAdmin = appUser?.role === "super_admin";

  useEffect(() => {
    if (appUser && !isSuperAdmin) {
      router.replace("/dashboard");
    }
  }, [appUser, isSuperAdmin, router]);

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterMuscle, setFilterMuscle] = useState("all");

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [detailName, setDetailName] = useState("");
  const [category, setCategory] = useState<ExerciseCategory>("system");
  const [muscleGroup, setMuscleGroup] = useState("");
  const [parentExercises, setParentExercises] = useState<Exercise[]>([]);
  const [selectedParentId, setSelectedParentId] = useState<string>("");
  const [newSetFields, setNewSetFields] = useState<SetFieldType[]>([...DEFAULT_SET_FIELDS, "rpe"]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editMuscle, setEditMuscle] = useState("");
  const [editSetFields, setEditSetFields] = useState<SetFieldType[]>([]);
  const [updating, setUpdating] = useState(false);

  const [setFieldsEditId, setSetFieldsEditId] = useState<string | null>(null);

  const fetchExercises = useCallback(async () => {
    if (!user) return;
    try {
      const data = await getExercises(user.uid);
      setExercises(data);
    } catch (err) {
      console.error("Exercises fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchExercises();
  }, [fetchExercises]);

  const loadParentExercises = useCallback(async (mg: string) => {
    if (!user || !mg) {
      setParentExercises([]);
      return;
    }
    try {
      const exs = await getExercisesByMuscleGroup(user.uid, mg);
      const systemParents = exs.filter(e => e.user_id === "system" && (!e.category || e.category === "system"));
      setParentExercises(systemParents);
    } catch {
      setParentExercises([]);
    }
  }, [user]);

  const handleMuscleGroupChange = (mg: string) => {
    setMuscleGroup(mg);
    setSelectedParentId("");
    setName("");
    if (category === "system" && mg) {
      loadParentExercises(mg);
    } else {
      setParentExercises([]);
    }
  };

  const handleAdd = async () => {
    if (!user) return;
    const isSystem = category === "system";
    const userId = isSystem ? "system" : user.uid;

    if (isSystem) {
      if (!muscleGroup) {
        setError("운동 부위를 선택해주세요.");
        return;
      }
      if (!name.trim()) {
        setError("운동명을 입력해주세요.");
        return;
      }
      if (!detailName.trim()) {
        setError("운동 상세명을 입력해주세요.");
        return;
      }
    } else {
      if (!name.trim()) {
        setError("운동 이름을 입력해주세요.");
        return;
      }
    }

    if (newSetFields.length === 0) {
      setError("세트 항목을 1개 이상 선택해주세요.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const addedExercises: Exercise[] = [];

      if (isSystem) {
        let parentId = selectedParentId;
        if (!parentId) {
          const existingParent = await findParentExerciseByName(userId, name.trim(), muscleGroup);
          if (existingParent) {
            parentId = existingParent.id;
          } else {
            const parentData = await addExercise({
              user_id: userId,
              name: name.trim(),
              category: "system",
              muscle_group: muscleGroup || null,
              parent_id: null,
              set_fields: newSetFields,
            });
            parentId = parentData.id;
            addedExercises.push(parentData);
          }
        }
        const childData = await addExercise({
          user_id: userId,
          name: detailName.trim(),
          category: "system",
          muscle_group: muscleGroup || null,
          parent_id: parentId,
          set_fields: newSetFields,
        });
        addedExercises.push(childData);
      } else {
        const data = await addExercise({
          user_id: userId,
          name: name.trim(),
          category,
          muscle_group: muscleGroup || null,
          parent_id: null,
          set_fields: newSetFields,
        });
        addedExercises.push(data);
      }

      setExercises((prev) =>
        [...prev, ...addedExercises].sort((a, b) => a.name.localeCompare(b.name))
      );
      setName("");
      setDetailName("");
      setCategory("system");
      setMuscleGroup("");
      setSelectedParentId("");
      setParentExercises([]);
      setNewSetFields([...DEFAULT_SET_FIELDS, "rpe"]);
      setShowForm(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "운동 추가에 실패했습니다");
    }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("이 운동을 삭제하시겠습니까?")) return;
    await deleteExercise(id);
    setExercises((prev) => prev.filter((e) => e.id !== id));
  };

  const startEdit = (ex: Exercise) => {
    setEditingId(ex.id);
    setEditName(ex.name);
    setEditCategory(ex.category || "system");
    setEditMuscle(ex.muscle_group || "");
    setEditSetFields(ex.set_fields?.length > 0 ? [...ex.set_fields] : [...DEFAULT_SET_FIELDS]);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditCategory("");
    setEditMuscle("");
    setEditSetFields([]);
  };

  const saveEdit = async () => {
    if (!editName.trim() || !editingId) return;
    if (editSetFields.length === 0) {
      setError("세트 항목을 1개 이상 선택해주세요.");
      return;
    }
    setUpdating(true);
    try {
      const data = await updateExercise(editingId, {
        name: editName.trim(),
        category: editCategory,
        muscle_group: editMuscle || null,
        set_fields: editSetFields,
      });
      setExercises((prev) =>
        prev
          .map((e) => (e.id === editingId ? data : e))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      cancelEdit();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "수정에 실패했습니다");
    }
    setUpdating(false);
  };

  const handleSetFieldsQuickSave = async (exId: string, fields: SetFieldType[]) => {
    if (fields.length === 0) return;
    try {
      const data = await updateExercise(exId, { set_fields: fields });
      setExercises((prev) => prev.map((e) => (e.id === exId ? data : e)));
      setSetFieldsEditId(null);
    } catch (err) {
      console.error("Set fields update error:", err);
    }
  };

  const toggleSetField = (fields: SetFieldType[], field: SetFieldType): SetFieldType[] => {
    if (fields.includes(field)) {
      return fields.filter((f) => f !== field);
    }
    return [...fields, field];
  };

  const filtered = exercises.filter((ex) => {
    const matchSearch = ex.name
      .toLowerCase()
      .includes(search.toLowerCase());
    const matchCategory =
      filterCategory === "all" || 
      (filterCategory === "system" ? (!ex.category || ex.category === "system") : ex.category === filterCategory);
    let matchMuscle = filterMuscle === "all" || ex.muscle_group === filterMuscle;
    if (!matchMuscle && filterMuscle !== "all" && ex.parent_id) {
      const parent = exercises.find((p) => p.id === ex.parent_id);
      if (parent && parent.muscle_group === filterMuscle) matchMuscle = true;
    }
    return matchSearch && matchCategory && matchMuscle;
  });

  if (loading || !appUser) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSuperAdmin) {
    return null;
  }

  const SetFieldSelector = ({
    selected,
    onChange,
  }: {
    selected: SetFieldType[];
    onChange: (fields: SetFieldType[]) => void;
  }) => (
    <div className="flex flex-wrap gap-1.5">
      {ALL_SET_FIELDS.map((f) => {
        const isSelected = selected.includes(f);
        return (
          <button
            key={f}
            type="button"
            className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
              isSelected
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border text-muted-foreground hover:bg-muted/50"
            }`}
            onClick={() => onChange(toggleSetField(selected, f))}
            data-testid={`toggle-field-${f}`}
          >
            {SET_FIELD_LABELS[f]}
          </button>
        );
      })}
    </div>
  );

  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-1.5">
          <ListChecks className="h-4.5 w-4.5 text-primary" />
          <span className="text-sm font-bold">운동 목록</span>
        </div>
      }
    >
    <div className="mx-auto max-w-lg md:max-w-4xl px-4 py-4 md:py-8 space-y-4 md:space-y-6 pb-8 overflow-y-auto flex-1">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground text-xs md:text-sm" data-testid="text-exercises-title">
          총 {exercises.length}개 운동 (필터: {filtered.length}개)
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm" data-testid="text-error">
          {error}
        </div>
      )}

      {showForm && (
        <Card className="p-4 space-y-3 border-dashed border-2">
          <p className="text-sm font-medium">새 운동 추가</p>
          <div className="space-y-3">
            <div className={`grid ${category === "system" ? "grid-cols-2" : "grid-cols-1"} gap-3`}>
              <div className="space-y-1.5">
                <Label className="text-xs">카테고리 *</Label>
                <Select value={category} onValueChange={(v) => { setCategory(v as ExerciseCategory); if (v !== "system") { setMuscleGroup(""); setParentExercises([]); setSelectedParentId(""); setName(""); setDetailName(""); } }}>
                  <SelectTrigger className="h-9" data-testid="select-exercise-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXERCISE_CATEGORIES.filter(c => c !== "custom").map((c) => (
                      <SelectItem key={c} value={c}>
                        {EXERCISE_CATEGORY_LABELS[c]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {category === "system" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">운동 부위 *</Label>
                  <Select value={muscleGroup} onValueChange={handleMuscleGroupChange}>
                    <SelectTrigger className="h-9" data-testid="select-exercise-muscle">
                      <SelectValue placeholder="선택..." />
                    </SelectTrigger>
                    <SelectContent>
                      {MUSCLE_GROUPS.map((m) => (
                        <SelectItem key={m} value={m}>
                          {MUSCLE_GROUP_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            {category === "system" && muscleGroup && (
              <div className="space-y-1.5">
                <Label className="text-xs">운동명 (중분류) *</Label>
                {parentExercises.length > 0 ? (
                  <div className="space-y-2">
                    <Select value={selectedParentId || "__new__"} onValueChange={(v) => { if (v === "__new__") { setSelectedParentId(""); setName(""); } else { setSelectedParentId(v); const found = parentExercises.find(e => e.id === v); if (found) setName(found.name); } }}>
                      <SelectTrigger className="h-9" data-testid="select-parent-exercise">
                        <SelectValue placeholder="기존 운동명 선택 또는 새로 입력" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__new__">+ 새 운동명 직접 입력</SelectItem>
                        {parentExercises.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!selectedParentId && (
                      <Input
                        placeholder="예: 벤치프레스"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="h-9"
                        data-testid="input-exercise-name"
                      />
                    )}
                  </div>
                ) : (
                  <Input
                    placeholder="예: 벤치프레스"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-9"
                    data-testid="input-exercise-name"
                  />
                )}
              </div>
            )}
            {category === "system" && muscleGroup && (
              <div className="space-y-1.5">
                <Label className="text-xs">운동 상세명 *</Label>
                <Input
                  placeholder="예: 바벨 벤치프레스"
                  value={detailName}
                  onChange={(e) => setDetailName(e.target.value)}
                  className="h-9"
                  data-testid="input-exercise-detail-name"
                />
              </div>
            )}
            {category !== "system" && (
              <div className="space-y-1.5">
                <Label className="text-xs">이름 *</Label>
                <Input
                  placeholder="예: 러닝"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9"
                  data-testid="input-exercise-name"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label className="text-xs">세트 설정 항목</Label>
              <SetFieldSelector selected={newSetFields} onChange={setNewSetFields} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="h-8"
              onClick={handleAdd}
              disabled={saving || (category === "system" ? (!name.trim() || !detailName.trim()) : !name.trim())}
              data-testid="button-save-exercise"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              저장
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8"
              onClick={() => setShowForm(false)}
            >
              취소
            </Button>
          </div>
        </Card>
      )}

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="운동 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9 text-sm"
            data-testid="input-search-exercises"
          />
        </div>
        <Select value={filterCategory} onValueChange={setFilterCategory}>
          <SelectTrigger className="w-[100px] h-9 text-sm" data-testid="select-filter-category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체</SelectItem>
            {EXERCISE_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {EXERCISE_CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterMuscle} onValueChange={setFilterMuscle}>
          <SelectTrigger className="w-[90px] h-9 text-sm" data-testid="select-filter-muscle">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 부위</SelectItem>
            {MUSCLE_GROUPS.map((m) => (
              <SelectItem key={m} value={m}>
                {MUSCLE_GROUP_LABELS[m]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <Card className="p-10 md:p-12 text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-muted mx-auto">
            <ListChecks className="h-7 w-7 text-muted-foreground" />
          </div>
          <div>
            <p className="font-medium text-sm">
              {exercises.length === 0
                ? "아직 등록된 운동이 없습니다"
                : "검색 결과가 없습니다"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {exercises.length === 0
                ? "운동을 추가하여 나만의 라이브러리를 만들어보세요."
                : "검색어나 필터를 변경해보세요."}
            </p>
          </div>
        </Card>
      ) : (
        <div className="space-y-1.5">
          {filtered.map((ex) => (
            <Card key={ex.id} className="p-3 md:p-4" data-testid={`card-exercise-${ex.id}`}>
              {editingId === ex.id ? (
                <div className="space-y-3">
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-9"
                    data-testid="input-edit-name"
                  />
                  <div className={`grid ${editCategory === "system" ? "grid-cols-2" : "grid-cols-1"} gap-2`}>
                    <Select value={editCategory} onValueChange={(v) => { setEditCategory(v); if (v !== "system") setEditMuscle(""); }}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {EXERCISE_CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {EXERCISE_CATEGORY_LABELS[c]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {editCategory === "system" && (
                      <Select value={editMuscle || "none"} onValueChange={(v) => setEditMuscle(v === "none" ? "" : v)}>
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="부위" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">없음</SelectItem>
                          {MUSCLE_GROUPS.map((m) => (
                            <SelectItem key={m} value={m}>
                              {MUSCLE_GROUP_LABELS[m]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">세트 설정 항목</Label>
                    <SetFieldSelector selected={editSetFields} onChange={setEditSetFields} />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="h-8"
                      onClick={saveEdit}
                      disabled={updating}
                      data-testid="button-save-edit"
                    >
                      {updating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      저장
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8"
                      onClick={cancelEdit}
                      data-testid="button-cancel-edit"
                    >
                      <X className="h-3.5 w-3.5" />
                      취소
                    </Button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <p className="text-sm font-medium">{ex.name}</p>
                      <Badge variant="secondary" className="text-[10px] h-5">
                        {getCategoryLabel(ex.category)}
                      </Badge>
                      {ex.muscle_group && (
                        <Badge variant="outline" className="text-[10px] h-5">
                          {MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => setSetFieldsEditId(setFieldsEditId === ex.id ? null : ex.id)}
                        data-testid={`button-setfields-${ex.id}`}
                      >
                        <Settings2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => startEdit(ex)}
                        data-testid={`button-edit-${ex.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleDelete(ex.id)}
                        data-testid={`button-delete-${ex.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {(ex.set_fields || DEFAULT_SET_FIELDS).map((f) => (
                      <span key={f} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        {SET_FIELD_LABELS[f]}
                      </span>
                    ))}
                  </div>
                  {setFieldsEditId === ex.id && (
                    <div className="mt-3 pt-3 border-t space-y-2">
                      <Label className="text-xs text-muted-foreground">세트 설정 항목 변경</Label>
                      <SetFieldSelector
                        selected={ex.set_fields || [...DEFAULT_SET_FIELDS]}
                        onChange={(fields) => handleSetFieldsQuickSave(ex.id, fields)}
                      />
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
      <button
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-colors"
        onClick={() => setShowForm(!showForm)}
        data-testid="button-add-exercise"
      >
        <Plus className="h-7 w-7" />
      </button>
    </AppShell>
  );
}
