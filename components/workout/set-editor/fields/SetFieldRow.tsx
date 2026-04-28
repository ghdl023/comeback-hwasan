"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface SetFieldRowProps {
  label: string;
  value: number | null;
  step: number;
  onChange: (v: number | null) => void;
  onAdjust: (delta: number) => void;
}

export function SetFieldRow({ label, value, step, onChange, onAdjust }: SetFieldRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground w-20 shrink-0">{label}</span>
      <div className="flex-1 flex items-center justify-end gap-2">
        <Input
          type="number"
          className="h-9 text-center text-sm w-20 shrink-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          value={value ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === "" ? null : Number(v));
          }}
        />
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-black hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => onAdjust(-step)}
        >
          -{step}
        </Button>
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-black hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => onAdjust(step)}
        >
          +{step}
        </Button>
      </div>
    </div>
  );
}
