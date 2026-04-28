"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ClipboardList, Dumbbell, Loader2, Plus } from "lucide-react";
import type { ExerciseMemo } from "@/lib/types";
import {
  getExerciseMemos,
  addExerciseMemo,
  updateExerciseMemo,
  deleteExerciseMemo,
} from "@/lib/firebase/firestore";

interface ExerciseMemoScreenProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  exerciseId: string;
  exerciseName: string;
}

export function ExerciseMemoScreen({
  open,
  onClose,
  userId,
  exerciseId,
  exerciseName,
}: ExerciseMemoScreenProps) {
  const [memos, setMemos] = useState<ExerciseMemo[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<ExerciseMemo | null>(null);
  const [adding, setAdding] = useState(false);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // 열릴 때마다 메모 목록 로드
  useEffect(() => {
    if (!open) return;
    setLoading(true);
    getExerciseMemos(userId, exerciseId)
      .then(setMemos)
      .catch((err) => console.error("Load exercise memos error:", err))
      .finally(() => setLoading(false));
  }, [open, userId, exerciseId]);

  const handleUpdate = async () => {
    if (!editing) return;
    const trimmed = content.trim();
    setSaving(true);
    try {
      await updateExerciseMemo(editing.id, { content: trimmed });
      setMemos((prev) =>
        prev.map((m) =>
          m.id === editing.id
            ? { ...m, content: trimmed, updated_at: new Date().toISOString() }
            : m
        )
      );
      setEditing(null);
      setContent("");
      setAdding(false);
    } catch (err) {
      console.error("Update exercise memo error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deleteConfirm !== id) {
      setDeleteConfirm(id);
      return;
    }
    try {
      await deleteExerciseMemo(id);
      setMemos((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error("Delete exercise memo error:", err);
    }
    setDeleteConfirm(null);
  };

  const handleAdd = async () => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const created = await addExerciseMemo({
        user_id: userId,
        exercise_id: exerciseId,
        content: "",
        created_at: now,
        updated_at: now,
      });
      setMemos((prev) => [created, ...prev]);
      setEditing(created);
      setAdding(true);
      setContent("");
    } catch (err) {
      console.error("Exercise memo create error:", err);
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  // 메모 편집/추가 화면
  if (adding || editing) {
    return (
      <div className="fixed inset-0 z-[60] bg-background flex flex-col" data-testid="exercise-memo-edit">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => {
              setEditing(null);
              setAdding(false);
              setContent("");
            }}
            data-testid="button-exercise-memo-edit-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-base font-bold">{adding ? "메모 추가" : "메모 수정"}</h1>
        </div>
        <div className="flex-1 flex flex-col px-4 py-4 overflow-hidden">
          <Textarea
            placeholder="메모를 입력하세요..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 resize-none text-sm scrollbar-hide"
            style={{ maxHeight: "70vh" }}
            data-testid="textarea-exercise-memo"
          />
        </div>
        <div className="flex items-center justify-end px-4 py-3 border-t shrink-0 safe-area-bottom">
          <Button
            size="sm"
            className="h-9 px-5"
            disabled={!content.trim() || saving}
            onClick={handleUpdate}
            data-testid="button-exercise-memo-submit"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : adding ? (
              "추가"
            ) : (
              "수정"
            )}
          </Button>
        </div>
      </div>
    );
  }

  // 메모 목록 화면
  return (
    <div className="fixed inset-0 z-[60] bg-background flex flex-col" data-testid="exercise-memo-screen">
      <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          onClick={() => {
            onClose();
            setDeleteConfirm(null);
          }}
          data-testid="button-exercise-memo-back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-base font-bold">운동별 메모</h1>
      </div>

      <div className="px-4 py-3 border-b">
        <div className="flex items-center gap-2">
          <Dumbbell className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{exerciseName || "운동"}</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-hide relative">
        <div className="px-4 py-4 space-y-4">
          <h2 className="text-sm font-bold" data-testid="text-exercise-memo-section">
            메모 목록
          </h2>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : memos.length === 0 ? (
            <Card className="p-8 text-center space-y-2">
              <ClipboardList className="h-8 w-8 text-muted-foreground mx-auto" />
              <p className="text-sm text-muted-foreground">메모가 없습니다</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {memos.map((m) => (
                <Card
                  key={m.id}
                  className="p-3 cursor-pointer active:bg-muted/30 transition-colors"
                  onClick={() => {
                    setEditing(m);
                    setContent(m.content);
                  }}
                  data-testid={`card-exercise-memo-${m.id}`}
                >
                  <p className="text-sm whitespace-pre-wrap line-clamp-3">{m.content}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(m.created_at).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "2-digit",
                        day: "2-digit",
                      })}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[10px] text-destructive hover:text-destructive ml-auto"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(m.id);
                      }}
                      data-testid={`button-delete-exercise-memo-${m.id}`}
                    >
                      {deleteConfirm === m.id ? "확인" : "삭제"}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <button
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-colors"
          onClick={handleAdd}
          data-testid="button-add-exercise-memo"
        >
          {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-7 w-7" />}
        </button>
      </div>
    </div>
  );
}
