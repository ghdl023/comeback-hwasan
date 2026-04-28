"use client";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatRestDisplay } from "@/lib/utils";

interface RestFieldRowProps {
  label?: string;
  value: number | null;
  step?: number;
  onChange: (v: number | null) => void;
  onAdjust: (delta: number) => void;
}

export function RestFieldRow({ label = "휴식", value, step = 30, onChange, onAdjust }: RestFieldRowProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground w-20 shrink-0">{label}</span>
      <div className="flex-1 flex items-center justify-end gap-2">
        <Input
          type="text"
          inputMode="numeric"
          className="h-9 text-center text-sm w-20 shrink-0"
          placeholder="00:00"
          value={formatRestDisplay(value)}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            if (raw === "") { onChange(null); return; }
            onChange(Number(raw));
          }}
        />
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-white hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => onAdjust(-step)}
        >
          -{step}
        </Button>
        <Button
          size="sm"
          className="h-9 w-12 shrink-0 text-sm font-medium bg-blue-500 text-white hover:bg-blue-600 border-0 px-0"
          variant="outline"
          onClick={() => onAdjust(step)}
        >
          +{step}
        </Button>
      </div>
    </div>
  );
}
