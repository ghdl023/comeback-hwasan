"use client";

import { Button } from "@/components/ui/button";
import { X, Check, Circle } from "lucide-react";
import type { DayExerciseInfo } from "@/lib/types";

interface ExerciseListPopupProps {
  open: boolean;
  onClose: () => void;
  dayExercises: DayExerciseInfo[];
  currentExerciseId: string;
  onSwitchExercise: (exerciseId: string) => void;
}

export function ExerciseListPopup({
  open,
  onClose,
  dayExercises,
  currentExerciseId,
  onSwitchExercise,
}: ExerciseListPopupProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center"
      onClick={onClose}
    >
      <div
        className="bg-background rounded-t-2xl w-full max-w-md shadow-lg safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
        data-testid="exercise-list-popup"
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h3 className="text-sm font-bold">운동 목록</h3>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
            data-testid="button-close-exercise-list"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="px-2 pb-4 max-h-[50vh] overflow-y-auto">
          {dayExercises.map((de, idx) => {
            const isCurrent = de.exerciseId === currentExerciseId;
            return (
              <button
                key={de.exerciseId}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm transition-colors flex items-center gap-3 ${
                  isCurrent
                    ? "bg-primary/10 text-primary font-semibold"
                    : "hover:bg-muted/50"
                }`}
                onClick={() => {
                  if (!isCurrent) {
                    onSwitchExercise(de.exerciseId);
                    onClose();
                  }
                }}
                data-testid={`exercise-list-item-${idx}`}
              >
                {isCurrent ? (
                  <Check className="h-4 w-4 text-primary shrink-0" />
                ) : (
                  <Circle className="h-3.5 w-3.5 text-muted-foreground/30 shrink-0" />
                )}
                <span className="truncate">{de.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
