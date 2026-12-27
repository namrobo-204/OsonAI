import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  AudioLines,
  Brain,
  Check,
  ChevronRight,
  FileText,
  LogIn,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  Send,
  Shield,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
} from "lucide-react";
import { VOICE_ACTORS } from "../utils/speech";
import { usePWAInstall } from "../utils/usePWAInstall";
import type { TelegramUserProfile } from "../utils/telegramAuth";
import type { UserMemorySettings } from "../db";

interface SettingsPageProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  firebaseUser: any | null;
  telegramUser: TelegramUserProfile | null;
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  memorySettings: UserMemorySettings;
  onSaveMemorySettings: (next: UserMemorySettings) => Promise<void> | void;
  onLinkGoogle: () => void;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  theme,
  onToggleTheme,
  firebaseUser,
  telegramUser,
  selectedVoiceId,
  onSelectVoice,
  memorySettings,
  onSaveMemorySettings,
  onLinkGoogle,
  onLogout,
  onNavigate,
}) => {
  const isLight = theme === "light";
  const { isFullscreen, canFullscreen, toggleFullscreen } = usePWAInstall();

  const [instructionsDraft, setInstructionsDraft] = useState(memorySettings.customInstructions || "");
  const [newFact, setNewFact] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setInstructionsDraft(memorySettings.customInstructions || "");
  }, [memorySettings.customInstructions]);

  const showSaved = () => {
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleToggleMemory = async () => {
    await onSaveMemorySettings({
      ...memorySettings,
      memoryEnabled: !memorySettings.memoryEnabled,
    });
    showSaved();
  };

  const handleSaveInstructions = async () => {
    await onSaveMemorySettings({
      ...memorySettings,
      customInstructions: instructionsDraft.slice(0, 2000),
    });
    showSaved();
  };

  const handleAddFact = async () => {
    const trimmed = newFact.trim().slice(0, 220);
    if (!trimmed || memorySettings.memoryFacts.length >= 30) return;
    setNewFact("");
    await onSaveMemorySettings({
      ...memorySettings,
      memoryFacts: [...memorySettings.memoryFacts, trimmed],
    });
    showSaved();
  };

  const handleDeleteFact = async (index: number) => {
    await onSaveMemorySettings({
      ...memorySettings,
      memoryFacts: memorySettings.memoryFacts.filter((_, i) => i !== index),
    });
    showSaved();
  };

  const cardClass = isLight
    ? "bg-white border border-slate-900/[0.07] rounded-3xl p-5 sm:p-6"
    : "bg-[#1a1e27] border border-white/[0.07] rounded-3xl p-5 sm:p-6";

  const activeUserName = firebaseUser?.displayName || telegramUser?.displayName || "Mehmon";
  const activeUserMeta = firebaseUser
    ? firebaseUser.email || "Google / Email hisob"
    : telegramUser
      ? `${telegramUser.username ? `@${telegramUser.username} · ` : ""}Telegram tasdiqlangan`
      : "Suhbatlar ushbu qurilmada saqlanadi";

  return (
    <div className="min-h-screen w-full soft-canvas flex flex-col">
      <header
        className={`sticky top-0 z-20 h-16 px-4 sm:px-6 flex items-center justify-between border-b soft-glass ${
          isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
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
            <span>Chat</span>
          </button>
          <span
            className={`text-[15px] font-semibold truncate ${
              isLight ? "text-slate-900" : "text-slate-100"
            }`}
          >
            Sozlamalar
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Mavzuni almashtirish"
          className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition cursor-pointer ${
            isLight
              ? "text-slate-600 hover:bg-slate-900/[0.05]"
              : "text-slate-300 hover:bg-white/[0.08]"
          }`}
        >
          {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-400" />}
        </button>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        {/* Account */}
        <section className={cardClass}>
          <h2
            className={`text-[13px] font-semibold mb-4 ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            Hisob va profil
          </h2>

          <div className="flex items-center gap-3.5 mb-5">
            {firebaseUser?.photoURL ? (
              <img
                src={firebaseUser.photoURL}
                alt={activeUserName}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-2xl object-cover shrink-0 ring-1 ring-slate-500/20"
              />
            ) : (
              <div
                className={`h-12 w-12 rounded-2xl flex items-center justify-center text-white font-semibold text-[16px] shrink-0 ${
                  telegramUser && !firebaseUser
                    ? "bg-sky-500"
                    : "bg-gradient-to-br from-blue-500 to-indigo-600"
                }`}
              >
                {telegramUser && !firebaseUser ? (
                  <Send className="h-5 w-5" />
                ) : (
                  activeUserName[0].toUpperCase()
                )}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div
                className={`text-[16px] font-semibold truncate ${
                  isLight ? "text-slate-900" : "text-slate-50"
                }`}
              >
                {activeUserName}
              </div>
              <div className={`text-[13px] truncate ${isLight ? "text-slate-500" : "text-slate-400"}`}>
                {activeUserMeta}
              </div>
            </div>
          </div>

          {firebaseUser || telegramUser ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {telegramUser && !firebaseUser && (
                <button
                  type="button"
                  onClick={onLinkGoogle}
                  className="min-h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Bulut sinxronizatsiyasi uchun Google bog‘lash</span>
                </button>
              )}
              <button
                type="button"
                onClick={onLogout}
                className={`min-h-[42px] px-4 rounded-xl text-[13px] font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                  isLight
                    ? "bg-rose-50 hover:bg-rose-100 text-rose-700"
                    : "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300"
                }`}
              >
                <LogOut className="h-4 w-4" />
                <span>Chiqish</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate("/login")}
                className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <LogIn className="h-4 w-4" />
                <span>Kirish</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("/register")}
                className={`min-h-[44px] px-5 rounded-xl text-[13px] font-medium flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                  isLight
                    ? "bg-slate-100 hover:bg-slate-200 text-slate-800"
                    : "bg-white/[0.08] hover:bg-white/[0.14] text-slate-100"
                }`}
              >
                <UserPlus className="h-4 w-4" />
                <span>Ro‘yxatdan o‘tish</span>
              </button>
            </div>
          )}
        </section>

        {/* Memory & Custom Instructions */}
        <section className={cardClass}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <Brain className="h-4 w-4 text-blue-500 shrink-0" />
              <div className="min-w-0">
                <h2
                  className={`text-[14px] font-semibold truncate ${
                    isLight ? "text-slate-900" : "text-slate-100"
                  }`}
                >
                  Doimiy xotira va ko‘rsatmalar
                </h2>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  {firebaseUser
                    ? "Google / Email hisobingizda bulutda saqlanadi"
                    : "Ushbu qurilmada saqlanadi"}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={memorySettings.memoryEnabled}
              onClick={handleToggleMemory}
              className={`relative w-11 h-6 rounded-full transition-colors shrink-0 cursor-pointer ${
                memorySettings.memoryEnabled
                  ? "bg-blue-600"
                  : isLight
                    ? "bg-slate-300"
                    : "bg-white/[0.16]"
              }`}
              title="Doimiy xotirani yoqish/o‘chirish"
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                  memorySettings.memoryEnabled ? "translate-x-[22px]" : "translate-x-[2px]"
                }`}
              />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="osonai-custom-instructions"
                  className={`text-[12.5px] font-medium ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Shaxsiy ko‘rsatmalar
                </label>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {instructionsDraft.length}/2000
                </span>
              </div>
              <textarea
                id="osonai-custom-instructions"
                value={instructionsDraft}
                onChange={(e) => setInstructionsDraft(e.target.value.slice(0, 2000))}
                rows={3}
                placeholder="Masalan: Menga qisqa va sodda tilda javob ber, misollar bilan tushuntir..."
                className={`w-full rounded-2xl px-3.5 py-2.5 text-[13.5px] outline-none border resize-y transition ${
                  isLight
                    ? "bg-slate-50 border-slate-900/[0.08] focus:border-blue-500 text-slate-900 placeholder:text-slate-400"
                    : "bg-white/[0.04] border-white/[0.08] focus:border-blue-400 text-slate-100 placeholder:text-slate-500"
                }`}
              />
              <div className="flex items-center justify-between gap-2 mt-2">
                <span className="text-[12px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 min-h-[20px]">
                  {savedNotice && (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Saqlandi</span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={handleSaveInstructions}
                  className="min-h-[40px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-medium transition cursor-pointer"
                >
                  Saqlash
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-900/[0.06] dark:border-white/[0.06]">
              <div className="flex items-center justify-between mb-2">
                <span
                  className={`text-[12.5px] font-medium ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Eslab qolinadigan faktlar
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                  {memorySettings.memoryFacts.length}/30
                </span>
              </div>

              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newFact}
                  onChange={(e) => setNewFact(e.target.value.slice(0, 220))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddFact();
                    }
                  }}
                  placeholder="Masalan: Men 7-sinf o‘quvchisiman, Python o‘rganyapman"
                  className={`flex-1 min-w-0 min-h-[42px] rounded-xl px-3.5 text-[13px] outline-none border ${
                    isLight
                      ? "bg-slate-50 border-slate-900/[0.08] focus:border-blue-500 text-slate-900 placeholder:text-slate-400"
                      : "bg-white/[0.04] border-white/[0.08] focus:border-blue-400 text-slate-100 placeholder:text-slate-500"
                  }`}
                />
                <button
                  type="button"
                  onClick={handleAddFact}
                  disabled={!newFact.trim() || memorySettings.memoryFacts.length >= 30}
                  aria-label="Fakt qo‘shish"
                  className="min-w-[42px] min-h-[42px] rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {memorySettings.memoryFacts.length === 0 ? (
                <p className="text-[12.5px] text-slate-400 dark:text-slate-500">
                  Hozircha saqlangan faktlar yo‘q.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {memorySettings.memoryFacts.map((fact, idx) => (
                    <li
                      key={`${idx}-${fact.slice(0, 12)}`}
                      className={`flex items-start justify-between gap-2 px-3 py-2 rounded-xl text-[13px] ${
                        isLight ? "bg-slate-50 text-slate-700" : "bg-white/[0.04] text-slate-200"
                      }`}
                    >
                      <span className="leading-snug break-words flex-1">{fact}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteFact(idx)}
                        aria-label="Faktni o‘chirish"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* Appearance & Display */}
        <section className={cardClass}>
          <h2
            className={`text-[13px] font-semibold mb-3 ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            Ko‘rinish
          </h2>

          <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
            <button
              type="button"
              onClick={onToggleTheme}
              className="w-full py-3.5 flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-left">
                {isLight ? (
                  <Moon className="h-4 w-4 text-slate-500" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-400" />
                )}
                <div>
                  <div className={`text-[14px] font-medium ${isLight ? "text-slate-900" : "text-slate-100"}`}>
                    Mavzu
                  </div>
                  <div className="text-[12px] text-slate-500 dark:text-slate-400">
                    {isLight ? "Yorug‘ rejim faol" : "Tungi rejim faol"}
                  </div>
                </div>
              </div>
              <span className="text-[13px] font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">
                Almashtirish
              </span>
            </button>

            {canFullscreen && (
              <button
                type="button"
                onClick={toggleFullscreen}
                className="w-full py-3.5 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3 text-left">
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4 text-slate-500" />
                  ) : (
                    <Maximize2 className="h-4 w-4 text-slate-500" />
                  )}
                  <div>
                    <div className={`text-[14px] font-medium ${isLight ? "text-slate-900" : "text-slate-100"}`}>
                      To‘liq ekran rejimi
                    </div>
                    <div className="text-[12px] text-slate-500 dark:text-slate-400">
                      {isFullscreen ? "To‘liq ekran faol" : "Brauzer chizig‘ini yashirish"}
                    </div>
                  </div>
                </div>
                <span className="text-[13px] font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">
                  {isFullscreen ? "Chiqish" : "Yoqish"}
                </span>
              </button>
            )}
          </div>
        </section>

        {/* Voice */}
        <section className={cardClass}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2
              className={`text-[13px] font-semibold ${
                isLight ? "text-slate-500" : "text-slate-400"
              }`}
            >
              Ovoz aktyori
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("/voice")}
              className="text-[12px] font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <AudioLines className="h-3.5 w-3.5" />
              <span>MP3 Studiyasi</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {VOICE_ACTORS.map((actor) => {
              const active = selectedVoiceId === actor.id;
              return (
                <button
                  key={actor.id}
                  type="button"
                  onClick={() => onSelectVoice(actor.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-[13px] font-medium transition cursor-pointer ${
                    active
                      ? isLight
                        ? "bg-blue-600/10 border-blue-500/40 text-blue-700"
                        : "bg-blue-400/15 border-blue-400/40 text-blue-200"
                      : isLight
                        ? "bg-slate-50 border-slate-900/[0.06] text-slate-700 hover:bg-slate-100"
                        : "bg-white/[0.04] border-white/[0.07] text-slate-300 hover:bg-white/[0.08]"
                  }`}
                >
                  {actor.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Legal */}
        <section className={cardClass}>
          <h2
            className={`text-[13px] font-semibold mb-2 ${
              isLight ? "text-slate-500" : "text-slate-400"
            }`}
          >
            Huquqiy ma’lumotlar
          </h2>
          <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
            <button
              type="button"
              onClick={() => onNavigate("/terms")}
              className="w-full py-3.5 flex items-center justify-between gap-3 cursor-pointer"
            >
              <span className={`flex items-center gap-3 text-[14px] font-medium ${isLight ? "text-slate-900" : "text-slate-100"}`}>
                <FileText className="h-4 w-4 text-slate-500" />
                Foydalanish shartlari
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/privacy")}
              className="w-full py-3.5 flex items-center justify-between gap-3 cursor-pointer"
            >
              <span className={`flex items-center gap-3 text-[14px] font-medium ${isLight ? "text-slate-900" : "text-slate-100"}`}>
                <Shield className="h-4 w-4 text-slate-500" />
                Maxfiylik siyosati
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
