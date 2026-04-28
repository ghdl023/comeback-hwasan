"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { KG_TO_LB, LB_TO_KG, LB_STEP } from "@/lib/utils";

interface WeightFieldRowProps {
  value: number | null;
  step: number;
  isLb: boolean;
  onToggleUnit: () => void;
  onChange: (v: number | null) => void;
  onAdjust: (delta: number) => void;
}

export function WeightFieldRow({ value, step, isLb, onToggleUnit, onChange, onAdjust }: WeightFieldRowProps) {
  const displayValue = isLb
    ? value != null ? Math.round(value * KG_TO_LB * 10) / 10 : null
    : value;

  const displayStep = isLb ? LB_STEP : step;

  const handleChange = (v: number | null) => {
    if (v === null) { onChange(null); return; }
    onChange(isLb ? Math.round(v * LB_TO_KG * 100) / 100 : v);
  };

  const handleAdjust = (delta: number) => {
    if (isLb) {
      const currentKg = value ?? 0;
      const currentLb = Math.round(currentKg * KG_TO_LB * 10) / 10;
      const newLb = Math.max(0, currentLb + delta);
      onChange(Math.round(newLb * LB_TO_KG * 100) / 100);
    } else {
      onAdjust(delta);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1 w-20 shrink-0">
        <span className="text-sm text-muted-foreground">무게</span>
        <button
          type="button"
          onClick={onToggleUnit}
          className="text-xs px-1 py-0.5 rounded border border-muted-foreground/30 text-muted-foreground hover:bg-muted/50 transition-colors leading-none"
        >
          {isLb ? "lb" : "kg"}
        </button>
      </div>
      <div className="flex-1 flex items-center justify-end gap-2">
        <Input
          type="number"
          className="h-9 text-center text-sm w-20 shrink-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          value={displayValue ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            handleChange(v === "" ? null : Number(v));
          }}
        />
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-black hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => handleAdjust(-displayStep)}
        >
          -{displayStep}
        </Button>
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-black hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => handleAdjust(displayStep)}
        >
          +{displayStep}
        </Button>
      </div>
    </div>
  );
}
