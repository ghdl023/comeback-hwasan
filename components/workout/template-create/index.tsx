"use client";

import { useState, useRef } from "react";
import type { Exercise, SetFieldType } from "@/lib/types";
import { TEMPLATE_COLORS, DEFAULT_SET_FIELDS } from "@/lib/types";
import { addWorkoutTemplate, updateWorkoutTemplate } from "@/lib/firebase/firestore";
import type { WorkoutTemplate } from "@/lib/types";
import { ExerciseSelector } from "@/components/workout/exercise-selector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Plus, Loader2, Dumbbell, Check, Trash2 } from "lucide-react";
import type { TemplateCreateProps, TemplateExercise, LocalTemplateSet } from "@/lib/types";
import { genLocalId } from "@/lib/types";
import { TemplateBulkEdit } from "./TemplateBulkEdit";
import { TemplateExerciseCard } from "./TemplateExerciseCard";

export type { TemplateCreateProps };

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
  const [templateExercises, setTemplateExercises] = useState<TemplateExercise[]>(
    () =>
      currentSets.map((cs, idx) => ({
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
      }))
  );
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

  const updateSetField = (
    exId: string,
    localId: string,
    field: string,
    value: number | null
  ) => {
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
        const fields: SetFieldType[] = ex.set_fields || [...DEFAULT_SET_FIELDS];
        return {
          exercise_id: ex.id,
          order: startOrder + idx,
          sets: [
            {
              localId: genLocalId(),
              set_number: 1,
              weight: fields.includes("weight") ? 10 : null,
              reps: fields.includes("reps") ? 15 : null,
              rest_seconds: fields.includes("rest_seconds") ? 130 : null,
              speed: fields.includes("speed") ? 5 : null,
              duration_seconds: fields.includes("duration_seconds") ? 130 : null,
              incline: fields.includes("incline") ? 0 : null,
              rpe: null,
            },
          ],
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
    <div
      className="fixed inset-0 z-[55] bg-background flex flex-col"
      data-testid="template-create-screen"
    >
      <div className="flex items-center gap-3 px-4 py-3 border-b shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={onClose}
          data-testid="button-template-back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-lg font-bold flex-1">
          {isEditMode ? "템플릿 수정" : "템플릿 생성"}
        </h1>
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
            <span className="text-xs font-medium text-muted-foreground mb-2 block">
              템플릿 색상
            </span>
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
              <span className="text-xs font-medium text-muted-foreground">
                운동 목록 ({templateExercises.length})
              </span>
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

            {templateExercises.map((te) => (
              <TemplateExerciseCard
                key={te.exercise_id}
                te={te}
                exercise={exerciseMap.get(te.exercise_id)}
                isExpanded={expandedExercises.has(te.exercise_id)}
                activeFields={getActiveFields(te.exercise_id)}
                onToggleExpand={() => toggleExpand(te.exercise_id)}
                onBulkEdit={() => setBulkEditExercise(te.exercise_id)}
                onRemove={() => removeExercise(te.exercise_id)}
                onUpdateSetField={(localId, field, value) =>
                  updateSetField(te.exercise_id, localId, field, value)
                }
                onAddSet={() => addSet(te.exercise_id)}
                onRemoveSet={(localId) => removeSet(te.exercise_id, localId)}
              />
            ))}

            {templateExercises.length === 0 && (
              <Card className="p-8 text-center">
                <Dumbbell className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">
                  등록된 운동이 없습니다
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  운동 추가 버튼을 눌러 운동을 추가하세요
                </p>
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
              const confirmed = window.confirm(
                `'${editTemplate.name}' 템플릿을 삭제하시겠습니까?\n연결된 운동기록의 운동목록은 유지됩니다.`
              );
              if (!confirmed) return;
              setDeleting(true);
              onDelete(editTemplate.id);
            }}
            data-testid="button-delete-template"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            템플릿 삭제
          </Button>
        )}
      </div>

      {bulkEditExercise && (
        <TemplateBulkEdit
          sets={
            templateExercises.find((te) => te.exercise_id === bulkEditExercise)
              ?.sets || []
          }
          onApply={(updatedSets) => {
            setTemplateExercises((prev) =>
              prev.map((te) =>
                te.exercise_id === bulkEditExercise
                  ? { ...te, sets: updatedSets }
                  : te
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
