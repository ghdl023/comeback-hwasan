"use client";

import type { Exercise, MuscleGroup } from "@/lib/types";
import { MUSCLE_GROUP_LABELS, getCategoryLabel } from "@/lib/types";
import { Search } from "lucide-react";
import { CustomBadge } from "./CustomBadge";

interface SearchResultsViewProps {
  results: Exercise[];
  selected: Exercise[];
  onSelect: (ex: Exercise) => void;
  existingIds?: Set<string>;
}

export function SearchResultsView({
  results,
  selected,
  onSelect,
  existingIds = new Set(),
}: SearchResultsViewProps) {
  if (results.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
        <Search className="h-8 w-8 text-muted-foreground mb-3" />
        <p className="text-sm text-muted-foreground">검색 결과가 없습니다</p>
      </div>
    );
  }

  return (
    <div className="divide-y">
      {results.map((ex) => {
        const isSelected = selected.some((s) => s.id === ex.id);
        const isExisting = existingIds.has(ex.id);
        return (
          <button
            key={ex.id}
            className={`w-full flex items-center gap-3 px-4 py-3.5 hover:bg-muted/50 active:bg-muted transition-colors text-left ${isExisting ? "opacity-50" : ""}`}
            onClick={() => { if (!isExisting) onSelect(ex); }}
            data-testid={`button-search-result-${ex.id}`}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="text-sm font-medium truncate">{ex.name}</p>
                {ex.user_id !== "system" && ex.category === "custom" && <CustomBadge />}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                {ex.muscle_group && (
                  <span className="text-xs text-muted-foreground">
                    {MUSCLE_GROUP_LABELS[ex.muscle_group as MuscleGroup] || ex.muscle_group}
                  </span>
                )}
                {ex.category && (
                  <span className="text-xs text-muted-foreground">
                    {getCategoryLabel(ex.category)}
                  </span>
                )}
              </div>
            </div>
            {isExisting ? (
              <span className="text-xs text-muted-foreground shrink-0">추가됨</span>
            ) : (
              <div
                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0 ${
                  isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"
                }`}
              >
                {isSelected && (
                  <svg className="w-3 h-3 text-primary-foreground" viewBox="0 0 12 12" fill="none">
                    <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
