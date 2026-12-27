import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Moon,
  Send,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  formatFirebaseAuthError,
  registerWithEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
} from "../firebase";
import { TelegramAuthModal } from "./TelegramAuthModal";
import type { TelegramUserProfile } from "../utils/telegramAuth";

interface AuthPageProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigate: (path: string, opts?: { replace?: boolean }) => void;
  onTelegramAuthSuccess: (user: TelegramUserProfile) => void;
}

function GoogleGlyph() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29A7.18 7.18 0 0 1 4.9 12c0-.8.14-1.57.37-2.29V6.62H1.29A11.98 11.98 0 0 0 0 12c0 1.92.46 3.74 1.29 5.38l3.98-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
      />
    </svg>
  );
}

function AuthShell({
  theme,
  onToggleTheme,
  onNavigate,
  children,
}: {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}) {
  const isLight = theme === "light";
  return (
    <div className="min-h-screen w-full soft-canvas flex flex-col justify-between">
      <header className="w-full px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className={`flex items-center gap-2.5 text-[14px] font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
            isLight ? "text-slate-900 hover:opacity-80" : "text-slate-100 hover:opacity-80"
          }`}
        >
          <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>OsonAI</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className={`min-h-[40px] px-3 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
              isLight
                ? "text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900"
                : "text-slate-300 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Chatga qaytish</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isLight ? "Tungi rejim" : "Kunduzgi rejim"}
            className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition cursor-pointer ${
              isLight
                ? "text-slate-600 hover:bg-slate-900/[0.05]"
                : "text-slate-300 hover:bg-white/[0.08]"
            }`}
          >
            {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-400" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className={`w-full max-w-[420px] rounded-3xl p-6 sm:p-8 border ${
            isLight
              ? "bg-white border-slate-900/[0.07] shadow-[var(--shadow-card)]"
              : "bg-[#1a1e27] border-white/[0.08] shadow-[var(--shadow-card)]"
          }`}
        >
          {children}
        </motion.div>
      </main>

      <footer className="py-5 px-4 text-center text-[12px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate("/terms")}
            className="hover:underline cursor-pointer"
          >
            Foydalanish shartlari
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigate("/privacy")}
            className="hover:underline cursor-pointer"
          >
            Maxfiylik siyosati
          </button>
          <span aria-hidden="true">·</span>
          <span>OsonAI</span>
        </div>
      </footer>
    </div>
  );
}

export const LoginPage: React.FC<AuthPageProps> = ({
  theme,
  onToggleTheme,
  onNavigate,
  onTelegramAuthSuccess,
}) => {
  const isLight = theme === "light";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isTgOpen, setIsTgOpen] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim() || !password) {
      setError("Email va parolni kiriting.");
      return;
    }
    setIsLoading(true);
    try {
      await signInWithEmail(email, password);
      onNavigate("/", { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfo(null);
    setIsGoogleLoading(true);
    try {
      await signInWithGoogle();
      onNavigate("/", { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleReset = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError("Parolni tiklash uchun avval email manzilingizni yozing.");
      return;
    }
    try {
      await sendPasswordReset(email);
      setInfo("Parolni tiklash havolasi emailingizga yuborildi.");
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    }
  };

  return (
    <AuthShell theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate}>
      <div className="mb-6 text-center">
        <h1
          className={`text-[24px] font-bold tracking-tight ${
            isLight ? "text-slate-900" : "text-slate-50"
          }`}
        >
          Hisobga kirish
        </h1>
        <p className={`mt-1.5 text-[13px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
          Suhbatlaringizni saqlash va barcha qurilmalarda sinxronlash uchun
        </p>
      </div>

      {error && (
        <div
          className={`mb-4 px-3.5 py-2.5 rounded-2xl text-[13px] leading-snug ${
            isLight ? "bg-rose-50 text-rose-700" : "bg-rose-500/15 text-rose-300"
          }`}
        >
          {error}
        </div>
      )}
      {info && (
        <div
          className={`mb-4 px-3.5 py-2.5 rounded-2xl text-[13px] leading-snug ${
            isLight ? "bg-emerald-50 text-emerald-700" : "bg-emerald-500/15 text-emerald-300"
          }`}
        >
          {info}
        </div>
      )}

      <form onSubmit={handleEmailLogin} className="space-y-3.5">
        <div>
          <label
            htmlFor="login-email"
            className={`block text-[12px] font-medium mb-1.5 ${
              isLight ? "text-slate-700" : "text-slate-300"
            }`}
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="siz@misol.uz"
            className={`w-full min-h-[44px] rounded-xl border px-3.5 text-[14px] outline-none transition ${
              isLight
                ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                : "bg-white/[0.04] border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:border-blue-400"
            }`}
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="login-password"
              className={`text-[12px] font-medium ${
                isLight ? "text-slate-700" : "text-slate-300"
              }`}
            >
              Parol
            </label>
            <button
              type="button"
              onClick={handleReset}
              className="text-[12px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Parolni unutdingizmi?
            </button>
          </div>
          <div className="relative">
            <input
              id="login-password"
              type={showPass ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`w-full min-h-[44px] rounded-xl border px-3.5 pr-11 text-[14px] outline-none transition ${
                isLight
                  ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                  : "bg-white/[0.04] border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:border-blue-400"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? "Parolni yashirish" : "Parolni ko‘rsatish"}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || isGoogleLoading}
          className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>Kirish</span>
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className={`h-px flex-1 ${isLight ? "bg-slate-200" : "bg-white/[0.08]"}`} />
        <span className="text-[12px] text-slate-400">yoki</span>
        <div className={`h-px flex-1 ${isLight ? "bg-slate-200" : "bg-white/[0.08]"}`} />
      </div>

      {/* Requested Login Layout: Google button with compact Telegram icon directly below */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isGoogleLoading || isLoading}
          className={`w-full min-h-[46px] rounded-xl border text-[14px] font-medium flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60 ${
            isLight
              ? "bg-white hover:bg-slate-50 border-slate-200 text-slate-800"
              : "bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-slate-100"
          }`}
        >
          {isGoogleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleGlyph />}
          <span>Google bilan kirish</span>
        </button>

        <button
          type="button"
          onClick={() => setIsTgOpen(true)}
          aria-label="Telegram orqali kirish"
          title="Telegram orqali kirish"
          className="h-12 w-12 rounded-full bg-sky-500 hover:bg-sky-600 text-white flex items-center justify-center shadow-[0_6px_18px_-6px_rgba(14,165,233,0.65)] transition active:scale-95 cursor-pointer"
        >
          <Send className="h-5 w-5 -ml-0.5" />
        </button>
      </div>

      <p
        className={`mt-6 text-center text-[13px] ${isLight ? "text-slate-600" : "text-slate-400"}`}
      >
        Akkauntingiz yo‘qmi?{" "}
        <button
          type="button"
          onClick={() => onNavigate("/register")}
          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          Ro‘yxatdan o‘ting
        </button>
      </p>

      <TelegramAuthModal
        isOpen={isTgOpen}
        mode="login"
        theme={theme}
        onClose={() => setIsTgOpen(false)}
        onSuccess={(tgUser) => {
          setIsTgOpen(false);
          onTelegramAuthSuccess(tgUser);
          onNavigate("/", { replace: true });
        }}
      />
    </AuthShell>
  );
};

export const RegisterPage: React.FC<AuthPageProps> = ({
  theme,
  onToggleTheme,
  onNavigate,
  onTelegramAuthSuccess,
}) => {
  const isLight = theme === "light";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isTgOpen, setIsTgOpen] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Ismingizni kiriting.");
      return;
    }
    if (!email.trim()) {
      setError("Email manzilingizni kiriting.");
      return;
    }
    if (password.length < 6) {
      setError("Parol kamida 6 ta belgidan iborat bo‘lishi kerak.");
      return;
    }
    setIsLoading(true);
    try {
      await registerWithEmail(name, email, password);
      onNavigate("/", { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      await signInWithGoogle();
      onNavigate("/", { replace: true });
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <AuthShell theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate}>
      <div className="mb-6 text-center">
        <h1
          className={`text-[24px] font-bold tracking-tight ${
            isLight ? "text-slate-900" : "text-slate-50"
          }`}
        >
          Yangi akkaunt ochish
        </h1>
        <p className={`mt-1.5 text-[13px] ${isLight ? "text-slate-500" : "text-slate-400"}`}>
          Google, Telegram yoki email orqali bepul ro‘yxatdan o‘ting
        </p>
      </div>

      {error && (
        <div
          className={`mb-4 px-3.5 py-2.5 rounded-2xl text-[13px] leading-snug ${
            isLight ? "bg-rose-50 text-rose-700" : "bg-rose-500/15 text-rose-300"
          }`}
        >
          {error}
        </div>
      )}

      {/* Full Google + Telegram options on /register */}
      <div className="space-y-2.5 mb-5">
        <button
          type="button"
          onClick={handleGoogleRegister}
          disabled={isGoogleLoading || isLoading}
          className={`w-full min-h-[46px] rounded-xl border text-[14px] font-medium flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60 ${
            isLight
              ? "bg-white hover:bg-slate-50 border-slate-200 text-slate-800"
              : "bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-slate-100"
          }`}
        >
          {isGoogleLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleGlyph />}
          <span>Google bilan ro‘yxatdan o‘tish</span>
        </button>

        <button
          type="button"
          onClick={() => setIsTgOpen(true)}
          disabled={isGoogleLoading || isLoading}
          className="w-full min-h-[46px] rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[14px] font-medium flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          <span>Telegram bilan ro‘yxatdan o‘tish</span>
        </button>
      </div>

      <div className="my-5 flex items-center gap-3">
        <div className={`h-px flex-1 ${isLight ? "bg-slate-200" : "bg-white/[0.08]"}`} />
        <span className="text-[12px] text-slate-400">yoki email bilan</span>
        <div className={`h-px flex-1 ${isLight ? "bg-slate-200" : "bg-white/[0.08]"}`} />
      </div>

      <form onSubmit={handleRegister} className="space-y-3.5">
        <div>
          <label
            htmlFor="reg-name"
            className={`block text-[12px] font-medium mb-1.5 ${
              isLight ? "text-slate-700" : "text-slate-300"
            }`}
          >
            Ismingiz
          </label>
          <input
            id="reg-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 60))}
            placeholder="Masalan: Anvarbek"
            className={`w-full min-h-[44px] rounded-xl border px-3.5 text-[14px] outline-none transition ${
              isLight
                ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                : "bg-white/[0.04] border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:border-blue-400"
            }`}
          />
        </div>

        <div>
          <label
            htmlFor="reg-email"
            className={`block text-[12px] font-medium mb-1.5 ${
              isLight ? "text-slate-700" : "text-slate-300"
            }`}
          >
            Email
          </label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="siz@misol.uz"
            className={`w-full min-h-[44px] rounded-xl border px-3.5 text-[14px] outline-none transition ${
              isLight
                ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                : "bg-white/[0.04] border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:border-blue-400"
            }`}
          />
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className={`block text-[12px] font-medium mb-1.5 ${
              isLight ? "text-slate-700" : "text-slate-300"
            }`}
          >
            Parol
          </label>
          <div className="relative">
            <input
              id="reg-password"
              type={showPass ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kamida 6 ta belgi"
              className={`w-full min-h-[44px] rounded-xl border px-3.5 pr-11 text-[14px] outline-none transition ${
                isLight
                  ? "bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500"
                  : "bg-white/[0.04] border-white/[0.1] text-slate-100 placeholder:text-slate-500 focus:border-blue-400"
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label={showPass ? "Parolni yashirish" : "Parolni ko‘rsatish"}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || isGoogleLoading}
          className="w-full min-h-[46px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition cursor-pointer"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          <span>Ro‘yxatdan o‘tish</span>
        </button>
      </form>

      <p
        className={`mt-4 text-center text-[12px] leading-relaxed ${
          isLight ? "text-slate-500" : "text-slate-400"
        }`}
      >
        Ro‘yxatdan o‘tish orqali siz{" "}
        <button
          type="button"
          onClick={() => onNavigate("/terms")}
          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          Foydalanish shartlari
        </button>{" "}
        va{" "}
        <button
          type="button"
          onClick={() => onNavigate("/privacy")}
          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          Maxfiylik siyosati
        </button>
        ga rozilik bildirasiz.
      </p>

      <p
        className={`mt-5 text-center text-[13px] ${isLight ? "text-slate-600" : "text-slate-400"}`}
      >
        Allaqachon akkauntingiz bormi?{" "}
        <button
          type="button"
          onClick={() => onNavigate("/login")}
          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
        >
          Kirish
        </button>
      </p>

      <TelegramAuthModal
        isOpen={isTgOpen}
        mode="register"
        theme={theme}
        onClose={() => setIsTgOpen(false)}
        onSuccess={(tgUser) => {
          setIsTgOpen(false);
          onTelegramAuthSuccess(tgUser);
          onNavigate("/", { replace: true });
        }}
      />
    </AuthShell>
  );
};
