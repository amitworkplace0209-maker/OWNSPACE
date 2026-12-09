import { cn } from "cn";

/** A small, code-drawn Vishnu-inspired emblem with a calm, looping aura. */
export function VishnuAura({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="Lord Vishnu inspired animated emblem" className={cn("relative inline-flex shrink-0 items-center justify-center", className)}>
      <span aria-hidden="true" className="absolute inset-0 rounded-full bg-sky-500/20 blur-xl motion-safe:animate-pulse" />
      <svg viewBox="0 0 120 120" className="relative size-full overflow-visible drop-shadow-[0_8px_18px_rgba(14,165,233,0.25)]">
        <defs>
          <radialGradient id="vishnu-aura" cx="50%" cy="38%" r="70%"><stop offset="0" stopColor="#dbeafe" /><stop offset="0.6" stopColor="#38bdf8" stopOpacity=".26" /><stop offset="1" stopColor="#f59e0b" stopOpacity=".08" /></radialGradient>
          <linearGradient id="vishnu-gold" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fef3c7" /><stop offset=".5" stopColor="#fbbf24" /><stop offset="1" stopColor="#b45309" /></linearGradient>
          <linearGradient id="vishnu-blue" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#60a5fa" /><stop offset="1" stopColor="#1d4ed8" /></linearGradient>
        </defs>
        <circle cx="60" cy="60" r="54" fill="url(#vishnu-aura)" stroke="#fbbf24" strokeOpacity=".55" />
        <g className="origin-center motion-safe:animate-[spin_24s_linear_infinite]" style={{ transformOrigin: "60px 60px" }} fill="none" stroke="url(#vishnu-gold)" strokeWidth="2">
          <circle cx="60" cy="60" r="43" strokeDasharray="3 7" />
          <circle cx="60" cy="60" r="35" strokeOpacity=".7" />
          <path d="M60 18v8m0 68v8M18 60h8m68 0h8M30 30l6 6m48 48 6 6m0-60-6 6m-48 48-6 6" />
        </g>
        {/* four symbolic arms */}
        <g stroke="url(#vishnu-blue)" strokeWidth="7" strokeLinecap="round" fill="none">
          <path d="M43 51 28 37M77 51l15-14M42 66 27 82M78 66l15 16" />
        </g>
        {/* conch, lotus, gada and chakra */}
        <path d="M20 32c-5 2-5 9 0 11l8-6-8-5Zm75 0 7 3v11l-7-4c-3-3-3-7 0-10ZM20 84c4-7 9-7 13 0-4 8-9 8-13 0Zm67 2 9-5v18l-9-5z" fill="url(#vishnu-gold)" stroke="#92400e" strokeWidth=".6" />
        {/* crown, face and blue form */}
        <path d="M43 43 48 27l12 9 12-9 5 16-7 5H50z" fill="url(#vishnu-gold)" stroke="#92400e" strokeWidth="1.2" />
        <path d="M60 33v-7m-5 9 5-10 5 10" fill="none" stroke="#fff7ed" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M38 60c0-13 9-20 22-20s22 7 22 20v13c0 15-10 24-22 24S38 88 38 73z" fill="url(#vishnu-blue)" stroke="#1e40af" strokeWidth="1.2" />
        <path d="M50 57h3m14 0h3m-10 4v7m-7 6c4 4 10 4 14 0" fill="none" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round" />
        <path d="M48 45h24" stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="60" cy="50" r="2" fill="#fbbf24" />
      </svg>
    </span>
  );
}
