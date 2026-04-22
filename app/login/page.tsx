"use client";

import { useAuth } from "@/components/auth/auth-provider";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { hashPassword } from "@/lib/password";
import { updateUserPassword } from "@/lib/firebase/firestore";
import { DEFAULT_PASSWORD } from "@/lib/types";

export default function LoginPage() {
  const { user, appUser, loading, signInWithEmail, completePasswordChange, skipPasswordChange } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [autoLogin, setAutoLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changeError, setChangeError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (!loading && user && appUser) {
      if (appUser.must_change_password) {
        setMustChangePassword(true);
      } else {
        router.replace("/dashboard");
      }
    }
  }, [user, appUser, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("이메일을 입력해주세요.");
      return;
    }
    if (!password) {
      setError("비밀번호를 입력해주세요.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const loggedInUser = await signInWithEmail(email, password, autoLogin);
      if (loggedInUser.must_change_password) {
        setMustChangePassword(true);
      } else {
        router.replace("/dashboard");
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("로그인에 실패했습니다.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkipPasswordChange = () => {
    skipPasswordChange(autoLogin);
    router.replace("/dashboard");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangeError("");

    if (!newPassword) {
      setChangeError("새 비밀번호를 입력해주세요.");
      return;
    }
    if (newPassword.length < 6) {
      setChangeError("비밀번호는 6자 이상이어야 합니다.");
      return;
    }
    if (newPassword === DEFAULT_PASSWORD) {
      setChangeError("초기 비밀번호와 동일한 비밀번호는 사용할 수 없습니다.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setChangeError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setChangingPassword(true);
    try {
      const hashed = await hashPassword(newPassword);
      await updateUserPassword(appUser!.uid, hashed);
      completePasswordChange(autoLogin);
      router.replace("/dashboard");
    } catch {
      setChangeError("비밀번호 변경에 실패했습니다. 다시 시도해주세요.");
    } finally {
      setChangingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen relative">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/images/background/bg-app-loading.jpg)" }}
        />
        <Loader2 className="h-8 w-8 animate-spin text-primary relative z-10" />
      </div>
    );
  }

  if (mustChangePassword && appUser) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 relative">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/images/background/bg-app-loading.jpg)" }}
        />
        <div className="w-full max-w-xs text-center space-y-8 relative z-10">
          <div className="space-y-4">
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full overflow-hidden mx-auto">
              <img src="/images/icon/maehwa.jpg" alt="매화" className="w-full h-full object-cover" />
            </div>
            <h1
              className="text-xl font-bold tracking-tight"
              data-testid="text-change-password-title"
            >
              비밀번호 변경
            </h1>
            <p className="text-sm text-muted-foreground">
              최초 로그인 시 비밀번호를 변경해야 합니다.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-3">
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  placeholder="새 비밀번호"
                  value={newPassword}
                  onChange={(e) => { setNewPassword(e.target.value); setChangeError(""); }}
                  className="text-center pr-10"
                  autoComplete="new-password"
                  data-testid="input-new-password"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  tabIndex={-1}
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="relative">
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="새 비밀번호 확인"
                  value={confirmPassword}
                  onChange={(e) => { setConfirmPassword(e.target.value); setChangeError(""); }}
                  className="text-center pr-10"
                  autoComplete="new-password"
                  data-testid="input-confirm-password"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {changeError && (
                <p className="text-xs text-red-500" data-testid="text-change-password-error">
                  {changeError}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              disabled={changingPassword}
              data-testid="button-change-password"
            >
              {changingPassword ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "비밀번호 변경"
              )}
            </Button>
          </form>

          <Button
            variant="ghost"
            className="w-full text-muted-foreground"
            size="sm"
            onClick={handleSkipPasswordChange}
            data-testid="button-skip-password-change"
          >
            다음에 변경하기
          </Button>

          <p className="text-[11px] text-muted-foreground">
            6자 이상, 초기 비밀번호와 다른 비밀번호를 입력해주세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 relative">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url(/images/background/bg-app-loading.jpg)" }}
      />
      <div className="w-full max-w-xs text-center space-y-8 relative z-10">
        <div className="space-y-4">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full overflow-hidden mx-auto">
            <img src="/images/icon/maehwa.jpg" alt="매화" className="w-full h-full object-cover" />
          </div>
          <h1
            className="text-xl font-bold tracking-tight"
            data-testid="text-login-title"
          >
            수련은 힘들어야 수련이다.
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3">
            <Input
              type="email"
              placeholder="이메일 주소"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(""); }}
              className="text-center"
              autoComplete="email"
              data-testid="input-email"
            />
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="비밀번호"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(""); }}
                className="text-center pr-10"
                autoComplete="current-password"
                data-testid="input-password"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {error && (
              <p className="text-xs text-red-500" data-testid="text-login-error">
                {error}
              </p>
            )}
          </div>

          <label className="flex items-center justify-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoLogin}
              onChange={(e) => setAutoLogin(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary accent-primary"
              data-testid="checkbox-auto-login"
            />
            <span className="text-sm text-muted-foreground">자동 로그인</span>
          </label>

          <Button
            type="submit"
            className="w-full"
            size="lg"
            disabled={submitting}
            data-testid="button-email-login"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "로그인"
            )}
          </Button>
        </form>

        <p className="text-[11px] text-muted-foreground">
          등록된 이메일 계정으로만 로그인 가능합니다.
        </p>
      </div>
    </div>
  );
}
