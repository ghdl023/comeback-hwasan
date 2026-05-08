"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2, Plus, Target, Pencil, Trash2 } from "lucide-react";
import type { Goal, GoalCategory, GoalBgColorKey, MuscleGroup } from "@/lib/types";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS, GOAL_BG_COLORS } from "@/lib/types";
import {
  getGoals,
  addGoal,
  updateGoal,
  deleteGoal,
  getWorkoutDatesByMuscleGroup,
} from "@/lib/firebase/firestore";

// ── 이모지 목록 ───────────────────────────────────────────────────────────────
const EMOJI_LIST = [
  "🎯","💪","🏃","🔥","⚡","🏋️","🥊","🧘","🚴","🤸",
  "🌟","✨","🏆","🥇","🎖️","💡","📝","🌱","🚀","❤️",
  "😤","💯","🦾","🧠","🎽","👟","⏱️","📅","🗓️","✅",
];

// ── 날짜 유틸 ─────────────────────────────────────────────────────────────────
function toDateStr(date: Date): string {
  return date.toISOString().slice(0, 10);
}
function todayStr(): string {
  return toDateStr(new Date());
}
function daysSince(dateStr: string): number {
  const start = new Date(dateStr + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}
function dDayText(days: number): string {
  if (days >= 0) return `D+${days}`;
  return `D${days}`; // D-N (미래)
}
function formatDisplayDate(dateStr: string): string {
  return dateStr.replace(/-/g, ".");
}

// ── 운동 날짜 차트 컴포넌트 (GitHub contribution graph 스타일) ────────────────
const MONTH_LABELS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DOW_LABELS = ["", "Mon", "", "Wed", "", "Fri", ""];

function WorkoutCalendarChart({
  workoutDates,
  startDate,
}: {
  workoutDates: string[];
  startDate: string;
}) {
  const dateSet = useMemo(() => new Set(workoutDates), [workoutDates]);

  // 현재 년도 1월 1일 ~ 12월 31일 전체를 주 단위 격자 생성
  const { weeks, monthLabels } = useMemo(() => {
    const year = new Date().getFullYear();
    const yearStart = new Date(year, 0, 1);   // 1월 1일
    const yearEnd   = new Date(year, 11, 31); // 12월 31일

    // 1월 1일이 속한 주의 일요일로 이동
    const gridStart = new Date(yearStart);
    gridStart.setDate(gridStart.getDate() - gridStart.getDay());

    const weeks: (string | null)[][] = [];
    const monthLabels: { label: string; weekIndex: number }[] = [];
    let lastMonth = -1;
    const cur = new Date(gridStart);

    while (cur <= yearEnd) {
      const week: (string | null)[] = [];
      for (let dow = 0; dow < 7; dow++) {
        const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
        // 현재 년도 범위 안의 날짜만 표시, 그 외는 빈 칸
        week.push(cur >= yearStart && cur <= yearEnd ? ds : null);
        cur.setDate(cur.getDate() + 1);
      }
      const firstValid = week.find((d) => d !== null);
      if (firstValid) {
        const m = new Date(firstValid + "T00:00:00").getMonth();
        if (m !== lastMonth) {
          monthLabels.push({ label: MONTH_LABELS[m], weekIndex: weeks.length });
          lastMonth = m;
        }
      }
      weeks.push(week);
    }
    return { weeks, monthLabels };
  }, []);

  const CELL = 11; // px
  const GAP = 2;   // px
  const DOW_W = 24; // 요일 레이블 너비 px

  return (
    <div className="w-full">
      <div className="overflow-x-auto pb-1">
      <div style={{ display: "inline-flex", flexDirection: "column", minWidth: "max-content" }}>
        {/* 월 레이블 행 */}
        <div style={{ display: "flex", paddingLeft: DOW_W, marginBottom: 4 }}>
          {weeks.map((_, wi) => {
            const ml = monthLabels.find((m) => m.weekIndex === wi);
            return (
              <div
                key={wi}
                style={{ width: CELL + GAP, fontSize: 9, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}
              >
                {ml ? ml.label : ""}
              </div>
            );
          })}
        </div>

        {/* 요일 레이블 + 격자 */}
        <div style={{ display: "flex" }}>
          {/* 요일 레이블 열 */}
          <div style={{ width: DOW_W, display: "flex", flexDirection: "column", gap: GAP, marginRight: 0 }}>
            {DOW_LABELS.map((label, i) => (
              <div
                key={i}
                style={{ height: CELL, fontSize: 9, color: "var(--muted-foreground)", display: "flex", alignItems: "center" }}
              >
                {label}
              </div>
            ))}
          </div>

          {/* 주 격자 */}
          {weeks.map((week, wi) => (
            <div key={wi} style={{ display: "flex", flexDirection: "column", gap: GAP, marginRight: GAP }}>
              {week.map((ds, di) => {
                const hit = ds !== null && dateSet.has(ds);
                const isToday = ds === toDateStr(new Date());
                return (
                  <div
                    key={di}
                    title={ds ?? ""}
                    className={
                      ds === null
                        ? ""
                        : hit
                        ? "bg-primary"
                        : isToday
                        ? "ring-1 ring-primary bg-muted/30"
                        : "bg-muted/30 ring-1 ring-border"
                    }
                    style={{ width: CELL, height: CELL, borderRadius: 2 }}
                  />
                );
              })}
            </div>
          ))}
        </div>

      </div>
      </div>
      {/* 하단 요약 - 스크롤 밖에 고정 */}
      <p className="text-[11px] text-muted-foreground text-center mt-2">
        {workoutDates.length === 0
          ? "해당 기간 운동 기록이 없습니다."
          : <>총 <span className="font-bold text-primary">{workoutDates.length}일</span> 운동 완료</>
        }
      </p>
    </div>
  );
}

// ── 메인 페이지 ───────────────────────────────────────────────────────────────
type ViewMode = "list" | "create" | "edit" | "detail";

export default function GoalsPage() {
  const { user } = useAuth();

  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selected, setSelected] = useState<Goal | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  // ── 편집 폼 상태 ─────────────────────────────────────────────────────────────
  const [fTitle, setFTitle] = useState("");
  const [fContent, setFContent] = useState("");
  const [fStartDate, setFStartDate] = useState(todayStr());
  const [fEmoji, setFEmoji] = useState("🎯");
  const [fCategory, setFCategory] = useState<GoalCategory>("free");
  const [fMuscleGroup, setFMuscleGroup] = useState<MuscleGroup | "">("");
  const [fBgColor, setFBgColor] = useState<GoalBgColorKey>("violet");

  // ── 운동 차트 데이터 ──────────────────────────────────────────────────────────
  const [workoutDates, setWorkoutDates] = useState<string[]>([]);
  const [loadingDates, setLoadingDates] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getGoals(user.uid)
      .then(setGoals)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  // 운동 차트: 편집/상세에서 muscleGroup + startDate 변경 시 조회
  const fetchWorkoutDates = useCallback(
    async (mg: string, startDate: string) => {
      if (!user || !mg) { setWorkoutDates([]); return; }
      setLoadingDates(true);
      try {
        const dates = await getWorkoutDatesByMuscleGroup(user.uid, mg, startDate);
        setWorkoutDates(dates);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingDates(false);
      }
    },
    [user]
  );

  // 편집 폼에서 muscleGroup/startDate 변경 시 자동 갱신
  useEffect(() => {
    if ((viewMode === "create" || viewMode === "edit") && fCategory === "workout") {
      fetchWorkoutDates(fMuscleGroup, fStartDate);
    }
  }, [fMuscleGroup, fStartDate, fCategory, viewMode, fetchWorkoutDates]);

  // 상세에서 운동 목표이면 차트 로드
  useEffect(() => {
    if (viewMode === "detail" && selected?.category === "workout" && selected.muscle_group) {
      fetchWorkoutDates(selected.muscle_group, selected.start_date);
    }
  }, [viewMode, selected, fetchWorkoutDates]);

  // ── 폼 초기화 ────────────────────────────────────────────────────────────────
  const resetForm = (goal?: Goal) => {
    setFTitle(goal?.title ?? "");
    setFContent(goal?.content ?? "");
    setFStartDate(goal?.start_date ?? todayStr());
    setFEmoji(goal?.emoji ?? "🎯");
    setFCategory(goal?.category ?? "free");
    setFMuscleGroup((goal?.muscle_group as MuscleGroup) ?? "");
    setFBgColor(goal?.bg_color ?? "violet");
    setWorkoutDates([]);
  };

  const handleOpenCreate = () => {
    resetForm();
    setSelected(null);
    setViewMode("create");
  };

  const handleOpenEdit = (goal: Goal) => {
    resetForm(goal);
    setSelected(goal);
    setViewMode("edit");
  };

  const handleOpenDetail = (goal: Goal) => {
    setSelected(goal);
    setWorkoutDates([]);
    setViewMode("detail");
  };

  // ── 저장 ─────────────────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!user || !fTitle.trim()) return;
    setSaving(true);
    const now = new Date().toISOString();
    const payload = {
      user_id: user.uid,
      title: fTitle.trim(),
      content: fContent.trim(),
      emoji: fEmoji,
      category: fCategory,
      muscle_group: fCategory === "workout" && fMuscleGroup ? fMuscleGroup : null,
      start_date: fStartDate,
      bg_color: fBgColor,
      updated_at: now,
    };
    try {
      if (viewMode === "create") {
        const created = await addGoal({ ...payload, created_at: now });
        setGoals((prev) => [created, ...prev]);
      } else if (viewMode === "edit" && selected) {
        await updateGoal(selected.id, payload);
        setGoals((prev) =>
          prev.map((g) => (g.id === selected.id ? { ...g, ...payload } : g))
        );
      }
      setViewMode("list");
      setSelected(null);
    } catch (e) {
      console.error("Save goal error:", e);
    } finally {
      setSaving(false);
    }
  };

  // ── 삭제 ─────────────────────────────────────────────────────────────────────
  const handleDelete = async (goal: Goal) => {
    if (!deleteConfirm) { setDeleteConfirm(true); return; }
    try {
      await deleteGoal(goal.id);
      setGoals((prev) => prev.filter((g) => g.id !== goal.id));
      setViewMode("list");
      setSelected(null);
      setDeleteConfirm(false);
    } catch (e) {
      console.error("Delete goal error:", e);
    }
  };

  if (!user) return null;

  // ── 생성/수정 화면 ────────────────────────────────────────────────────────────
  if (viewMode === "create" || viewMode === "edit") {
    const isEdit = viewMode === "edit";
    return (
      <div className="fixed inset-0 z-[60] bg-background flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-center px-4 py-2.5 border-b shrink-0">
          <h1 className="text-base font-bold">{isEdit ? "목표 수정" : "목표 추가"}</h1>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 py-4 space-y-5">
          {/* 목표 타이틀 (이모지 + 입력창) */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">목표 이름 *</p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEmojiPickerOpen(true)}
                className="text-3xl leading-none p-1.5 rounded-xl border border-input hover:bg-muted/50 transition-colors shrink-0"
                data-testid="button-open-emoji-picker"
              >
                {fEmoji}
              </button>
              <Input
                placeholder="목표를 한 줄로 표현해주세요"
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                className="h-10 text-sm flex-1"
                data-testid="input-goal-title"
              />
            </div>
          </div>

          {/* 상세 내용 */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">내용</p>
            <Textarea
              placeholder="목표에 대한 설명을 입력하세요"
              value={fContent}
              onChange={(e) => setFContent(e.target.value)}
              className="resize-none text-sm min-h-[80px] scrollbar-hide"
              data-testid="textarea-goal-content"
            />
          </div>

          {/* 시작 날짜 */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">시작 날짜</p>
            <input
              type="date"
              value={fStartDate}
              onChange={(e) => setFStartDate(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground"
              data-testid="input-goal-start-date"
            />
          </div>

          {/* 카테고리 */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">목표 유형</p>
            <div className="flex gap-2">
              {(["free", "workout"] as GoalCategory[]).map((cat) => (
                <button
                  key={cat}
                  onClick={() => { setFCategory(cat); setFMuscleGroup(""); setWorkoutDates([]); }}
                  className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                    fCategory === cat
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border hover:bg-muted/50"
                  }`}
                  data-testid={`button-category-${cat}`}
                >
                  {cat === "free" ? "자유" : "운동"}
                </button>
              ))}
            </div>
          </div>

          {/* 운동 카테고리 추가 UI */}
          {fCategory === "workout" && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1.5">어떤 운동에 대한 목표인가요?</p>
              <select
                value={fMuscleGroup}
                onChange={(e) => setFMuscleGroup(e.target.value as MuscleGroup | "")}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm text-foreground"
                data-testid="select-goal-muscle-group"
              >
                <option value="">대분류 선택</option>
                {MUSCLE_GROUPS.map((mg) => (
                  <option key={mg} value={mg}>{MUSCLE_GROUP_LABELS[mg]}</option>
                ))}
              </select>
              {/* 차트는 상세 화면에서만 표시 */}
            </div>
          )}

          {/* 배경 색상 */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-2">배경 색상</p>
            <div className="flex gap-2.5 flex-wrap">
              {GOAL_BG_COLORS.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setFBgColor(c.key)}
                  className={`w-7 h-7 rounded-full border-2 transition-all ${
                    fBgColor === c.key ? "border-gray-500 scale-110 shadow-md" : "border-transparent"
                  }`}
                  style={{ backgroundColor: c.value }}
                  data-testid={`button-bg-color-${c.key}`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="flex items-center gap-2 px-4 py-3 pb-8 border-t shrink-0 safe-area-bottom">
          <Button
            variant="outline"
            className="flex-1 h-10 text-sm"
            onClick={() => setViewMode(isEdit ? "detail" : "list")}
            data-testid="button-goal-cancel"
          >
            취소
          </Button>
          <Button
            className="flex-1 h-10 text-sm"
            disabled={!fTitle.trim() || saving}
            onClick={handleSave}
            data-testid="button-goal-save"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : isEdit ? "수정" : "추가"}
          </Button>
        </div>

        {/* 이모지 팝업 */}
        {emojiPickerOpen && (
          <div
            className="fixed inset-0 z-[70] bg-black/40 flex items-end justify-center"
            onClick={() => setEmojiPickerOpen(false)}
          >
            <div
              className="w-full max-w-lg bg-background rounded-t-2xl p-4 safe-area-bottom"
              onClick={(e) => e.stopPropagation()}
              data-testid="emoji-picker-popup"
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-bold">이모지 선택</p>
                <button
                  onClick={() => setEmojiPickerOpen(false)}
                  className="text-muted-foreground hover:text-foreground p-1"
                >
                  ✕
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EMOJI_LIST.map((e) => (
                  <button
                    key={e}
                    onClick={() => { setFEmoji(e); setEmojiPickerOpen(false); }}
                    className={`text-2xl p-2 rounded-xl transition-colors ${
                      fEmoji === e ? "bg-primary/15 ring-1 ring-primary" : "hover:bg-muted"
                    }`}
                    data-testid={`emoji-option-${e}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── 상세 화면 ─────────────────────────────────────────────────────────────────
  if (viewMode === "detail" && selected) {
    const days = daysSince(selected.start_date);
    const bgEntry = GOAL_BG_COLORS.find((c) => c.key === (selected.bg_color ?? "violet")) ?? GOAL_BG_COLORS[0];
    return (
      <div className="fixed inset-0 z-[60] bg-background flex flex-col">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => { setViewMode("list"); setSelected(null); setDeleteConfirm(false); }}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-base font-bold">목표 상세</h1>
          <div className="flex items-center gap-1 ml-auto">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => handleOpenEdit(selected)}
              data-testid="button-goal-edit"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <button
              className={`h-8 w-8 flex items-center justify-center rounded-md transition-colors ${
                deleteConfirm ? "text-destructive" : "text-muted-foreground/50 hover:text-muted-foreground"
              }`}
              onClick={() => handleDelete(selected)}
              data-testid="button-goal-delete"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            {deleteConfirm && (
              <button
                className="text-xs text-muted-foreground underline ml-1"
                onClick={() => setDeleteConfirm(false)}
              >
                취소
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-hide px-4 py-4 space-y-5">
          {/* 배경색 헤더 카드 */}
          <div
            className="rounded-2xl px-5 py-5 flex items-center gap-4"
            style={{ backgroundColor: bgEntry.value }}
          >
            {/* D+N */}
            <p
              className="text-4xl font-black leading-none tracking-tight shrink-0 w-24 text-center"
              style={{ color: bgEntry.text }}
            >
              {dDayText(days)}
            </p>
            <div className="w-px self-stretch opacity-20" style={{ backgroundColor: bgEntry.text }} />
            {/* 타이틀 + 이모지 + 날짜 */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <p className="text-base font-bold leading-snug truncate" style={{ color: bgEntry.text }}>
                  {selected.title}
                </p>
                <span className="text-xl leading-none shrink-0">{selected.emoji}</span>
              </div>
              <p className="text-[11px] mt-1 opacity-55" style={{ color: bgEntry.text }}>
                {formatDisplayDate(selected.start_date)} 시작
              </p>
            </div>
          </div>

          {/* 상세 내용 */}
          {selected.content && (
            <div className="p-3 rounded-xl bg-muted/30">
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{selected.content}</p>
            </div>
          )}

          {/* 운동 차트 */}
          {selected.category === "workout" && selected.muscle_group && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">
                {MUSCLE_GROUP_LABELS[selected.muscle_group as MuscleGroup]} 운동 기록
              </p>
              <div className="p-3 rounded-xl border bg-muted/20">
                {loadingDates ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <WorkoutCalendarChart workoutDates={workoutDates} startDate={selected.start_date} />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── 목록 화면 ─────────────────────────────────────────────────────────────────
  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-1.5">
          <Target className="h-4.5 w-4.5 text-primary" />
          <span className="text-sm font-bold">목표관리</span>
        </div>
      }
    >
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <div className="px-4 py-4 pb-24">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : goals.length === 0 ? (
            <Card className="p-10 text-center space-y-2">
              <Target className="h-10 w-10 text-muted-foreground mx-auto opacity-40" />
              <p className="text-sm text-muted-foreground">등록된 목표가 없습니다</p>
              <p className="text-xs text-muted-foreground/60">아래 + 버튼으로 목표를 추가해보세요</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {goals.map((goal) => {
                const days = daysSince(goal.start_date);
                const bgEntry = GOAL_BG_COLORS.find((c) => c.key === (goal.bg_color ?? "violet")) ?? GOAL_BG_COLORS[0];
                return (
                  <div
                    key={goal.id}
                    className="rounded-2xl px-5 py-6 cursor-pointer active:scale-[0.98] transition-transform flex items-center gap-4"
                    style={{ backgroundColor: bgEntry.value }}
                    onClick={() => handleOpenDetail(goal)}
                    data-testid={`card-goal-${goal.id}`}
                  >
                    {/* D-day — 좌측 굵게 */}
                    <p
                      className="text-3xl font-black leading-none tracking-tight shrink-0 w-20 text-center"
                      style={{ color: bgEntry.text }}
                    >
                      {dDayText(days)}
                    </p>

                    {/* 구분선 */}
                    <div className="w-px self-stretch opacity-20" style={{ backgroundColor: bgEntry.text }} />

                    {/* 타이틀 + 이모지 + 시작일 — 우측 */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <p
                          className="text-base font-bold leading-snug truncate"
                          style={{ color: bgEntry.text }}
                        >
                          {goal.title}
                        </p>
                        <span className="text-xl leading-none shrink-0">{goal.emoji}</span>
                      </div>
                      <p
                        className="text-[11px] mt-1 opacity-55"
                        style={{ color: bgEntry.text }}
                      >
                        {formatDisplayDate(goal.start_date)} 시작
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* FAB */}
      <button
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 active:bg-blue-700 text-white shadow-lg flex items-center justify-center transition-colors"
        onClick={handleOpenCreate}
        data-testid="button-goal-add"
      >
        <Plus className="h-7 w-7" />
      </button>
    </AppShell>
  );
}
