"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface RpeFieldRowProps {
  value: number | null;
  onChange: (v: number | null) => void;
}

export function RpeFieldRow({ value, onChange }: RpeFieldRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground w-20 shrink-0">RPE</span>
      <div className="flex-1 flex items-center justify-end gap-2">
        <Input
          type="number"
          step="0.5"
          min="1"
          max="10"
          className="h-9 text-center text-sm w-20 shrink-0 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          placeholder="-"
          value={value ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "") { onChange(null); return; }
            const n = Number(v);
            if (n >= 1 && n <= 10) onChange(n);
          }}
        />
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-white hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => onChange(Math.max(1, (value ?? 5) - 0.5))}
        >
          -0.5
        </Button>
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-white hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => onChange(Math.min(10, (value ?? 5) + 0.5))}
        >
          +0.5
        </Button>
      </div>
    </div>
  );
}
