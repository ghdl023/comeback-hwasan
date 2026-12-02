"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getBodyRecord, getLatestBodyRecord, saveBodyRecord } from "@/lib/firebase/firestore";
import type { BodyRecord } from "@/lib/types";

const fields = [
  { key: "weight", label: "체중 (kg)", id: "input-body-weight" },
  { key: "skeletal_muscle", label: "골격근량 (kg)", id: "input-skeletal-muscle" },
  { key: "body_fat", label: "체지방 (%)", id: "input-body-fat" },
] as const;

const emptyDraft = { weight: "", skeletal_muscle: "", body_fat: "" };
type Field = keyof typeof emptyDraft;
type OnSaved = (record: BodyRecord) => void;

const EditorContext = createContext<{
  draft: typeof emptyDraft;
  change: (field: Field, value: string) => void;
  saving: boolean;
  save: (onSaved: OnSaved) => Promise<void>;
} | null>(null);

// Keep the day's draft alive while the dashboard shows another tab or editor.
export function BodyRecordEditorProvider({ userId, date, children }: {
  userId?: string;
  date: string;
  children: ReactNode;
}) {
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setDraft(emptyDraft);
    if (!userId) return;
    async function load(id: string) {
      try {
        let record = await getBodyRecord(id, date);
        if (active && !record) record = await getLatestBodyRecord(id);
        if (active && record) {
          setDraft({
            weight: record.weight?.toString() ?? "",
            skeletal_muscle: record.skeletal_muscle?.toString() ?? "",
            body_fat: record.body_fat?.toString() ?? "",
          });
        }
      } catch (error) {
        console.error("Body record fetch error:", error);
      }
    }
    void load(userId);
    return () => { active = false; };
  }, [userId, date]);

  async function save(onSaved: OnSaved) {
    if (!userId) return;
    setSaving(true);
    try {
      const saved = await saveBodyRecord({
        user_id: userId,
        date,
        weight: draft.weight ? parseFloat(draft.weight) : null,
        skeletal_muscle: draft.skeletal_muscle ? parseFloat(draft.skeletal_muscle) : null,
        body_fat: draft.body_fat ? parseFloat(draft.body_fat) : null,
      });
      onSaved(saved);
    } catch (error) {
      console.error("Body record save error:", error);
    } finally {
      setSaving(false);
    }
  }

  function change(field: Field, value: string) {
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  return <EditorContext.Provider value={{ draft, saving, change, save }}>{children}</EditorContext.Provider>;
}

export function BodyRecordEditor({ onSaved }: { onSaved: OnSaved }) {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("BodyRecordEditor requires BodyRecordEditorProvider");
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold" data-testid="text-body-section">신체정보</h2>
        <Button
          size="sm"
          className="h-8 px-4 text-xs gap-1.5"
          onClick={() => editor.save(onSaved)}
          disabled={editor.saving}
          data-testid="button-save-body"
        >
          {editor.saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          저장
        </Button>
      </div>
      <Card className="p-4">
        <div className="grid grid-cols-3 gap-3">
          {fields.map(({ key, label, id }) => (
            <div key={key} className="space-y-1.5">
              <label htmlFor={id} className="text-[10px] font-medium text-muted-foreground">{label}</label>
              <Input
                id={id}
                type="number"
                step="0.1"
                placeholder="-"
                value={editor.draft[key]}
                onChange={(e) => editor.change(key, e.target.value)}
                className="h-9 text-sm text-center"
                data-testid={id}
              />
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
