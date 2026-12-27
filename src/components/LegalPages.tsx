import React from "react";
import { ArrowLeft, Moon, Sparkles, Sun } from "lucide-react";

interface LegalPageProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

function LegalShell({
  active,
  title,
  updatedAt,
  theme,
  onToggleTheme,
  onNavigate,
  children,
}: {
  active: "terms" | "privacy";
  title: string;
  updatedAt: string;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}) {
  const isLight = theme === "light";
  return (
    <div className="min-h-screen w-full soft-canvas flex flex-col">
      <header
        className={`sticky top-0 z-20 h-16 px-4 sm:px-6 flex items-center justify-between border-b soft-glass ${
          isLight ? "border-slate-900/[0.06]" : "border-white/[0.06]"
        }`}
      >
        <div className="flex items-center gap-4 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className={`flex items-center gap-2.5 font-semibold text-[15px] cursor-pointer whitespace-nowrap shrink-0 ${
              isLight ? "text-slate-900" : "text-slate-100"
            }`}
          >
            <span className="h-8 w-8 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4" />
            </span>
            <span>OsonAI</span>
          </button>

          <nav className="hidden sm:flex items-center gap-4 text-[13px] font-medium">
            <button
              type="button"
              onClick={() => onNavigate("/terms")}
              className={`cursor-pointer whitespace-nowrap transition ${
                active === "terms"
                  ? "text-blue-600 dark:text-blue-400"
                  : isLight
                    ? "text-slate-500 hover:text-slate-900"
                    : "text-slate-400 hover:text-slate-100"
              }`}
            >
              Shartlar
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/privacy")}
              className={`cursor-pointer whitespace-nowrap transition ${
                active === "privacy"
                  ? "text-blue-600 dark:text-blue-400"
                  : isLight
                    ? "text-slate-500 hover:text-slate-900"
                    : "text-slate-400 hover:text-slate-100"
              }`}
            >
              Maxfiylik
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate("/")}
            className={`min-h-[40px] px-3 rounded-xl text-[13px] font-medium flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              isLight
                ? "text-slate-600 hover:bg-slate-900/[0.05] hover:text-slate-900"
                : "text-slate-300 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Chat</span>
          </button>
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
        </div>
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-5 sm:px-6 py-10 sm:py-14">
        <div className="mb-10 pb-6 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
          <p className={`text-[12px] mb-2 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
            OsonAI · Oxirgi yangilanish: {updatedAt}
          </p>
          <h1
            className={`text-[28px] sm:text-[36px] font-bold tracking-tight text-balance ${
              isLight ? "text-slate-900" : "text-slate-50"
            }`}
          >
            {title}
          </h1>
          <div className="sm:hidden mt-4 flex items-center gap-4 text-[13px] font-medium">
            <button
              type="button"
              onClick={() => onNavigate("/terms")}
              className={`cursor-pointer ${
                active === "terms"
                  ? "text-blue-600 dark:text-blue-400 underline"
                  : "text-slate-500"
              }`}
            >
              Foydalanish shartlari
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/privacy")}
              className={`cursor-pointer ${
                active === "privacy"
                  ? "text-blue-600 dark:text-blue-400 underline"
                  : "text-slate-500"
              }`}
            >
              Maxfiylik siyosati
            </button>
          </div>
        </div>

        <article
          className={`space-y-8 text-[15px] leading-[1.7] max-w-[68ch] ${
            isLight ? "text-slate-700" : "text-slate-300"
          }`}
        >
          {children}
        </article>
      </main>

      <footer
        className={`py-6 px-5 border-t text-center text-[12px] ${
          isLight
            ? "border-slate-900/[0.06] text-slate-500"
            : "border-white/[0.06] text-slate-400"
        }`}
      >
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button type="button" onClick={() => onNavigate("/login")} className="hover:underline cursor-pointer">
            Kirish
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => onNavigate("/register")} className="hover:underline cursor-pointer">
            Ro‘yxatdan o‘tish
          </button>
          <span aria-hidden="true">·</span>
          <a href="https://t.me/osonaiuzbot" target="_blank" rel="noopener noreferrer" className="hover:underline">
            @osonaiuzbot
          </a>
        </div>
      </footer>
    </div>
  );
}

export const TermsPage: React.FC<LegalPageProps> = ({
  theme,
  onToggleTheme,
  onNavigate,
}) => {
  const headingClass =
    theme === "light"
      ? "text-[18px] font-semibold text-slate-900 mb-2"
      : "text-[18px] font-semibold text-slate-100 mb-2";

  return (
    <LegalShell
      active="terms"
      title="Foydalanish shartlari"
      updatedAt="2026-yil 24-dekabr"
      theme={theme}
      onToggleTheme={onToggleTheme}
      onNavigate={onNavigate}
    >
      <section>
        <h2 className={headingClass}>1. Umumiy qoidalar</h2>
        <p>
          OsonAI (oson-ai.uz) — o‘zbek, rus va ingliz tillarida ishlovchi sun’iy intellekt
          yordamchisi platformasidir. Platformadan foydalanish orqali siz ushbu shartlarga rozilik
          bildirasiz.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>2. Akkauntlar va xavfsizlik</h2>
        <p>
          Siz platformadan mehmon sifatida ham, Google, Telegram bot tasdiqlashi yoki email/parol
          orqali akkaunt ochib ham foydalanishingiz mumkin. Akkauntingiz paroli va tasdiqlash
          kodlarini uchinchi shaxslarga bermaslik sizning mas’uliyatingizdir.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>3. Ruxsat etilmagan foydalanish</h2>
        <p>
          Platformadan qonunga zid, zararli, haqoratli, aldamchi yoki boshqa shaxslarning
          huquqlarini buzadigan kontent yaratish, shuningdek tizimga haddan tashqari yuklama
          berish va ruxsatsiz kirishga urinish taqiqlanadi.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>4. Sun’iy intellekt javoblari</h2>
        <p>
          OsonAI yaratgan matn, kod, vektor tasvir va ovozli fayllar yordamchi xarakterga ega.
          AI ba’zan xatoga yo‘l qo‘yishi mumkin, shuning uchun muhim huquqiy, tibbiy yoki moliyaviy
          qarorlardan oldin ma’lumotni mustaqil tekshirishingiz tavsiya etiladi.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>5. Bepul xizmat va cheklovlar</h2>
        <p>
          Platforma imkoniyatlari va ovoz yaratish xizmati texnik limitlar doirasida bepul taqdim
          etiladi. Biz xizmat sifatini yaxshilash uchun funksiyalar va kunlik limitlarga o‘zgartirish
          kiritishimiz mumkin.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>6. Bog‘lanish</h2>
        <p>
          Savol yoki takliflaringiz bo‘lsa, rasmiy Telegram botimiz orqali murojaat qilishingiz
          mumkin:{" "}
          <a
            href="https://t.me/osonaiuzbot"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            @osonaiuzbot
          </a>
          .
        </p>
      </section>
    </LegalShell>
  );
};

export const PrivacyPage: React.FC<LegalPageProps> = ({
  theme,
  onToggleTheme,
  onNavigate,
}) => {
  const headingClass =
    theme === "light"
      ? "text-[18px] font-semibold text-slate-900 mb-2"
      : "text-[18px] font-semibold text-slate-100 mb-2";

  return (
    <LegalShell
      active="privacy"
      title="Maxfiylik siyosati"
      updatedAt="2026-yil 24-dekabr"
      theme={theme}
      onToggleTheme={onToggleTheme}
      onNavigate={onNavigate}
    >
      <section>
        <h2 className={headingClass}>1. Qanday ma’lumotlar yig‘iladi</h2>
        <p>
          Biz faqat xizmat ishlashi uchun zarur bo‘lgan minimal ma’lumotlarni qayta ishlaymiz:
          Google yoki email orqali kirganingizda — ism, email va profil rasmi; Telegram orqali
          kirganingizda — Telegram ID, ism va (mavjud bo‘lsa) foydalanuvchi nomi (`@username`).
        </p>
      </section>

      <section>
        <h2 className={headingClass}>2. Suhbatlar va fayllar saqlanishi</h2>
        <p>
          Mehmon sifatida foydalanganda suhbatlaringiz qurilmangiz xotirasida saqlanadi. Google
          yoki email akkauntiga kirganingizda suhbatlar, Gems va loyihalar bulutdagi shaxsiy
          bo‘limingizda saqlanadi va faqat o‘z akkauntingiz bilan ochiladi.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>3. Ovoz va tasvir yaratish</h2>
        <p>
          Ovozli MP3 yaratish yoki vektor rasm so‘rovlari faqat javob tayyorlash uchun qayta
          ishlanadi. Tayyor MP3 fayllar qurilmangizga to‘g‘ridan-to‘g‘ri yuklab olinadi.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>4. Ma’lumotlarni himoya qilish</h2>
        <p>
          Telegram kirish kodlari bir martalik bo‘lib, 5 daqiqa ichida amal qiladi va serverda
          himoyalangan tarzda tekshiriladi. Shaxsiy ma’lumotlaringiz reklama maqsadlarida uchinchi
          tomonlarga sotilmaydi.
        </p>
      </section>

      <section>
        <h2 className={headingClass}>5. Foydalanuvchi huquqlari</h2>
        <p>
          Siz istalgan vaqtda suhbatlaringizni o‘chirishingiz, akkauntdan chiqishingiz yoki
          Telegram/Google bog‘lanishini to‘xtatishingiz mumkin. Ma’lumotlarni o‘chirish bo‘yicha
          so‘rov yuborish uchun{" "}
          <a
            href="https://t.me/osonaiuzbot"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline"
          >
            @osonaiuzbot
          </a>{" "}
          orqali bog‘laning.
        </p>
      </section>
    </LegalShell>
  );
};
