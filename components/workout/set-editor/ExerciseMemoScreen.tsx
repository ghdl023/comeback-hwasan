"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ClipboardList, Loader2, Plus, Star, Trash2 } from "lucide-react";
import type { ExerciseMemo, Exercise, MuscleGroup, MemoBgColorKey } from "@/lib/types";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, MEMO_BG_COLORS } from "@/lib/types";
import {
  getExercises,
  getExerciseMemosByExerciseIds,
  addExerciseMemo,
  updateExerciseMemo,
  deleteExerciseMemo,
} from "@/lib/firebase/firestore";

const PAGE_SIZE = 15;

interface ExerciseMemoScreenProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  /** true: AppShell 하위 페이지 모드 (fixed 컨테이너·상단 헤더 없음) */
  isStandalone?: boolean;
}

export function ExerciseMemoScreen({
  open,
  onClose,
  userId,
  exerciseId,
  exerciseName,
  isStandalone = false,
}: ExerciseMemoScreenProps) {
  // ── 운동 데이터 ──────────────────────────────────────────────────────────────
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [loadingExercises, setLoadingExercises] = useState(false);

  // ── 필터 상태 (빈문자열 = 전체) ──────────────────────────────────────────────
  const [filterMg, setFilterMg] = useState("");
  const [filterParent, setFilterParent] = useState("");
  const [filterEx, setFilterEx] = useState("");
  const [filterStarred, setFilterStarred] = useState(false);

  // ── 메모 목록 ────────────────────────────────────────────────────────────────
  const [allMemos, setAllMemos] = useState<ExerciseMemo[]>([]);
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);
  const [loadingMemos, setLoadingMemos] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // ── 편집/추가/삭제 ───────────────────────────────────────────────────────────
  const [editing, setEditing] = useState<ExerciseMemo | null>(null);
  const [adding, setAdding] = useState(false);
  const [content, setContent] = useState("");
  const [editBgColor, setEditBgColor] = useState<MemoBgColorKey>("default");
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // ── 파생 데이터 ──────────────────────────────────────────────────────────────
  const exerciseMap = useMemo(
    () => new Map(allExercises.map((e) => [e.id, e])),
    [allExercises]
  );

  const parentsByMg = useMemo(() => {
    const map: Record<string, Exercise[]> = {};
    for (const ex of allExercises) {
      if (ex.parent_id === null && ex.muscle_group) {
        if (!map[ex.muscle_group]) map[ex.muscle_group] = [];
        map[ex.muscle_group].push(ex);
      }
    }
    return map;
  }, [allExercises]);

  const childrenByParent = useMemo(() => {
    const map: Record<string, Exercise[]> = {};
    for (const ex of allExercises) {
      if (ex.parent_id) {
        if (!map[ex.parent_id]) map[ex.parent_id] = [];
        map[ex.parent_id].push(ex);
      }
    }
    return map;
  }, [allExercises]);

  const activeMuscleGroups = useMemo(
    () => MUSCLE_GROUPS.filter((mg) => (parentsByMg[mg] || []).length > 0),
    [parentsByMg]
  );

  const parentOptions = useMemo(() => {
    if (!filterMg) return allExercises.filter((e) => e.parent_id === null);
    return parentsByMg[filterMg] || [];
  }, [filterMg, parentsByMg, allExercises]);

  const childOptions = useMemo(() => {
    if (!filterParent) {
      if (!filterMg) return [];
      const parents = parentsByMg[filterMg] || [];
      return parents.flatMap((p) => childrenByParent[p.id] || []);
    }
    return childrenByParent[filterParent] || [];
  }, [filterParent, filterMg, parentsByMg, childrenByParent]);

  const filteredExerciseIds = useMemo(() => {
    if (filterEx) return [filterEx];
    if (filterParent) return (childrenByParent[filterParent] || []).map((c) => c.id);
    if (filterMg) {
      const parents = parentsByMg[filterMg] || [];
      return parents.flatMap((p) => (childrenByParent[p.id] || []).map((c) => c.id));
    }
    return allExercises.map((e) => e.id);
  }, [filterEx, filterParent, filterMg, childrenByParent, parentsByMg, exerciseId, allExercises]);

  // ── 운동 목록 로드 & 초기 필터 설정 ─────────────────────────────────────────
  useEffect(() => {
    if (!open || !userId) return;

    const initFilters = (exercises: Exercise[]) => {
      const ex = exercises.find((e) => e.id === exerciseId);
      if (!ex) return;
      setFilterMg(ex.muscle_group || "");
      setFilterParent(ex.parent_id ?? ex.id);
      setFilterEx(exerciseId);
    };

    if (allExercises.length > 0) {
      initFilters(allExercises);
      return;
    }

    setLoadingExercises(true);
    getExercises(userId)
      .then((exercises) => {
        setAllExercises(exercises);
        initFilters(exercises);
      })
      .catch((err) => console.error("Load exercises error:", err))
      .finally(() => setLoadingExercises(false));
  }, [open, userId, exerciseId]);

  // ── 메모 로드 ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!open) return;
    if (allExercises.length === 0 && !loadingExercises) return;

    const ids = filteredExerciseIds;
    if (ids.length === 0) {
      setAllMemos([]);
      setDisplayCount(PAGE_SIZE);
      return;
    }

    setLoadingMemos(true);
    setDisplayCount(PAGE_SIZE);
    getExerciseMemosByExerciseIds(userId, ids)
      .then((memos) => setAllMemos(memos))
      .catch((err) => console.error("Load memos error:", err))
      .finally(() => setLoadingMemos(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, userId, filterMg, filterParent, filterEx, allExercises.length]);

  // ── 인피니트 스크롤 ──────────────────────────────────────────────────────────
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && displayCount < filteredMemos.length) {
          setDisplayCount((prev) => Math.min(prev + PAGE_SIZE, filteredMemos.length));
        }
      },
      { rootMargin: "100px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayCount, allMemos.length, filterStarred]);

  /** 즐겨찾기 필터 적용된 목록 */
  const filteredMemos = useMemo(
    () => (filterStarred ? allMemos.filter((m) => m.is_starred) : allMemos),
    [allMemos, filterStarred]
  );

  const displayedMemos = useMemo(
    () => filteredMemos.slice(0, displayCount),
    [filteredMemos, displayCount]
  );

  // ── 필터 핸들러 ──────────────────────────────────────────────────────────────
  const handleMgChange = (mg: string) => {
    setFilterMg(mg);
    setFilterParent("");
    setFilterEx("");
  };

  const handleParentChange = (parentId: string) => {
    setFilterParent(parentId);
    setFilterEx("");
    if (parentId) {
      const parent = exerciseMap.get(parentId);
      if (parent?.muscle_group) setFilterMg(parent.muscle_group);
    }
  };

  const handleExerciseChange = (exId: string) => {
    setFilterEx(exId);
    if (exId) {
      const ex = exerciseMap.get(exId);
      if (ex) {
        const parentId = ex.parent_id ?? ex.id;
        setFilterParent(parentId);
        const parent = exerciseMap.get(parentId);
        if (parent?.muscle_group) setFilterMg(parent.muscle_group);
      }
    }
  };

  // ── 브레드크럼 ───────────────────────────────────────────────────────────────
  const getMemoLabels = (memo: ExerciseMemo) => {
    const ex = exerciseMap.get(memo.exercise_id);
    if (!ex) return { mgLabel: "-", parentName: "-", exName: memo.exercise_id };
    const mg = ex.muscle_group as MuscleGroup | null;
    const mgLabel = mg ? (MUSCLE_GROUP_LABELS[mg] || mg) : "-";
    if (ex.parent_id) {
      const parent = exerciseMap.get(ex.parent_id);
      return { mgLabel, parentName: parent?.name || "-", exName: ex.name };
    }
    return { mgLabel, parentName: ex.name, exName: "-" };
  };

  // ── 즐겨찾기 토글 ────────────────────────────────────────────────────────────
  const handleToggleStar = async (memo: ExerciseMemo, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !memo.is_starred;
    setAllMemos((prev) =>
      prev.map((m) => (m.id === memo.id ? { ...m, is_starred: next } : m))
    );
    try {
      await updateExerciseMemo(memo.id, { is_starred: next });
    } catch (err) {
      console.error("Toggle star error:", err);
      setAllMemos((prev) =>
        prev.map((m) => (m.id === memo.id ? { ...m, is_starred: !next } : m))
      );
    }
  };

  // ── 메모 수정/추가/삭제 핸들러 ──────────────────────────────────────────────
  const handleUpdate = async () => {
    if (!editing) return;
    const trimmed = content.trim();
    setSaving(true);
    try {
      await updateExerciseMemo(editing.id, {
        content: trimmed,
        bg_color: editBgColor,
      });
      setAllMemos((prev) =>
        prev.map((m) =>
          m.id === editing.id
            ? { ...m, content: trimmed, bg_color: editBgColor, updated_at: new Date().toISOString() }
            : m
        )
      );
      setEditing(null);
      setContent("");
      setAdding(false);
    } catch (err) {
      console.error("Update exercise memo error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deleteConfirm !== id) {
      setDeleteConfirm(id);
      return;
    }
    try {
      await deleteExerciseMemo(id);
      setAllMemos((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error("Delete exercise memo error:", err);
    }
    setDeleteConfirm(null);
  };

  const handleAdd = async () => {
    const targetId = filterEx || exerciseId;
    if (!targetId) return; // 페이지 모드에서 상세운동 미선택 시 무시
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const created = await addExerciseMemo({
        user_id: userId,
        exercise_id: filterEx || exerciseId,
        content: "",
        is_starred: false,
        bg_color: "default",
        created_at: now,
        updated_at: now,
      });
      setAllMemos((prev) => [created, ...prev]);
      setEditing(created);
      setAdding(true);
      setContent("");
      setEditBgColor("default");
    } catch (err) {
      console.error("Exercise memo create error:", err);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  // ── 편집/추가 화면 ──────────────────────────────────────────────────────────
  if (adding || editing) {
    return (
      <div
        className="fixed inset-0 z-[60] bg-background flex flex-col"
        data-testid="exercise-memo-edit"
      >
        <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setEditing(null);
              setAdding(false);
              setContent("");
            }}
            data-testid="button-exercise-memo-edit-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-base font-bold">{adding ? "메모 추가" : "메모 수정"}</h1>
        </div>

        <div className="flex-1 flex flex-col px-4 py-4 overflow-hidden">
          <Textarea
            placeholder="메모를 입력하세요..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 resize-none text-sm scrollbar-hide"
            style={{ maxHeight: "70vh" }}
            data-testid="textarea-exercise-memo"
          />
        </div>

        {/* 배경색 선택 */}
        <div className="px-4 py-3 border-t shrink-0">
          <p className="text-[11px] text-muted-foreground mb-2">배경색</p>
          <div className="flex items-center gap-2.5">
            {MEMO_BG_COLORS.map(({ key, label, value }) => (
              <button
                key={key}
                title={label}
                onClick={() => setEditBgColor(key as MemoBgColorKey)}
                className="relative flex items-center justify-center"
                data-testid={`button-bg-color-${key}`}
              >
                <span
                  className="block w-7 h-7 rounded-full border-2 transition-all"
                  style={{
                    background: value || "transparent",
                    borderColor:
                      editBgColor === key ? "hsl(var(--primary))" : "hsl(var(--border))",
                    ...(key === "default" && {
                      backgroundImage:
                        "linear-gradient(135deg, #e5e7eb 25%, transparent 25%), linear-gradient(225deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(315deg, #e5e7eb 25%, #fff 25%)",
                      backgroundSize: "8px 8px",
                    }),
                  }}
                />
                {editBgColor === key && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end px-4 py-3 border-t shrink-0 safe-area-bottom">
          <Button
            size="sm"
            className="h-9 px-5"
            disabled={!content.trim() || saving}
            onClick={handleUpdate}
            data-testid="button-exercise-memo-submit"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : adding ? (
              "추가"
            ) : (
              "수정"
            )}
          </Button>
        </div>
      </div>
    );
  }

  // ── 메모 목록 화면 ──────────────────────────────────────────────────────────
  const listContent = (
    <>
      {/* 헤더 (모달 모드에서만) */}
      {!isStandalone && (
        <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              onClose();
              setDeleteConfirm(null);
            }}
            data-testid="button-exercise-memo-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-base font-bold">운동별 메모</h1>
        </div>
      )}

      {/* 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto scrollbar-hide relative">
        <div className="px-4 py-3 space-y-3">

          {/* 타이틀 + 즐겨찾기 토글 + 필터 */}
          <div className="flex items-center gap-2">
            <h2
              className="text-sm font-bold shrink-0"
              data-testid="text-exercise-memo-section"
            >
              메모 목록
            </h2>
            {/* 즐겨찾기 필터 토글 */}
            <button
              onClick={() => setFilterStarred((v) => !v)}
              className="shrink-0"
              data-testid="button-filter-starred"
            >
              <Star
                className="h-4 w-4 transition-colors"
                style={{
                  fill: filterStarred ? "#facc15" : "none",
                  color: filterStarred ? "#facc15" : "hsl(var(--muted-foreground))",
                }}
              />
            </button>

            <div className="flex gap-1.5 flex-1 min-w-0">
              {/* 대분류 */}
              <select
                value={filterMg}
                onChange={(e) => handleMgChange(e.target.value)}
                className="flex-1 min-w-0 h-7 text-[11px] rounded-md border border-input bg-background px-1 text-foreground truncate"
                data-testid="select-filter-muscle-group"
              >
                <option value="">대분류</option>
                {activeMuscleGroups.map((mg) => (
                  <option key={mg} value={mg}>
                    {MUSCLE_GROUP_LABELS[mg]}
                  </option>
                ))}
              </select>

              {/* 중분류 */}
              <select
                value={filterParent}
                onChange={(e) => handleParentChange(e.target.value)}
                className="flex-1 min-w-0 h-7 text-[11px] rounded-md border border-input bg-background px-1 text-foreground truncate"
                data-testid="select-filter-parent"
                disabled={parentOptions.length === 0}
              >
                <option value="">중분류</option>
                {parentOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              {/* 상세운동 */}
              <select
                value={filterEx}
                onChange={(e) => handleExerciseChange(e.target.value)}
                className="flex-1 min-w-0 h-7 text-[11px] rounded-md border border-input bg-background px-1 text-foreground truncate"
                data-testid="select-filter-exercise"
                disabled={childOptions.length === 0}
              >
                <option value="">상세운동</option>
                {childOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 메모 목록 */}
          {loadingExercises || loadingMemos ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : displayedMemos.length === 0 ? (
            <Card className="p-8 text-center space-y-2">
              <ClipboardList className="h-8 w-8 text-muted-foreground mx-auto" />
              <p className="text-sm text-muted-foreground">메모가 없습니다</p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-2 pb-24">
              {displayedMemos.map((m) => {
                const { mgLabel, parentName, exName } = getMemoLabels(m);
                const bgEntry = MEMO_BG_COLORS.find((c) => c.key === m.bg_color);
                const bgStyle = bgEntry?.value ? { backgroundColor: bgEntry.value } : {};

                return (
                  <Card
                    key={m.id}
                    className="h-40 p-3 flex flex-col cursor-pointer active:opacity-80 transition-opacity relative overflow-hidden"
                    style={bgStyle}
                    onClick={() => {
                      setEditing(m);
                      setContent(m.content);
                      setEditBgColor(m.bg_color ?? "default");
                    }}
                    data-testid={`card-exercise-memo-${m.id}`}
                  >
                    {/* 상단: 브레드크럼 + 즐겨찾기 */}
                    <div className="flex items-start justify-between gap-1 shrink-0">
                      <div className="flex items-center gap-1 flex-wrap min-w-0">
                        <span className="text-[10px] text-muted-foreground truncate">{mgLabel}</span>
                        <span className="text-[10px] text-muted-foreground/40">/</span>
                        <span className="text-[10px] text-muted-foreground truncate">{parentName}</span>
                        {exName !== "-" && (
                          <>
                            <span className="text-[10px] text-muted-foreground/40">/</span>
                            <span className="text-[10px] font-medium text-foreground/80 truncate">{exName}</span>
                          </>
                        )}
                      </div>
                      <button
                        className="shrink-0 ml-1"
                        onClick={(e) => handleToggleStar(m, e)}
                        data-testid={`button-star-${m.id}`}
                      >
                        <Star
                          className="h-3.5 w-3.5 transition-colors"
                          style={{
                            fill: m.is_starred ? "#facc15" : "none",
                            color: m.is_starred ? "#facc15" : "hsl(var(--muted-foreground))",
                          }}
                        />
                      </button>
                    </div>

                    {/* 중간: 메모 내용 */}
                    <p className="flex-1 text-sm whitespace-pre-wrap overflow-hidden mt-1.5 leading-snug line-clamp-3">{m.content}</p>

                    {/* 하단: 날짜 + 삭제 */}
                    <div className="flex items-center gap-1 shrink-0 mt-1">
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(m.created_at).toLocaleDateString("ko-KR", {
                          month: "2-digit",
                          day: "2-digit",
                        })}
                      </span>
                      <button
                        className={`ml-auto p-0.5 rounded transition-colors ${
                          deleteConfirm === m.id
                            ? "text-destructive"
                            : "text-muted-foreground/40 hover:text-muted-foreground"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(m.id);
                        }}
                        data-testid={`button-delete-exercise-memo-${m.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </Card>
                );
              })}

              {/* 인피니트 스크롤 sentinel */}
              <div ref={sentinelRef} className="col-span-2 h-2" />
              {displayCount < filteredMemos.length && (
                <div className="col-span-2 flex justify-center py-2">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* FAB */}
        <button
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-colors"
          onClick={handleAdd}
          data-testid="button-add-exercise-memo"
        >
          {saving ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Plus className="h-7 w-7" />
          )}
        </button>
      </div>
    </>
  );

  // 페이지 모드: flex 컨테이너만 (AppShell이 외부 래퍼 담당)
  if (isStandalone) {
    return (
      <div className="flex flex-col flex-1 overflow-hidden" data-testid="exercise-memo-screen">
        {listContent}
      </div>
    );
  }

  // 모달 모드: fixed 전체화면
  return (
    <div
      className="fixed inset-0 z-[60] bg-background flex flex-col"
      data-testid="exercise-memo-screen"
    >
      {listContent}
    </div>
  );
}
