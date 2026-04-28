"use client";

import { useCallback } from "react";
import type { WorkoutSet, Exercise } from "@/lib/types";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { SortableExerciseCard } from "./SortableExerciseCard";

interface SortableExerciseListProps {
  entries: [string, WorkoutSet[]][];
  exerciseMap: Map<string, Exercise>;
  expandedExercises: Set<string>;
  onEditExercise: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onDeleteExercise: (id: string) => void;
  onReorder: (newOrder: string[]) => void;
}

export function SortableExerciseList({
  entries,
  exerciseMap,
  expandedExercises,
  onEditExercise,
  onToggleExpand,
  onDeleteExercise,
  onReorder,
}: SortableExerciseListProps) {
  const exerciseIds = entries.map(([id]) => id);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } })
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = exerciseIds.indexOf(active.id as string);
      const newIndex = exerciseIds.indexOf(over.id as string);
      onReorder(arrayMove(exerciseIds, oldIndex, newIndex));
    },
    [exerciseIds, onReorder]
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={exerciseIds} strategy={verticalListSortingStrategy}>
        <div className="space-y-3">
          {entries.map(([exerciseId, exSets]) => (
            <SortableExerciseCard
              key={exerciseId}
              exerciseId={exerciseId}
              exSets={exSets}
              exercise={exerciseMap.get(exerciseId)}
              isExpanded={expandedExercises.has(exerciseId)}
              onEdit={() => onEditExercise(exerciseId)}
              onToggleExpand={() => onToggleExpand(exerciseId)}
              onDelete={() => onDeleteExercise(exerciseId)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
