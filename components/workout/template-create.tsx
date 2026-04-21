"use client";

import { useState, useRef } from "react";
import type { Exercise, TemplateSet, SetFieldType, MuscleGroup } from "@/lib/types";
import { SET_FIELD_LABELS, DEFAULT_SET_FIELDS, TEMPLATE_COLORS, MUSCLE_GROUP_LABELS } from "@/lib/types";
import { addWorkoutTemplate, updateWorkoutTemplate } from "@/lib/firebase/firestore";
import type { WorkoutTemplate } from "@/lib/types";
import { ExerciseSelector } from "@/components/workout/exercise-selector";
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

function formatRestLabel(v: number | null): string {
  if (v === null || v === 0) return "-";
  const m = Math.floor(v / 100);
  const s = v % 100;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function mmssToSeconds(mmss: number): number {
  const m = Math.floor(mmss / 100);
  const s = mmss % 100;
  return m * 60 + s;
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
  onCreated: (template: WorkoutTemplate) => void;
  onDelete?: (templateId: string) => void;
  editTemplate?: WorkoutTemplate | null;
}

export function TemplateCreate({
  userId,
  exercises,
  currentSets,
  onClose,
  onCreated,
  onDelete,
  editTemplate,
}: TemplateCreateProps) {
  const isEditMode = !!editTemplate;
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(editTemplate?.name || "");
  const [color, setColor] = useState(editTemplate?.color || TEMPLATE_COLORS[0]);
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
  const [exerciseSelectorOpen, setExerciseSelectorOpen] = useState(false);
  const exerciseSelectorBackRef = useRef<(() => boolean) | null>(null);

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

  const handleAddExercises = (selected: Exercise[]) => {
    setExerciseSelectorOpen(false);
    const existingIds = new Set(templateExercises.map((te) => te.exercise_id));
    const newExercises = selected.filter((ex) => !existingIds.has(ex.id));
    if (newExercises.length === 0) return;

    setTemplateExercises((prev) => {
      const startOrder = prev.length;
      const additions: TemplateExercise[] = newExercises.map((ex, idx) => {
        const fields = ex.set_fields || [...DEFAULT_SET_FIELDS];
        return {
          exercise_id: ex.id,
          order: startOrder + idx,
          sets: [{
            localId: genLocalId(),
            set_number: 1,
            weight: fields.includes("weight") ? 10 : null,
            reps: fields.includes("reps") ? 15 : null,
            rest_seconds: fields.includes("rest_seconds") ? 130 : null,
            speed: fields.includes("speed") ? 5 : null,
            duration_seconds: fields.includes("duration_seconds") ? 130 : null,
            incline: fields.includes("incline") ? 0 : null,
            rpe: null,
          }],
        };
      });
      return [...prev, ...additions];
    });
  };

  const handleCreate = async () => {
    if (!name.trim()) return;
    if (templateExercises.length === 0) return;
    setSaving(true);
    try {
      const exercisesData = templateExercises.map((te) => ({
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
      }));
      if (isEditMode && editTemplate) {
        await updateWorkoutTemplate(editTemplate.id, {
          name: name.trim(),
          color,
          exercises: exercisesData,
        });
        onCreated({
          ...editTemplate,
          name: name.trim(),
          color,
          exercises: exercisesData,
          updated_at: new Date().toISOString(),
        });
      } else {
        const created = await addWorkoutTemplate({
          user_id: userId,
          name: name.trim(),
          color,
          exercises: exercisesData,
        });
        onCreated(created);
      }
    } catch (err) {
      console.error("Template save error:", err);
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
        <h1 className="text-lg font-bold flex-1">{isEditMode ? "템플릿 수정" : "템플릿 생성"}</h1>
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
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">운동 목록 ({templateExercises.length})</span>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={() => setExerciseSelectorOpen(true)}
                data-testid="button-template-add-exercise"
              >
                <Plus className="h-3.5 w-3.5" /> 운동 추가
              </Button>
            </div>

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
                <p className="text-xs text-muted-foreground mt-1">운동 추가 버튼을 눌러 운동을 추가하세요</p>
              </Card>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t shrink-0 safe-area-bottom space-y-2">
        <Button
          className="w-full h-11 text-sm font-bold gap-2"
          disabled={!name.trim() || templateExercises.length === 0 || saving || deleting}
          onClick={handleCreate}
          data-testid="button-create-template"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isEditMode ? "템플릿 저장" : "템플릿 생성"}
        </Button>
        {isEditMode && onDelete && editTemplate && (
          <Button
            variant="outline"
            className="w-full h-11 text-sm font-bold gap-2 text-red-500 border-red-200 hover:bg-red-50 hover:text-red-600"
            disabled={saving || deleting}
            onClick={() => {
              const confirmed = window.confirm(`'${editTemplate.name}' 템플릿을 삭제하시겠습니까?\n연결된 운동기록의 운동목록은 유지됩니다.`);
              if (!confirmed) return;
              setDeleting(true);
              onDelete(editTemplate.id);
            }}
            data-testid="button-delete-template"
          >
            {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            템플릿 삭제
          </Button>
        )}
      </div>

      {bulkEditExercise && (
        <TemplateBulkEdit
          sets={templateExercises.find((te) => te.exercise_id === bulkEditExercise)?.sets || []}
          onApply={(updatedSets) => {
            setTemplateExercises((prev) =>
              prev.map((te) =>
                te.exercise_id === bulkEditExercise ? { ...te, sets: updatedSets } : te
              )
            );
            setBulkEditExercise(null);
          }}
          onCancel={() => setBulkEditExercise(null)}
        />
      )}

      <ExerciseSelector
        open={exerciseSelectorOpen}
        onClose={() => setExerciseSelectorOpen(false)}
        onSelect={handleAddExercises}
        onBackRef={exerciseSelectorBackRef}
      />
    </div>
  );
}

function TemplateBulkEdit({
  sets,
  onApply,
  onCancel,
}: {
  sets: LocalTemplateSet[];
  onApply: (sets: LocalTemplateSet[]) => void;
  onCancel: () => void;
}) {
  const [localSets, setLocalSets] = useState<LocalTemplateSet[]>([...sets]);
  const [checked, setChecked] = useState<Set<number>>(new Set(sets.map((_, i) => i)));
  const [field, setField] = useState<"weight" | "reps" | "rest_seconds">("weight");
  const [inputValue, setInputValue] = useState("");

  const toggleCheck = (idx: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const applyAction = (action: "set" | "decrease" | "increase") => {
    const raw = field === "rest_seconds" ? inputValue.replace(/\D/g, "") : inputValue;
    const val = Number(raw);
    if (isNaN(val)) return;
    setLocalSets((prev) =>
      prev.map((s, i) => {
        if (!checked.has(i)) return s;
        const current = s[field] ?? 0;
        let newVal: number;
        if (field === "rest_seconds") {
          const currentSec = mmssToSeconds(current);
          const deltaSec = mmssToSeconds(val);
          let newSec: number;
          if (action === "set") newSec = deltaSec;
          else if (action === "increase") newSec = currentSec + deltaSec;
          else newSec = Math.max(0, currentSec - deltaSec);
          const m = Math.floor(newSec / 60);
          const sec = newSec % 60;
          newVal = m * 100 + sec;
        } else {
          if (action === "set") newVal = val;
          else if (action === "increase") newVal = current + val;
          else newVal = Math.max(0, current - val);
        }
        return { ...s, [field]: newVal };
      })
    );
  };

  const fieldLabel = field === "weight" ? "무게" : field === "reps" ? "횟수" : "휴식";
  const isRestField = field === "rest_seconds";

  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center" onClick={onCancel}>
      <div
        className="w-full max-w-lg bg-background rounded-t-2xl flex flex-col max-h-[85dvh] safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
        data-testid="template-bulk-edit"
      >
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h3 className="text-base font-bold">일괄수정</h3>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onCancel}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {localSets.map((s, idx) => (
            <div key={s.localId} className="flex items-center gap-3 py-2 border-b border-muted/30" data-testid={`bulk-set-${idx}`}>
              <button
                className={`w-6 h-6 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                  checked.has(idx) ? "bg-primary border-primary" : "border-muted-foreground/30"
                }`}
                onClick={() => toggleCheck(idx)}
              >
                {checked.has(idx) && <Check className="h-3.5 w-3.5 text-primary-foreground" />}
              </button>
              <span className="text-sm font-bold text-muted-foreground w-6">{s.set_number}</span>
              <span className="text-sm flex-1">
                {s.weight ?? "-"}kg · {s.reps ?? "-"}회 · {formatRestLabel(s.rest_seconds)}
              </span>
            </div>
          ))}
        </div>

        <div className="px-4 py-3 border-t space-y-3">
          <div className="flex items-center gap-2">
            {(["weight", "reps", "rest_seconds"] as const).map((f) => {
              const l = f === "weight" ? "무게" : f === "reps" ? "횟수" : "휴식";
              return (
                <button
                  key={f}
                  className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                    field === f ? "bg-primary text-primary-foreground border-primary" : "border-border"
                  }`}
                  onClick={() => { setField(f); setInputValue(""); }}
                  data-testid={`radio-field-${f}`}
                >
                  {l}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground shrink-0">{fieldLabel}</span>
            <div className="flex-1 flex items-center justify-end gap-2">
              {isRestField ? (
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="00:00"
                  className="h-9 text-sm w-20 shrink-0 text-center"
                  value={inputValue ? formatRestDisplay(Number(inputValue.replace(/\D/g, ""))) : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, "");
                    setInputValue(raw);
                  }}
                  data-testid="input-bulk-value"
                />
              ) : (
                <Input
                  type="number"
                  placeholder="값"
                  className="h-9 text-sm w-20 shrink-0 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  data-testid="input-bulk-value"
                />
              )}
              <Button variant="outline" size="sm" className="h-9 text-sm px-3" onClick={() => applyAction("set")} data-testid="button-bulk-set">
                지정
              </Button>
              <Button size="sm" className="h-9 text-sm px-3 bg-blue-500 text-white hover:bg-blue-600 border-0" variant="outline" onClick={() => applyAction("decrease")} data-testid="button-bulk-decrease">
                -
              </Button>
              <Button size="sm" className="h-9 text-sm px-3 bg-blue-500 text-white hover:bg-blue-600 border-0" variant="outline" onClick={() => applyAction("increase")} data-testid="button-bulk-increase">
                +
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button variant="outline" className="flex-1 h-10 text-sm" onClick={onCancel} data-testid="button-bulk-cancel">
              취소
            </Button>
            <Button
              className="flex-1 h-10 text-sm"
              onClick={() => onApply(localSets)}
              data-testid="button-bulk-save"
            >
              저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
