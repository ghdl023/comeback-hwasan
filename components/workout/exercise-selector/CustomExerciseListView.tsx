"use client";

import type { Exercise, MuscleGroup } from "@/lib/types";
import { MUSCLE_GROUP_LABELS } from "@/lib/types";
import { Dumbbell, ChevronRight, Check, Settings2, X } from "lucide-react";
import { CustomBadge } from "./CustomBadge";

interface CustomExerciseListViewProps {
  exercises: Exercise[];
  selected: Exercise[];
  onSelectExercise: (ex: Exercise) => void;
  existingIds?: Set<string>;
  onEdit: (ex: Exercise) => void;
  onDelete: (ex: Exercise) => void;
  onClickExercise?: (ex: Exercise) => void;
  showChevron: boolean;
}

export function CustomExerciseListView({
  exercises,
  selected,
  onSelectExercise,
  existingIds = new Set(),
  onEdit,
  onDelete,
  onClickExercise,
  showChevron,
}: CustomExerciseListViewProps) {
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
          <div key={ex.id} className={`flex items-center ${isExisting ? "opacity-50" : ""}`}>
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
                      isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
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
