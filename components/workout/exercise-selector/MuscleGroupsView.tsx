"use client";

import type { MuscleGroup, ExerciseCategory } from "@/lib/types";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUP_ICONS,
  EXERCISE_CATEGORIES,
  EXERCISE_CATEGORY_LABELS,
} from "@/lib/types";
import {
  Settings2,
  UserPlus,
  HeartPulse,
  PersonStanding,
  StretchHorizontal,
} from "lucide-react";

const CATEGORY_ICONS: Record<ExerciseCategory, React.ReactNode> = {
  system: <Settings2 className="h-6 w-6 text-blue-500" />,
  custom: <UserPlus className="h-6 w-6 text-violet-500" />,
  cardio: <HeartPulse className="h-6 w-6 text-red-500" />,
  fullbody: <PersonStanding className="h-6 w-6 text-green-500" />,
  stretching: <StretchHorizontal className="h-6 w-6 text-amber-500" />,
};

interface MuscleGroupsViewProps {
  counts: Record<string, number>;
  categoryCounts: Record<string, number>;
  onSelect: (mg: MuscleGroup) => void;
  onSelectCategory: (cat: ExerciseCategory) => void;
}

export function MuscleGroupsView({
  counts,
  categoryCounts,
  onSelect,
  onSelectCategory,
}: MuscleGroupsViewProps) {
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
