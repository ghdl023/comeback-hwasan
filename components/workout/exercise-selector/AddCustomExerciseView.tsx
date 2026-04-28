"use client";

import { useState } from "react";
import type { Exercise, SetFieldType } from "@/lib/types";
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  SET_FIELD_LABELS,
  DEFAULT_SET_FIELDS,
} from "@/lib/types";
import {
  addExercise,
  findCustomParentByName,
} from "@/lib/firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { ALL_SET_FIELDS } from "@/lib/types";

interface AddCustomExerciseViewProps {
  userId: string;
  onCreated: (ex: Exercise) => void;
}

export function AddCustomExerciseView({
  userId,
  onCreated,
}: AddCustomExerciseViewProps) {
  const [parentName, setParentName] = useState("");
  const [detailName, setDetailName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState<string>("");
  const [selectedFields, setSelectedFields] = useState<SetFieldType[]>([
    ...DEFAULT_SET_FIELDS,
    "rpe",
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleField = (field: SetFieldType) => {
    setSelectedFields((prev) =>
      prev.includes(field) ? prev.filter((f) => f !== field) : [...prev, field]
    );
  };

  const handleSubmit = async () => {
    const trimmedParent = parentName.trim();
    const trimmedDetail = detailName.trim();
    if (!trimmedParent) { setError("운동명을 입력해주세요."); return; }
    if (!trimmedDetail) { setError("운동 상세명을 입력해주세요."); return; }
    if (selectedFields.length === 0) { setError("운동방식을 하나 이상 선택해주세요."); return; }
    setError("");
    setSubmitting(true);

    try {
      const mgValue = muscleGroup || null;
      let parentId: string | null = null;
      const existingParent = await findCustomParentByName(userId, trimmedParent);
      if (existingParent) {
        parentId = existingParent.id;
      } else {
        const newParent = await addExercise({
          user_id: userId,
          name: trimmedParent,
          category: "custom",
          muscle_group: mgValue,
          parent_id: null,
          set_fields: selectedFields,
        });
        parentId = newParent.id;
      }
      const created = await addExercise({
        user_id: userId,
        name: trimmedDetail,
        category: "custom",
        muscle_group: mgValue,
        parent_id: parentId,
        set_fields: selectedFields,
      });
      onCreated(created);
    } catch {
      setError("운동 추가에 실패했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="px-4 py-4 space-y-5">
      <div className="space-y-1.5">
        <label className="text-sm font-medium">주요 운동부위 (선택)</label>
        <select
          value={muscleGroup}
          onChange={(e) => setMuscleGroup(e.target.value)}
          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
          data-testid="select-custom-muscle-group"
        >
          <option value="">미선택</option>
          {MUSCLE_GROUPS.map((mg) => (
            <option key={mg} value={mg}>{MUSCLE_GROUP_LABELS[mg]}</option>
          ))}
        </select>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          운동부위를 선택하면 해당 부위의 운동목록에도 표시됩니다.
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동명 (중분류) *</label>
        <Input
          placeholder="예: 스쿼트"
          value={parentName}
          onChange={(e) => { setParentName(e.target.value.slice(0, 30)); setError(""); }}
          maxLength={30}
          data-testid="input-custom-exercise-name"
        />
        <p className="text-[11px] text-muted-foreground text-right">{parentName.length}/30</p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium">운동 상세명 *</label>
        <Input
          placeholder="예: 바벨 스쿼트"
          value={detailName}
          onChange={(e) => { setDetailName(e.target.value.slice(0, 30)); setError(""); }}
          maxLength={30}
          data-testid="input-custom-exercise-detail-name"
        />
        <p className="text-[11px] text-muted-foreground text-right">{detailName.length}/30</p>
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
                data-testid={`toggle-set-field-${field}`}
              >
                {SET_FIELD_LABELS[field]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-500" data-testid="text-custom-exercise-error">{error}</p>
      )}

      <Button
        className="w-full"
        size="lg"
        disabled={submitting}
        onClick={handleSubmit}
        data-testid="button-submit-custom-exercise"
      >
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "운동 추가하기"}
      </Button>
    </div>
  );
}
