"use client";

import { useState } from "react";
import { formatRestDisplay, formatRestLabel, mmssToSeconds } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Check, X } from "lucide-react";
import type { LocalTemplateSet } from "@/lib/types";

interface TemplateBulkEditProps {
  sets: LocalTemplateSet[];
  onApply: (sets: LocalTemplateSet[]) => void;
  onCancel: () => void;
}

export function TemplateBulkEdit({
  sets,
  onApply,
  onCancel,
}: TemplateBulkEditProps) {
  const [localSets, setLocalSets] = useState<LocalTemplateSet[]>([...sets]);
  const [checked, setChecked] = useState<Set<number>>(
    new Set(sets.map((_, i) => i))
  );
  const [field, setField] = useState<"weight" | "reps" | "rest_seconds">("weight");
  const [inputValue, setInputValue] = useState("");

  const toggleCheck = (idx: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const applyAction = (action: "set" | "decrease" | "increase") => {
    const raw = field === "rest_seconds" ? inputValue.replace(/\D/g, "") : inputValue;
    const val = Number(raw);
    if (isNaN(val)) return;
    setLocalSets((prev) =>
      prev.map((s, i) => {
        if (!checked.has(i)) return s;
        const current = s[field] ?? 0;
        let newVal: number;
        if (field === "rest_seconds") {
          const currentSec = mmssToSeconds(current);
          const deltaSec = mmssToSeconds(val);
          let newSec: number;
          if (action === "set") newSec = deltaSec;
          else if (action === "increase") newSec = currentSec + deltaSec;
          else newSec = Math.max(0, currentSec - deltaSec);
          const m = Math.floor(newSec / 60);
          const sec = newSec % 60;
          newVal = m * 100 + sec;
        } else {
          if (action === "set") newVal = val;
          else if (action === "increase") newVal = current + val;
          else newVal = Math.max(0, current - val);
        }
        return { ...s, [field]: newVal };
      })
    );
  };

  const fieldLabel =
    field === "weight" ? "무게" : field === "reps" ? "횟수" : "휴식";
  const isRestField = field === "rest_seconds";

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg bg-background rounded-t-2xl flex flex-col max-h-[85dvh] safe-area-bottom"
        onClick={(e) => e.stopPropagation()}
        data-testid="template-bulk-edit"
      >
        <div className="px-4 py-3 border-b flex items-center justify-between">
          <h3 className="text-base font-bold">일괄수정</h3>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onCancel}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {localSets.map((s, idx) => (
            <div
              key={s.localId}
              className="flex items-center gap-3 py-2 border-b border-muted/30"
              data-testid={`bulk-set-${idx}`}
            >
              <button
                className={`w-6 h-6 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                  checked.has(idx)
                    ? "bg-primary border-primary"
                    : "border-muted-foreground/30"
                }`}
                onClick={() => toggleCheck(idx)}
              >
                {checked.has(idx) && (
                  <Check className="h-3.5 w-3.5 text-primary-foreground" />
                )}
              </button>
              <span className="text-sm font-bold text-muted-foreground w-6">
                {s.set_number}
              </span>
              <span className="text-sm flex-1">
                {s.weight ?? "-"}kg · {s.reps ?? "-"}회 · {formatRestLabel(s.rest_seconds)}
              </span>
            </div>
          ))}
        </div>

        <div className="px-4 py-3 border-t space-y-3">
          <div className="flex items-center gap-2">
            {(["weight", "reps", "rest_seconds"] as const).map((f) => {
              const l = f === "weight" ? "무게" : f === "reps" ? "횟수" : "휴식";
              return (
                <button
                  key={f}
                  className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                    field === f
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border"
                  }`}
                  onClick={() => { setField(f); setInputValue(""); }}
                  data-testid={`radio-field-${f}`}
                >
                  {l}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground shrink-0">
              {fieldLabel}
            </span>
            <div className="flex-1 flex items-center justify-end gap-2">
              {isRestField ? (
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="00:00"
                  className="h-9 text-sm w-20 shrink-0 text-center"
                  value={inputValue ? formatRestDisplay(Number(inputValue.replace(/\D/g, ""))) : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, "");
                    setInputValue(raw);
                  }}
                  data-testid="input-bulk-value"
                />
              ) : (
                <Input
                  type="number"
                  placeholder="값"
                  className="h-9 text-sm w-20 shrink-0 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  data-testid="input-bulk-value"
                />
              )}
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-sm px-3"
                onClick={() => applyAction("set")}
                data-testid="button-bulk-set"
              >
                지정
              </Button>
              <Button
                size="sm"
                className="h-9 text-sm px-3 bg-blue-500 text-white hover:bg-blue-600 border-0"
                variant="outline"
                onClick={() => applyAction("decrease")}
                data-testid="button-bulk-decrease"
              >
                -
              </Button>
              <Button
                size="sm"
                className="h-9 text-sm px-3 bg-blue-500 text-white hover:bg-blue-600 border-0"
                variant="outline"
                onClick={() => applyAction("increase")}
                data-testid="button-bulk-increase"
              >
                +
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              variant="outline"
              className="flex-1 h-10 text-sm"
              onClick={onCancel}
              data-testid="button-bulk-cancel"
            >
              취소
            </Button>
            <Button
              className="flex-1 h-10 text-sm"
              onClick={() => onApply(localSets)}
              data-testid="button-bulk-save"
            >
              저장
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
