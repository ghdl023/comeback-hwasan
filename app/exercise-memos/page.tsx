"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { AppShell } from "@/components/layout/app-shell";
import { ExerciseMemoScreen } from "@/components/workout/set-editor/ExerciseMemoScreen";
import { ClipboardList } from "lucide-react";

export default function ExerciseMemosPage() {
  const { user } = useAuth();

  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-1.5">
          <ClipboardList className="h-4.5 w-4.5 text-primary" />
          <span className="text-sm font-bold">운동 노트</span>
        </div>
      }
    >
      <ExerciseMemoScreen
        isStandalone
        open={true}
        onClose={() => {}}
        userId={user?.uid || ""}
        exerciseId=""
        exerciseName="전체"
      />
    </AppShell>
  );
}
