"use client";

import { useState } from "react";
import type { Exercise, SetFieldType } from "@/lib/types";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  SET_FIELD_LABELS,
} from "@/lib/types";
import { updateExercise } from "@/lib/firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { ALL_SET_FIELDS } from "@/lib/types";

interface EditCustomExerciseViewProps {
  exercise: Exercise;
  onUpdated: () => void;
}

export function EditCustomExerciseView({
  exercise,
  onUpdated,
}: EditCustomExerciseViewProps) {
  const [name, setName] = useState(exercise.name);
  const [muscleGroup, setMuscleGroup] = useState<string>(
    exercise.muscle_group || ""
  );
  const [selectedFields, setSelectedFields] = useState<SetFieldType[]>(
    exercise.set_fields?.length > 0 ? [...exercise.set_fields] : []
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleField = (field: SetFieldType) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) { setError("운동명을 입력해주세요."); return; }
    if (selectedFields.length === 0) { setError("운동방식을 하나 이상 선택해주세요."); return; }
    setError("");
    setSubmitting(true);

    try {
      await updateExercise(exercise.id, {
        name: trimmed,
        muscle_group: muscleGroup || null,
        set_fields: selectedFields,
      });
      onUpdated();
    } catch {
      setError("운동 수정에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 py-4 space-y-5">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동명</label>
        <Input
          placeholder="운동명 입력"
          value={name}
          onChange={(e) => { setName(e.target.value.slice(0, 30)); setError(""); }}
          maxLength={30}
          data-testid="input-edit-custom-exercise-name"
        />
        <p className="text-[11px] text-muted-foreground text-right">{name.length}/30</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">주요 운동부위</label>
        <select
          value={muscleGroup}
          onChange={(e) => setMuscleGroup(e.target.value)}
          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
          data-testid="select-edit-custom-muscle-group"
        >
          <option value="">선택</option>
          {MUSCLE_GROUPS.map((mg) => (
            <option key={mg} value={mg}>{MUSCLE_GROUP_LABELS[mg]}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동방식</label>
        <div className="flex flex-wrap gap-2">
          {ALL_SET_FIELDS.map((field) => {
            const active = selectedFields.includes(field);
            return (
              <button
                key={field}
                type="button"
                onClick={() => toggleField(field)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/50 text-muted-foreground border-border hover:bg-muted"
                }`}
                data-testid={`toggle-edit-set-field-${field}`}
              >
                {SET_FIELD_LABELS[field]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-500" data-testid="text-edit-custom-exercise-error">{error}</p>
      )}

      <Button
        className="w-full"
        size="lg"
        disabled={submitting}
        onClick={handleSubmit}
        data-testid="button-submit-edit-custom-exercise"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "수정하기"}
      </Button>
    </div>
  );
}
