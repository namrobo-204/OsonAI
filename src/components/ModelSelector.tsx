import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Zap, Sparkles, Brain } from "lucide-react";
import { OSON_MODELS, OsonModel } from "../utils/models";

interface ModelSelectorProps {
  selectedModelId: OsonModel["id"];
  onSelectModel: (id: OsonModel["id"]) => void;
  theme: "light" | "dark";
}

function ModelIcon({ id, className }: { id: OsonModel["id"]; className?: string }) {
  if (id === "oson-fast") return <Zap className={className} />;
  if (id === "oson-deep") return <Brain className={className} />;
  return <Sparkles className={className} />;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selectedModelId,
  onSelectModel,
  theme,
}) => {
  const isLight = theme === "light";
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const activeModel = OSON_MODELS.find((m) => m.id === selectedModelId) || OSON_MODELS[1];

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98] ${
          isLight
            ? "hover:bg-slate-900/[0.055] text-slate-700 hover:text-slate-900"
            : "hover:bg-white/[0.075] text-slate-200 hover:text-white"
        }`}
        title="Modelni tanlash"
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <ModelIcon
          id={activeModel.id}
          className={`h-3.5 w-3.5 ${
            activeModel.id === "oson-fast"
              ? "text-sky-500"
              : activeModel.id === "oson-deep"
                ? "text-indigo-500 dark:text-indigo-400"
                : "text-blue-500 dark:text-blue-400"
          }`}
        />
        <span>{activeModel.name}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 opacity-60 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            role="listbox"
            className={`absolute left-0 top-full mt-2 w-72 rounded-2xl p-1.5 z-40 border shadow-[var(--shadow-card)] backdrop-blur-xl ${
              isLight
                ? "bg-white/95 border-slate-900/[0.08]"
                : "bg-[#1a1e27]/95 border-white/[0.09]"
            }`}
          >
            <div className="px-3 pt-2 pb-1.5">
              <span
                className={`text-[11px] font-medium ${
                  isLight ? "text-slate-400" : "text-slate-500"
                }`}
              >
                OsonAI modelini tanlang
              </span>
            </div>

            {OSON_MODELS.map((model) => {
              const isSelected = model.id === selectedModelId;
              return (
                <button
                  key={model.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelectModel(model.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-xl flex items-start justify-between gap-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? isLight
                        ? "bg-blue-600/[0.08]"
                        : "bg-blue-400/[0.12]"
                      : isLight
                        ? "hover:bg-slate-900/[0.045]"
                        : "hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`mt-0.5 h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
                        model.id === "oson-fast"
                          ? isLight
                            ? "bg-sky-500/12 text-sky-600"
                            : "bg-sky-400/15 text-sky-300"
                          : model.id === "oson-deep"
                            ? isLight
                              ? "bg-indigo-500/12 text-indigo-600"
                              : "bg-indigo-400/15 text-indigo-300"
                            : isLight
                              ? "bg-blue-500/12 text-blue-600"
                              : "bg-blue-400/15 text-blue-300"
                      }`}
                    >
                      <ModelIcon id={model.id} className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[13px] font-semibold ${
                            isLight ? "text-slate-900" : "text-slate-100"
                          }`}
                        >
                          {model.name}
                        </span>
                        <span
                          className={`text-[11px] ${
                            isLight ? "text-slate-400" : "text-slate-500"
                          }`}
                        >
                          {model.hint}
                        </span>
                      </div>
                      <p
                        className={`text-[12px] leading-snug mt-0.5 ${
                          isLight ? "text-slate-500" : "text-slate-400"
                        }`}
                      >
                        {model.description}
                      </p>
                    </div>
                  </div>

                  {isSelected && (
                    <Check className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-1 stroke-[2.5]" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
