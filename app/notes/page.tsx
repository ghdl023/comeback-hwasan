"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { getNotes, addNote, updateNote, deleteNote } from "@/lib/firebase/firestore";
import type { Note, MemoBgColorKey } from "@/lib/types";
import { MEMO_BG_COLORS } from "@/lib/types";
import { useEffect, useState, useMemo } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  Plus,
  ArrowLeft,
  StickyNote,
  Search,
  Star,
  Trash2,
} from "lucide-react";

export default function NotesPage() {
  const { user } = useAuth();

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"list" | "create" | "edit">("list");
  const [editingNote, setEditingNote] = useState<Note | null>(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [editBgColor, setEditBgColor] = useState<MemoBgColorKey>("default");
  const [saving, setSaving] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterStarred, setFilterStarred] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getNotes(user.uid)
      .then(setNotes)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user]);

  // ── 저장 핸들러 (create / edit 공통) ────────────────────────────────────────
  const handleSave = async () => {
    if (!editingNote || !content.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      await updateNote(editingNote.id, {
        title: title.trim() || "제목 없음",
        content: content.trim(),
        bg_color: editBgColor,
        updated_at: now,
      });
      setNotes((prev) =>
        prev.map((n) =>
          n.id === editingNote.id
            ? { ...n, title: title.trim() || "제목 없음", content: content.trim(), bg_color: editBgColor, updated_at: now }
            : n
        )
      );
      handleClose();
    } catch (err) {
      console.error("Note save error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (deleteConfirmId !== noteId) {
      setDeleteConfirmId(noteId);
      return;
    }
    try {
      await deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setDeleteConfirmId(null);
    } catch (err) {
      console.error("Note delete error:", err);
    }
  };

  const handleOpenEdit = (note: Note) => {
    setEditingNote(note);
    setTitle(note.title === "제목 없음" ? "" : note.title);
    setContent(note.content);
    setEditBgColor(note.bg_color ?? "default");
    setViewMode("edit");
  };

  const handleOpenCreate = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const newNote = await addNote({
        user_id: user.uid,
        title: "제목 없음",
        content: "",
        is_starred: false,
        bg_color: "default",
        created_at: now,
        updated_at: now,
      });
      setNotes((prev) => [newNote, ...prev]);
      setEditingNote(newNote);
      setTitle("");
      setContent("");
      setEditBgColor("default");
      setViewMode("create");
    } catch (err) {
      console.error("Note create error:", err);
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setViewMode("list");
    setEditingNote(null);
    setTitle("");
    setContent("");
    setEditBgColor("default");
  };

  // ── 즐겨찾기 토글 ────────────────────────────────────────────────────────────
  const handleToggleStar = async (note: Note, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !note.is_starred;
    setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, is_starred: next } : n)));
    try {
      await updateNote(note.id, { is_starred: next });
    } catch (err) {
      console.error("Toggle star error:", err);
      setNotes((prev) => prev.map((n) => (n.id === note.id ? { ...n, is_starred: !next } : n)));
    }
  };

  // ── 필터링 ───────────────────────────────────────────────────────────────────
  const filteredNotes = useMemo(() => {
    let list = filterStarred ? notes.filter((n) => n.is_starred) : notes;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
      );
    }
    return list;
  }, [notes, filterStarred, searchQuery]);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
  };

  if (!user) return null;

  // ── 편집 / 추가 화면 ─────────────────────────────────────────────────────────
  if (viewMode === "create" || viewMode === "edit") {
    const isEditing = viewMode === "edit";
    return (
      <div className="fixed inset-0 z-[60] bg-background flex flex-col">
        <div className="flex items-center gap-3 px-4 py-2.5 border-b shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={handleClose}
            data-testid="button-note-back"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-base font-bold">
            {isEditing ? "노트 수정" : "노트 추가"}
          </h1>
        </div>

        <div className="flex-1 flex flex-col px-4 py-4 overflow-hidden space-y-3">
          <Input
            placeholder="제목을 입력하세요..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-10 text-sm font-medium"
            data-testid="input-note-title"
          />
          <Textarea
            placeholder="내용을 입력하세요..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="flex-1 resize-none text-sm scrollbar-hide"
            style={{ maxHeight: "60vh" }}
            data-testid="textarea-note-content"
          />
        </div>

        {/* 배경색 선택 */}
        <div className="px-4 py-3 border-t shrink-0">
          <p className="text-[11px] text-muted-foreground mb-2">배경색</p>
          <div className="flex items-center gap-2.5">
            {MEMO_BG_COLORS.map(({ key, label, value }) => (
              <button
                key={key}
                title={label}
                onClick={() => setEditBgColor(key as MemoBgColorKey)}
                className="relative flex items-center justify-center"
                data-testid={`button-note-bg-${key}`}
              >
                <span
                  className="block w-7 h-7 rounded-full border-2 transition-all"
                  style={{
                    background: value || "transparent",
                    borderColor:
                      editBgColor === key ? "hsl(var(--primary))" : "hsl(var(--border))",
                    ...(key === "default" && {
                      backgroundImage:
                        "linear-gradient(135deg, #e5e7eb 25%, transparent 25%), linear-gradient(225deg, #e5e7eb 25%, transparent 25%), linear-gradient(45deg, #e5e7eb 25%, transparent 25%), linear-gradient(315deg, #e5e7eb 25%, #fff 25%)",
                      backgroundSize: "8px 8px",
                    }),
                  }}
                />
                {editBgColor === key && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end px-4 py-3 border-t shrink-0 safe-area-bottom">
          <Button
            size="sm"
            className="h-9 px-5"
            disabled={!content.trim() || saving}
            onClick={handleSave}
            data-testid="button-note-submit"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isEditing ? (
              "수정"
            ) : (
              "추가"
            )}
          </Button>
        </div>
      </div>
    );
  }

  // ── 목록 화면 ─────────────────────────────────────────────────────────────────
  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-1.5">
          <StickyNote className="h-4.5 w-4.5 text-primary" />
          <span className="text-sm font-bold">노트</span>
        </div>
      }
      headerRight={
        <div className="flex items-center gap-1">
          {/* 즐겨찾기 필터 */}
          <button
            onClick={() => setFilterStarred((v) => !v)}
            className="h-8 w-8 flex items-center justify-center rounded-md hover:bg-muted/50 transition-colors"
            data-testid="button-filter-starred"
          >
            <Star
              className="h-4 w-4 transition-colors"
              style={{
                fill: filterStarred ? "#facc15" : "none",
                color: filterStarred ? "#facc15" : "hsl(var(--muted-foreground))",
              }}
            />
          </button>
          {/* 검색 */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setSearchOpen(!searchOpen)}
            data-testid="button-note-search-toggle"
          >
            <Search className="h-4 w-4" />
          </Button>
        </div>
      }
    >
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <div className="px-4 py-4 space-y-3">
          {searchOpen && (
            <Input
              placeholder="노트 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 text-sm"
              autoFocus
              data-testid="input-note-search"
            />
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredNotes.length === 0 ? (
            <Card className="p-8 text-center space-y-2">
              <StickyNote className="h-8 w-8 text-muted-foreground mx-auto" />
              <p className="text-sm text-muted-foreground">
                {searchQuery ? "검색 결과가 없습니다" : filterStarred ? "즐겨찾기한 노트가 없습니다" : "노트가 없습니다"}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-2 pb-24">
              {filteredNotes.map((note) => {
                const bgEntry = MEMO_BG_COLORS.find((c) => c.key === note.bg_color);
                const bgStyle = bgEntry?.value ? { backgroundColor: bgEntry.value } : {};
                return (
                  <Card
                    key={note.id}
                    className="h-40 p-3 flex flex-col cursor-pointer active:opacity-80 transition-opacity relative overflow-hidden"
                    style={bgStyle}
                    onClick={() => handleOpenEdit(note)}
                    data-testid={`card-note-${note.id}`}
                  >
                    {/* 상단: 제목 + 즐겨찾기 */}
                    <div className="flex items-start justify-between gap-1 shrink-0">
                      <p className="text-sm font-medium truncate leading-tight">{note.title}</p>
                      <button
                        className="shrink-0 ml-1"
                        onClick={(e) => handleToggleStar(note, e)}
                        data-testid={`button-star-note-${note.id}`}
                      >
                        <Star
                          className="h-3.5 w-3.5 transition-colors"
                          style={{
                            fill: note.is_starred ? "#facc15" : "none",
                            color: note.is_starred ? "#facc15" : "hsl(var(--muted-foreground))",
                          }}
                        />
                      </button>
                    </div>

                    {/* 중간: 본문 */}
                    <p className="flex-1 text-xs text-muted-foreground mt-1.5 whitespace-pre-wrap overflow-hidden leading-snug line-clamp-4">
                      {note.content}
                    </p>

                    {/* 하단: 날짜 + 삭제 */}
                    <div className="flex items-center gap-1 shrink-0 mt-1">
                      <span className="text-[10px] text-muted-foreground">
                        {formatDate(note.updated_at)}
                      </span>
                      <button
                        className={`ml-auto p-0.5 rounded transition-colors ${
                          deleteConfirmId === note.id
                            ? "text-destructive"
                            : "text-muted-foreground/40 hover:text-muted-foreground"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(note.id);
                        }}
                        data-testid={`button-delete-note-${note.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </Card>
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
        disabled={saving}
        data-testid="button-note-add"
      >
        {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-7 w-7" />}
      </button>
    </AppShell>
  );
}
