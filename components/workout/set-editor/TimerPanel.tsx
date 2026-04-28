"use client";

import { Button } from "@/components/ui/button";
import { Timer, Square, Play, Check } from "lucide-react";
import type { TimerState } from "@/components/timer/rest-timer-context";
import type { LocalSet } from "@/lib/types";
import { secondsToMMSS } from "@/lib/utils";

interface TimerPanelProps {
  timerState: TimerState;
  localSets: LocalSet[];
  onStop: (setIdx: number) => void;
  onStartRest: (setIdx: number, restSeconds: number | null) => void;
}

export function TimerPanel({ timerState, localSets, onStop, onStartRest }: TimerPanelProps) {
  if (timerState.mode === "idle") {
    return (
      <div className="border-t px-4 py-3 bg-muted/10">
        <div className="flex items-center gap-3">
          <Timer className="h-5 w-5 text-muted-foreground shrink-0" />
          <span className="text-sm text-muted-foreground">휴식 타이머</span>
          <span className="text-sm text-muted-foreground/60 flex-1 text-center">세트를 클릭하여 시작</span>
        </div>
      </div>
    );
  }

  if (timerState.mode === "running") {
    return (
      <div className="relative overflow-hidden border-t" data-testid="rest-timer-running">
        <div
          className="absolute inset-0 bg-primary/15 transition-[width] duration-1000 ease-linear"
          style={{
            width: `${((timerState.totalSec - timerState.remainSec) / timerState.totalSec) * 100}%`,
          }}
        />
        <div className="relative flex items-center gap-3 px-4 py-3">
          <Timer className="h-5 w-5 text-primary shrink-0" />
          <span className="text-sm font-bold text-primary">휴식 타이머</span>
          <span className="text-lg font-mono font-bold flex-1 text-center">
            {secondsToMMSS(timerState.remainSec)}
            <span className="text-sm text-muted-foreground font-normal">
              {" "}/ {secondsToMMSS(timerState.totalSec)}
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0 text-destructive hover:bg-destructive/10"
            onClick={() => onStop(timerState.setIdx)}
            data-testid="button-timer-stop"
          >
            <Square className="h-4 w-4 fill-current" />
          </Button>
        </div>
      </div>
    );
  }

  if (timerState.mode === "next") {
    const nextSet = localSets[timerState.nextSetIdx];
    if (!nextSet) {
      return (
        <div className="border-t px-4 py-3 flex items-center justify-center gap-2 bg-muted/30">
          <Check className="h-4 w-4 text-emerald-500" />
          <span className="text-sm font-medium">모든 세트 완료</span>
        </div>
      );
    }
    return (
      <div className="border-t px-4 py-3 bg-muted/20" data-testid="rest-timer-next">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <span className="text-xs text-muted-foreground">다음 세트</span>
            <div className="flex items-center gap-3 mt-0.5">
              <span className="text-base font-bold">세트 {nextSet.set_number}</span>
              <span className="text-sm text-muted-foreground">
                {nextSet.weight ?? "-"}kg · {nextSet.reps ?? "-"}회
              </span>
            </div>
          </div>
          <Button
            size="sm"
            className="h-9 px-4 text-sm gap-1.5"
            onClick={() => {
              const rv =
                nextSet.rest_seconds ??
                localSets.find((ls) => ls.rest_seconds !== null && ls.rest_seconds > 0)?.rest_seconds ??
                null;
              onStartRest(timerState.nextSetIdx, rv);
            }}
            data-testid="button-timer-start-rest"
          >
            <Play className="h-3.5 w-3.5 fill-current" /> 휴식 시작
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
