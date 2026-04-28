"use client";

import { Button } from "@/components/ui/button";
import { Check, ChevronDown, ChevronUp, Trash2, Circle, Pause } from "lucide-react";
import type { SetFieldType } from "@/lib/types";
import { SET_FIELD_LABELS, SET_FIELD_STEPS } from "@/lib/types";
import type { LocalSet } from "@/lib/types";
import { formatRestLabel } from "@/lib/utils";
import { SetFieldRow } from "./fields/SetFieldRow";
import { WeightFieldRow } from "./fields/WeightFieldRow";
import { RestFieldRow } from "./fields/RestFieldRow";
import { RpeFieldRow } from "./fields/RpeFieldRow";

interface SetRowProps {
  set: LocalSet;
  idx: number;
  isExpanded: boolean;
  isDeleteReady: boolean;
  status: "pending" | "resting" | "done";
  activeSetFields: SetFieldType[];
  onToggleExpand: () => void;
  onDelete: () => void;
  onStatusClick: () => void;
  onFieldChange: (field: SetFieldType, value: number | null) => void;
  onFieldAdjust: (field: SetFieldType, delta: number) => void;
  onWeightUnitToggle: () => void;
  onRpeChange: (v: number | null) => void;
}

export function SetRow({
  set: s,
  idx,
  isExpanded,
  isDeleteReady,
  status,
  activeSetFields,
  onToggleExpand,
  onDelete,
  onStatusClick,
  onFieldChange,
  onFieldAdjust,
  onWeightUnitToggle,
  onRpeChange,
}: SetRowProps) {
  const isDisabled = status === "done" || status === "resting";

  return (
    <div
      className={`border rounded-lg overflow-hidden transition-colors ${isDisabled ? "bg-muted/40" : ""}`}
      data-testid={`set-row-${idx}`}
    >
      {/* 세트 요약 행 */}
      <div className="flex items-center gap-2 px-3 py-3">
        <button
          className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
            status === "done"
              ? "bg-emerald-500 border-emerald-500"
              : status === "resting"
              ? "bg-amber-500 border-amber-500"
              : "border-muted-foreground/30"
          }`}
          onClick={onStatusClick}
          data-testid={`button-complete-${idx}`}
        >
          {status === "done" && <Check className="h-3.5 w-3.5 text-white" />}
          {status === "resting" && <Pause className="h-3.5 w-3.5 text-white" />}
          {status === "pending" && <Circle className="h-3.5 w-3.5 text-muted-foreground/40" />}
        </button>

        <span className="text-sm font-bold text-muted-foreground w-6 text-center shrink-0">
          {s.set_number}
        </span>

        <div className="flex-1 flex items-center gap-3 text-sm">
          {activeSetFields.map((field) => {
            const val = s[field as keyof LocalSet] as number | null;
            if (field === "weight") return (
              <span key={field} className="text-muted-foreground">
                <span className="font-medium text-foreground">{val ?? "-"}</span>kg
              </span>
            );
            if (field === "reps") return (
              <span key={field} className="text-muted-foreground">
                <span className="font-medium text-foreground">{val ?? "-"}</span>회
              </span>
            );
            if (field === "rest_seconds" || field === "duration_seconds") return (
              <span key={field} className="text-muted-foreground">
                <span className="font-medium text-foreground">{formatRestLabel(val)}</span>
              </span>
            );
            if (field === "speed") return (
              <span key={field} className="text-muted-foreground">
                <span className="font-medium text-foreground">{val ?? "-"}</span>km/h
              </span>
            );
            if (field === "incline") return (
              <span key={field} className="text-muted-foreground">
                <span className="font-medium text-foreground">{val ?? "-"}</span>%
              </span>
            );
            if (field === "rpe") return s.rpe != null ? (
              <span key={field} className="text-muted-foreground">
                <span className="font-medium text-orange-600">RPE {s.rpe}</span>
              </span>
            ) : null;
            return null;
          })}
        </div>

        <Button
          variant="ghost"
          size="icon"
          className={`h-8 w-8 shrink-0 ${isDeleteReady ? "text-destructive bg-destructive/10" : "text-muted-foreground"}`}
          onClick={onDelete}
          data-testid={`button-delete-set-${idx}`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-muted-foreground"
          onClick={onToggleExpand}
          data-testid={`button-expand-set-${idx}`}
        >
          {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>
      </div>

      {/* 펼침 영역 - 세트 입력 필드 */}
      <div
        className="overflow-hidden transition-all duration-200 ease-in-out"
        style={{ maxHeight: isExpanded ? "420px" : "0px", opacity: isExpanded ? 1 : 0 }}
      >
        <div className="px-3 pb-3 pt-2 border-t bg-muted/20 space-y-3.5">
          {activeSetFields.map((field) => {
            const isTimeField = field === "rest_seconds" || field === "duration_seconds";

            if (field === "rpe") {
              return <RpeFieldRow key={field} value={s.rpe} onChange={onRpeChange} />;
            }
            if (isTimeField) {
              return (
                <RestFieldRow
                  key={field}
                  label={SET_FIELD_LABELS[field]}
                  value={s[field as keyof LocalSet] as number | null}
                  step={SET_FIELD_STEPS[field]}
                  onChange={(v) => onFieldChange(field, v)}
                  onAdjust={(d) => onFieldAdjust(field, d)}
                />
              );
            }
            if (field === "weight") {
              return (
                <WeightFieldRow
                  key={field}
                  value={s.weight}
                  step={SET_FIELD_STEPS["weight"]}
                  isLb={s.weightUnit === "lb"}
                  onToggleUnit={onWeightUnitToggle}
                  onChange={(v) => onFieldChange("weight", v)}
                  onAdjust={(d) => onFieldAdjust("weight", d)}
                />
              );
            }
            return (
              <SetFieldRow
                key={field}
                label={SET_FIELD_LABELS[field]}
                value={s[field as keyof LocalSet] as number | null}
                step={SET_FIELD_STEPS[field]}
                onChange={(v) => onFieldChange(field, v)}
                onAdjust={(d) => onFieldAdjust(field, d)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
