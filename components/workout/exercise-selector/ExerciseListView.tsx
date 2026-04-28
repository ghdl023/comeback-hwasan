"use client";

import type { Exercise, MuscleGroup } from "@/lib/types";
import { MUSCLE_GROUP_LABELS, getCategoryLabel } from "@/lib/types";
import { Dumbbell, ChevronRight } from "lucide-react";
import { CustomBadge } from "./CustomBadge";

interface ExerciseListViewProps {
  exercises: Exercise[];
  selected: Exercise[];
  onClickExercise?: (ex: Exercise) => void;
  onSelectExercise: (ex: Exercise) => void;
  showChevron: boolean;
  existingIds?: Set<string>;
}

export function ExerciseListView({
  exercises,
  selected,
  onClickExercise,
  onSelectExercise,
  showChevron,
  existingIds = new Set(),
}: ExerciseListViewProps) {
  if (exercises.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center mb-3">
          <Dumbbell className="h-6 w-6 text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">등록된 운동이 없습니다</p>
        <p className="text-xs text-muted-foreground mt-1">운동목록에서 운동을 추가해주세요</p>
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
                  {ex.user_id !== "system" && ex.category === "custom" && <CustomBadge />}
                </div>
                {ex.category && ex.category !== "custom" && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {getCategoryLabel(ex.category)}
                  </p>
                )}
              </div>
              {isExisting ? (
                <span className="text-xs text-muted-foreground shrink-0">추가됨</span>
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
                    isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"
                  }`}
                >
                  {isSelected && (
                    <svg className="w-3 h-3 text-primary-foreground" viewBox="0 0 12 12" fill="none">
                      <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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
