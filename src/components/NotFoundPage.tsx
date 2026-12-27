import React from "react";
import { ArrowLeft, Sparkles } from "lucide-react";

interface NotFoundPageProps {
  theme: "light" | "dark";
  pathname: string;
  onNavigate: (path: string) => void;
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({
  theme,
  pathname,
  onNavigate,
}) => {
  const isLight = theme === "light";
  return (
    <div className="min-h-screen w-full soft-canvas flex flex-col items-center justify-center px-6 text-center">
      <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center mb-5">
        <Sparkles className="h-5 w-5" />
      </div>
      <p className="font-mono tabular-nums text-[13px] text-slate-500 dark:text-slate-400 mb-2">
        404 · {pathname}
      </p>
      <h1
        className={`text-[28px] font-bold tracking-tight mb-2 ${
          isLight ? "text-slate-900" : "text-slate-50"
        }`}
      >
        Sahifa topilmadi
      </h1>
      <p
        className={`text-[14px] max-w-sm mb-7 ${
          isLight ? "text-slate-500" : "text-slate-400"
        }`}
      >
        Siz qidirayotgan manzil mavjud emas yoki ko‘chirilgan bo‘lishi mumkin.
      </p>
      <button
        type="button"
        onClick={() => onNavigate("/")}
        className="min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[14px] font-medium flex items-center gap-2 transition cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Bosh sahifaga qaytish</span>
      </button>
    </div>
  );
};
