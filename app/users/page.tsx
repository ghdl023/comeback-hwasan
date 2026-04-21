"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { getAllUsers, updateUserActive, createUser } from "@/lib/firebase/firestore";
import { hashPassword } from "@/lib/password";
import { DEFAULT_PASSWORD } from "@/lib/types";
import type { AppUser } from "@/lib/types";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, Users, ArrowLeft, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function UsersPage() {
  const { user, appUser } = useAuth();
  const router = useRouter();
  const isSuperAdmin = appUser?.role === "super_admin";

  useEffect(() => {
    if (!user) {
      router.replace("/login");
    } else if (appUser && !isSuperAdmin) {
      router.replace("/dashboard");
    }
  }, [user, appUser, isSuperAdmin, router]);

  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingUid, setTogglingUid] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [addEmail, setAddEmail] = useState("");
  const [addPassword, setAddPassword] = useState(DEFAULT_PASSWORD);
  const [addActive, setAddActive] = useState(true);
  const [addSaving, setAddSaving] = useState(false);
  const [addError, setAddError] = useState("");

  useEffect(() => {
    if (!user || !isSuperAdmin) return;
    const fetch = async () => {
      try {
        const data = await getAllUsers();
        setUsers(data);
      } catch (err) {
        console.error("Users fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [user, isSuperAdmin]);

  const handleToggleActive = useCallback(async (targetUid: string, currentActive: boolean) => {
    if (targetUid === user?.uid) return;
    setTogglingUid(targetUid);
    try {
      const newActive = !currentActive;
      await updateUserActive(targetUid, newActive);
      setUsers((prev) =>
        prev.map((u) => (u.uid === targetUid ? { ...u, is_active: newActive } : u))
      );
    } catch (err) {
      console.error("Toggle active error:", err);
    } finally {
      setTogglingUid(null);
    }
  }, [user]);

  const handleAddUser = async () => {
    const email = addEmail.trim();
    if (!email) {
      setAddError("이메일을 입력해주세요.");
      return;
    }
    if (!addPassword.trim()) {
      setAddError("비밀번호를 입력해주세요.");
      return;
    }
    const exists = users.some((u) => u.email.toLowerCase() === email.toLowerCase());
    if (exists) {
      setAddError("이미 등록된 이메일입니다.");
      return;
    }
    setAddError("");
    setAddSaving(true);
    try {
      const hash = await hashPassword(addPassword);
      const newUser = await createUser({
        email,
        password_hash: hash,
        role: "user",
        is_active: addActive,
      });
      setUsers((prev) => [newUser, ...prev]);
      setAddOpen(false);
      setAddEmail("");
      setAddPassword(DEFAULT_PASSWORD);
      setAddActive(true);
    } catch (err) {
      console.error("Create user error:", err);
      setAddError("사용자 등록에 실패했습니다.");
    } finally {
      setAddSaving(false);
    }
  };

  const formatLastLogin = (dateStr: string | null | undefined) => {
    if (!dateStr) return "접속 기록 없음";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "접속 기록 없음";
    return d.toLocaleDateString("ko-KR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }) + " " + d.toLocaleTimeString("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (!isSuperAdmin) return null;

  return (
    <AppShell
      headerLeft={
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => router.push("/dashboard")}
            data-testid="button-back-dashboard"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <Users className="h-5 w-5 text-primary" />
          <span className="font-bold text-base">사용자 관리</span>
        </div>
      }
      headerRight={
        <Button
          size="sm"
          variant="outline"
          className="h-8 px-3 text-xs gap-1.5"
          onClick={() => setAddOpen(true)}
          data-testid="button-open-add-user"
        >
          <Plus className="h-3.5 w-3.5" /> 추가
        </Button>
      }
    >
      <div className="flex flex-col flex-1 overflow-auto p-4 space-y-3" data-testid="users-list">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : users.length === 0 ? (
          <p className="text-center text-muted-foreground py-20 text-sm">등록된 사용자가 없습니다.</p>
        ) : (
          users.map((u) => {
            const isSelf = u.uid === user?.uid;
            const isActive = u.is_active !== false;
            const toggling = togglingUid === u.uid;
            return (
              <Card key={u.uid} className="p-4" data-testid={`card-user-${u.uid}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate" data-testid={`text-user-email-${u.uid}`}>
                      {u.email}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-xs px-1.5 py-0.5 rounded ${
                        u.role === "super_admin"
                          ? "bg-primary/10 text-primary font-medium"
                          : "bg-muted text-muted-foreground"
                      }`}>
                        {u.role === "super_admin" ? "슈퍼관리자" : "일반회원"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        가입: {new Date(u.created_at).toLocaleDateString("ko-KR")}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1" data-testid={`text-last-login-${u.uid}`}>
                      마지막 접속: {formatLastLogin(u.last_login_at)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleActive(u.uid, isActive)}
                    disabled={isSelf || toggling}
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isSelf ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
                    } ${isActive ? "bg-primary" : "bg-gray-300 dark:bg-zinc-600"}`}
                    data-testid={`toggle-active-${u.uid}`}
                    title={isSelf ? "자신의 계정은 변경할 수 없습니다" : isActive ? "비활성화" : "활성화"}
                  >
                    {toggling ? (
                      <span className="flex items-center justify-center w-full h-full">
                        <Loader2 className="h-3 w-3 animate-spin text-white" />
                      </span>
                    ) : (
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform ring-0 transition duration-200 ease-in-out ${
                          isActive ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    )}
                  </button>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" data-testid="modal-add-user">
          <div className="bg-background rounded-lg w-full max-w-sm shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <h2 className="text-sm font-bold">사용자 등록</h2>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => {
                  setAddOpen(false);
                  setAddEmail("");
                  setAddPassword(DEFAULT_PASSWORD);
                  setAddActive(true);
                  setAddError("");
                }}
                data-testid="button-close-add-user"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="px-4 py-4 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">이메일</label>
                <Input
                  type="email"
                  placeholder="이메일 입력"
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  className="h-9 text-sm"
                  data-testid="input-add-user-email"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">비밀번호</label>
                <Input
                  type="text"
                  placeholder="비밀번호 입력"
                  value={addPassword}
                  onChange={(e) => setAddPassword(e.target.value)}
                  className="h-9 text-sm"
                  data-testid="input-add-user-password"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">권한</label>
                <Input
                  value="일반사용자"
                  disabled
                  className="h-9 text-sm bg-muted"
                  data-testid="input-add-user-role"
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium">활성화 여부</label>
                <button
                  onClick={() => setAddActive(!addActive)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out cursor-pointer ${
                    addActive ? "bg-primary" : "bg-gray-300 dark:bg-zinc-600"
                  }`}
                  data-testid="toggle-add-user-active"
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform ring-0 transition duration-200 ease-in-out ${
                      addActive ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
              {addError && (
                <p className="text-xs text-red-500" data-testid="text-add-user-error">{addError}</p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t">
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-4 text-xs"
                onClick={() => {
                  setAddOpen(false);
                  setAddEmail("");
                  setAddPassword(DEFAULT_PASSWORD);
                  setAddActive(true);
                  setAddError("");
                }}
                data-testid="button-cancel-add-user"
              >
                취소
              </Button>
              <Button
                size="sm"
                className="h-8 px-4 text-xs"
                disabled={addSaving}
                onClick={handleAddUser}
                data-testid="button-submit-add-user"
              >
                {addSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "등록"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
