"use client";

import { useState, useCallback } from "react";
import type { Exercise, TemplateSet, SetFieldType, MuscleGroup } from "@/lib/types";
import { SET_FIELD_LABELS, SET_FIELD_STEPS, DEFAULT_SET_FIELDS, TEMPLATE_COLORS, MUSCLE_GROUP_LABELS } from "@/lib/types";
import { addWorkoutTemplate } from "@/lib/firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
  Loader2,
  Dumbbell,
  Check,
  X,
  Edit3,
} from "lucide-react";

interface TemplateExercise {
  exercise_id: string;
  order: number;
  sets: LocalTemplateSet[];
}

interface LocalTemplateSet {
  localId: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rest_seconds: number | null;
  speed: number | null;
  duration_seconds: number | null;
  incline: number | null;
  rpe: number | null;
}

function formatRestDisplay(v: number | null): string {
  if (v === null || v === 0) return "";
  const m = Math.floor(v / 100);
  const s = v % 100;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

let _localIdCounter = 0;
function genLocalId() {
  return `tset_${++_localIdCounter}_${Date.now()}`;
}

interface TemplateCreateProps {
  userId: string;
  exercises: Exercise[];
  currentSets: { exercise_id: string; sets: TemplateSet[] }[];
  onClose: () => void;
  onCreated: () => void;
}

export function TemplateCreate({
  userId,
  exercises,
  currentSets,
  onClose,
  onCreated,
}: TemplateCreateProps) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(TEMPLATE_COLORS[0]);
  const [templateExercises, setTemplateExercises] = useState<TemplateExercise[]>(() => {
    return currentSets.map((cs, idx) => ({
      exercise_id: cs.exercise_id,
      order: idx,
      sets: cs.sets.map((s, si) => ({
        localId: genLocalId(),
        set_number: si + 1,
        weight: s.weight,
        reps: s.reps,
        rest_seconds: s.rest_seconds,
        speed: s.speed,
        duration_seconds: s.duration_seconds,
        incline: s.incline,
        rpe: s.rpe,
      })),
    }));
  });
  const [expandedExercises, setExpandedExercises] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [bulkEditExercise, setBulkEditExercise] = useState<string | null>(null);

  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));

  const toggleExpand = (exId: string) => {
    setExpandedExercises((prev) => {
      const next = new Set(prev);
      if (next.has(exId)) next.delete(exId);
      else next.add(exId);
      return next;
    });
  };

  const removeExercise = (exId: string) => {
    setTemplateExercises((prev) =>
      prev
        .filter((te) => te.exercise_id !== exId)
        .map((te, idx) => ({ ...te, order: idx }))
    );
  };

  const updateSetField = (exId: string, localId: string, field: string, value: number | null) => {
    setTemplateExercises((prev) =>
      prev.map((te) => {
        if (te.exercise_id !== exId) return te;
        return {
          ...te,
          sets: te.sets.map((s) =>
            s.localId === localId ? { ...s, [field]: value } : s
          ),
        };
      })
    );
  };

  const addSet = (exId: string) => {
    setTemplateExercises((prev) =>
      prev.map((te) => {
        if (te.exercise_id !== exId) return te;
        const lastSet = te.sets[te.sets.length - 1];
        const newSet: LocalTemplateSet = {
          localId: genLocalId(),
          set_number: te.sets.length + 1,
          weight: lastSet?.weight ?? null,
          reps: lastSet?.reps ?? null,
          rest_seconds: lastSet?.rest_seconds ?? null,
          speed: lastSet?.speed ?? null,
          duration_seconds: lastSet?.duration_seconds ?? null,
          incline: lastSet?.incline ?? null,
          rpe: lastSet?.rpe ?? null,
        };
        return { ...te, sets: [...te.sets, newSet] };
      })
    );
  };

  const removeSet = (exId: string, localId: string) => {
    setTemplateExercises((prev) =>
      prev.map((te) => {
        if (te.exercise_id !== exId) return te;
        const filtered = te.sets.filter((s) => s.localId !== localId);
        return {
          ...te,
          sets: filtered.map((s, i) => ({ ...s, set_number: i + 1 })),
        };
      })
    );
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    if (templateExercises.length === 0) return;
    setSaving(true);
    try {
      await addWorkoutTemplate({
        user_id: userId,
        name: name.trim(),
        color,
        exercises: templateExercises.map((te) => ({
          exercise_id: te.exercise_id,
          order: te.order,
          sets: te.sets.map((s) => ({
            exercise_id: te.exercise_id,
            set_number: s.set_number,
            weight: s.weight,
            reps: s.reps,
            rest_seconds: s.rest_seconds,
            speed: s.speed,
            duration_seconds: s.duration_seconds,
            incline: s.incline,
            rpe: s.rpe,
          })),
        })),
      });
      onCreated();
    } catch (err) {
      console.error("Template create error:", err);
    } finally {
      setSaving(false);
    }
  };

  const getActiveFields = (exId: string): SetFieldType[] => {
    const ex = exerciseMap.get(exId);
    return ex?.set_fields || [...DEFAULT_SET_FIELDS];
  };

  return (
    <div className="fixed inset-0 z-[55] bg-background flex flex-col" data-testid="template-create-screen">
      <div className="flex items-center gap-3 px-4 py-3 border-b shrink-0">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose} data-testid="button-template-back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-lg font-bold flex-1">템플릿 생성</h1>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <div className="px-4 py-4 space-y-4">
          <Input
            className="h-12 text-lg font-medium"
            placeholder="템플릿 이름을 입력하세요."
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="input-template-name"
          />

          <div>
            <span className="text-xs font-medium text-muted-foreground mb-2 block">템플릿 색상</span>
            <div className="flex flex-wrap gap-2">
              {TEMPLATE_COLORS.map((c) => (
                <button
                  key={c}
                  className={`w-8 h-8 rounded-full transition-all flex items-center justify-center ${
                    color === c ? "ring-2 ring-offset-2 ring-primary scale-110" : ""
                  }`}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  data-testid={`color-${c}`}
                >
                  {color === c && <Check className="h-4 w-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <span className="text-xs font-medium text-muted-foreground">운동 목록 ({templateExercises.length})</span>
            {templateExercises.map((te) => {
              const ex = exerciseMap.get(te.exercise_id);
              const isExpanded = expandedExercises.has(te.exercise_id);
              const activeFields = getActiveFields(te.exercise_id);

              return (
                <Card key={te.exercise_id} className="overflow-hidden" data-testid={`template-exercise-${te.exercise_id}`}>
                  <div className="px-3 py-2.5 flex items-center gap-2">
                    <div className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0 bg-primary/10">
                      <Dumbbell className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{ex?.name || "알 수 없는 운동"}</p>
                      {ex?.muscle_group && (
                        <Badge variant="outline" className="text-[9px] h-4 px-1.5 mt-0.5">
                          {MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group}
                        </Badge>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{te.sets.length}세트</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground"
                      onClick={() => setBulkEditExercise(te.exercise_id)}
                      data-testid={`button-template-bulk-${te.exercise_id}`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-destructive"
                      onClick={() => removeExercise(te.exercise_id)}
                      data-testid={`button-template-delete-exercise-${te.exercise_id}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 shrink-0 text-muted-foreground"
                      onClick={() => toggleExpand(te.exercise_id)}
                      data-testid={`button-template-expand-${te.exercise_id}`}
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="border-t bg-muted/20">
                      <div className="px-3 py-1.5">
                        <div className="grid gap-0 text-[10px] font-medium text-muted-foreground uppercase tracking-wider pb-1" style={{ gridTemplateColumns: `2rem ${activeFields.map(() => "1fr").join(" ")} 2rem` }}>
                          <span>#</span>
                          {activeFields.map((f) => (
                            <span key={f}>{SET_FIELD_LABELS[f].split(" ")[0]}</span>
                          ))}
                          <span></span>
                        </div>
                        {te.sets.map((s) => (
                          <div
                            key={s.localId}
                            className="grid gap-1 py-1 border-t border-muted/30 items-center"
                            style={{ gridTemplateColumns: `2rem ${activeFields.map(() => "1fr").join(" ")} 2rem` }}
                            data-testid={`template-set-row-${s.localId}`}
                          >
                            <span className="text-xs text-muted-foreground font-mono">{s.set_number}</span>
                            {activeFields.map((field) => {
                              const isTime = field === "rest_seconds" || field === "duration_seconds";
                              return (
                                <Input
                                  key={field}
                                  type={isTime ? "text" : "number"}
                                  inputMode="numeric"
                                  className="h-7 text-xs text-center px-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  placeholder="-"
                                  value={isTime ? formatRestDisplay(s[field]) : (s[field] ?? "")}
                                  onChange={(e) => {
                                    if (isTime) {
                                      const raw = e.target.value.replace(/\D/g, "");
                                      updateSetField(te.exercise_id, s.localId, field, raw === "" ? null : Number(raw));
                                    } else {
                                      const v = e.target.value;
                                      updateSetField(te.exercise_id, s.localId, field, v === "" ? null : Number(v));
                                    }
                                  }}
                                />
                              );
                            })}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive"
                              onClick={() => removeSet(te.exercise_id, s.localId)}
                              data-testid={`button-template-delete-set-${s.localId}`}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                      <div className="px-3 py-2 border-t border-muted/30">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full h-7 text-xs gap-1"
                          onClick={() => addSet(te.exercise_id)}
                          data-testid={`button-template-add-set-${te.exercise_id}`}
                        >
                          <Plus className="h-3 w-3" /> 세트 추가
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}

            {templateExercises.length === 0 && (
              <Card className="p-8 text-center">
                <Dumbbell className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">등록된 운동이 없습니다</p>
              </Card>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t shrink-0 safe-area-bottom">
        <Button
          className="w-full h-11 text-sm font-bold gap-2"
          disabled={!name.trim() || templateExercises.length === 0 || saving}
          onClick={handleCreate}
          data-testid="button-create-template"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          템플릿 생성
        </Button>
      </div>

      {bulkEditExercise && (
        <TemplateBulkEdit
          exerciseId={bulkEditExercise}
          sets={templateExercises.find((te) => te.exercise_id === bulkEditExercise)?.sets || []}
          activeFields={getActiveFields(bulkEditExercise)}
          onApply={(updatedSets) => {
            setTemplateExercises((prev) =>
              prev.map((te) =>
                te.exercise_id === bulkEditExercise ? { ...te, sets: updatedSets } : te
              )
            );
            setBulkEditExercise(null);
          }}
          onClose={() => setBulkEditExercise(null)}
        />
      )}
    </div>
  );
}

function TemplateBulkEdit({
  exerciseId,
  sets,
  activeFields,
  onApply,
  onClose,
}: {
  exerciseId: string;
  sets: LocalTemplateSet[];
  activeFields: SetFieldType[];
  onApply: (sets: LocalTemplateSet[]) => void;
  onClose: () => void;
}) {
  const [checkedSets, setCheckedSets] = useState<Set<string>>(new Set(sets.map((s) => s.localId)));
  const [weight, setWeight] = useState<number | null>(sets[0]?.weight ?? null);
  const [reps, setReps] = useState<number | null>(sets[0]?.reps ?? null);
  const [restSeconds, setRestSeconds] = useState<number | null>(sets[0]?.rest_seconds ?? null);

  const toggleCheck = (id: string) => {
    setCheckedSets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleApply = () => {
    const updated = sets.map((s) => {
      if (!checkedSets.has(s.localId)) return s;
      const patch: Partial<LocalTemplateSet> = {};
      if (activeFields.includes("weight")) patch.weight = weight;
      if (activeFields.includes("reps")) patch.reps = reps;
      if (activeFields.includes("rest_seconds")) patch.rest_seconds = restSeconds;
      return { ...s, ...patch };
    });
    onApply(updated);
  };

  return (
    <div className="fixed inset-0 z-[65] bg-black/50 flex items-end justify-center" onClick={onClose}>
      <div
        className="bg-background rounded-t-2xl w-full max-w-md shadow-lg safe-area-bottom max-h-[70vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        data-testid="template-bulk-edit"
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="text-sm font-bold">일괄 수정</h3>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-4 pb-3 space-y-3">
          {activeFields.includes("weight") && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground w-16 shrink-0">무게</span>
              <Input
                type="number"
                className="h-9 text-center text-sm w-20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                value={weight ?? ""}
                onChange={(e) => setWeight(e.target.value === "" ? null : Number(e.target.value))}
              />
              <span className="text-xs text-muted-foreground">kg</span>
            </div>
          )}
          {activeFields.includes("reps") && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground w-16 shrink-0">횟수</span>
              <Input
                type="number"
                className="h-9 text-center text-sm w-20 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                value={reps ?? ""}
                onChange={(e) => setReps(e.target.value === "" ? null : Number(e.target.value))}
              />
              <span className="text-xs text-muted-foreground">회</span>
            </div>
          )}
          {activeFields.includes("rest_seconds") && (
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground w-16 shrink-0">휴식</span>
              <Input
                type="text"
                inputMode="numeric"
                className="h-9 text-center text-sm w-20"
                placeholder="00:00"
                value={formatRestDisplay(restSeconds)}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, "");
                  setRestSeconds(raw === "" ? null : Number(raw));
                }}
              />
            </div>
          )}
        </div>

        <div className="px-4 pb-2 max-h-[30vh] overflow-y-auto">
          <span className="text-xs text-muted-foreground mb-1 block">적용할 세트 선택</span>
          <div className="space-y-1">
            {sets.map((s) => (
              <label key={s.localId} className="flex items-center gap-2 py-1.5 px-2 rounded hover:bg-muted/30 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkedSets.has(s.localId)}
                  onChange={() => toggleCheck(s.localId)}
                  className="rounded"
                />
                <span className="text-sm">세트 {s.set_number}</span>
                <span className="text-xs text-muted-foreground">
                  {s.weight ?? "-"}kg / {s.reps ?? "-"}회
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="px-4 py-3 border-t">
          <Button className="w-full h-9 text-sm" onClick={handleApply} data-testid="button-bulk-apply">
            적용
          </Button>
        </div>
      </div>
    </div>
  );
}
