"use client";

import type { Exercise, SetFieldType, MuscleGroup } from "@/lib/types";
import { SET_FIELD_LABELS, MUSCLE_GROUP_LABELS } from "@/lib/types";
import { formatRestDisplay } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ChevronUp,
  ChevronDown,
  Trash2,
  Plus,
  Dumbbell,
  X,
  Edit3,
} from "lucide-react";
import type { TemplateExercise, LocalTemplateSet } from "@/lib/types";

interface TemplateExerciseCardProps {
  te: TemplateExercise;
  exercise: Exercise | undefined;
  isExpanded: boolean;
  activeFields: SetFieldType[];
  onToggleExpand: () => void;
  onBulkEdit: () => void;
  onRemove: () => void;
  onUpdateSetField: (localId: string, field: string, value: number | null) => void;
  onAddSet: () => void;
  onRemoveSet: (localId: string) => void;
}

export function TemplateExerciseCard({
  te,
  exercise,
  isExpanded,
  activeFields,
  onToggleExpand,
  onBulkEdit,
  onRemove,
  onUpdateSetField,
  onAddSet,
  onRemoveSet,
}: TemplateExerciseCardProps) {
  return (
    <Card
      className="overflow-hidden"
      data-testid={`template-exercise-${te.exercise_id}`}
    >
      <div className="px-3 py-2.5 flex items-center gap-2">
        <div className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0 bg-primary/10">
          <Dumbbell className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {exercise?.name || "알 수 없는 운동"}
          </p>
          {exercise?.muscle_group && (
            <Badge variant="outline" className="text-[9px] h-4 px-1.5 mt-0.5">
              {MUSCLE_GROUP_LABELS[exercise.muscle_group as MuscleGroup] ||
                exercise.muscle_group}
            </Badge>
          )}
        </div>
        <span className="text-xs text-muted-foreground shrink-0">
          {te.sets.length}세트
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-muted-foreground"
          onClick={onBulkEdit}
          data-testid={`button-template-bulk-${te.exercise_id}`}
        >
          <Edit3 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-destructive"
          onClick={onRemove}
          data-testid={`button-template-delete-exercise-${te.exercise_id}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-muted-foreground"
          onClick={onToggleExpand}
          data-testid={`button-template-expand-${te.exercise_id}`}
        >
          {isExpanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </Button>
      </div>

      {isExpanded && (
        <div className="border-t bg-muted/20">
          <div className="px-3 py-1.5">
            <div
              className="grid gap-0 text-[10px] font-medium text-muted-foreground uppercase tracking-wider pb-1"
              style={{
                gridTemplateColumns: `2rem ${activeFields.map(() => "1fr").join(" ")} 2rem`,
              }}
            >
              <span>#</span>
              {activeFields.map((f) => (
                <span key={f}>{SET_FIELD_LABELS[f].split(" ")[0]}</span>
              ))}
              <span></span>
            </div>
            {te.sets.map((s: LocalTemplateSet) => (
              <div
                key={s.localId}
                className="grid gap-1 py-1 border-t border-muted/30 items-center"
                style={{
                  gridTemplateColumns: `2rem ${activeFields.map(() => "1fr").join(" ")} 2rem`,
                }}
                data-testid={`template-set-row-${s.localId}`}
              >
                <span className="text-xs text-muted-foreground font-mono">
                  {s.set_number}
                </span>
                {activeFields.map((field) => {
                  const isTime =
                    field === "rest_seconds" || field === "duration_seconds";
                  return (
                    <Input
                      key={field}
                      type={isTime ? "text" : "number"}
                      inputMode="numeric"
                      className="h-7 text-xs text-center px-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      placeholder="-"
                      value={
                        isTime
                          ? formatRestDisplay(s[field as keyof LocalTemplateSet] as number | null)
                          : (s[field as keyof LocalTemplateSet] ?? "")
                      }
                      onChange={(e) => {
                        if (isTime) {
                          const raw = e.target.value.replace(/\D/g, "");
                          onUpdateSetField(
                            s.localId,
                            field,
                            raw === "" ? null : Number(raw)
                          );
                        } else {
                          const v = e.target.value;
                          onUpdateSetField(
                            s.localId,
                            field,
                            v === "" ? null : Number(v)
                          );
                        }
                      }}
                    />
                  );
                })}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-destructive"
                  onClick={() => onRemoveSet(s.localId)}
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
              onClick={onAddSet}
              data-testid={`button-template-add-set-${te.exercise_id}`}
            >
              <Plus className="h-3 w-3" /> 세트 추가
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
