function CarIllustration({ category, accentColor = "#2563eb" }) {
  const isSuv = category === "SUV";
  const isHatch = category === "Hatchback";

  return (
    <div
      className="grid h-44 place-items-center p-4"
      style={{
        background: `linear-gradient(135deg, ${accentColor}16 0%, ${accentColor}06 100%)`,
      }}
    >
      <svg
        viewBox="0 0 320 140"
        className="h-auto w-full max-w-[260px]"
        role="img"
        aria-label={`${category} vehicle illustration`}
      >
        <ellipse cx="160" cy="118" rx="115" ry="9" fill="#0f172a" opacity="0.08" />

        {isSuv ? (
          <path
            d="M42 94 L50 64 Q54 52 72 48 L114 34 Q130 28 158 28 L224 28 Q242 28 252 44 L268 62 Q284 66 286 82 L286 96 Q286 102 276 102 L48 102 Q40 102 42 94 Z"
            fill={accentColor}
          />
        ) : isHatch ? (
          <path
            d="M48 94 L56 66 Q60 54 78 50 L114 34 Q132 28 164 28 L210 28 Q230 28 242 46 L258 64 Q274 68 276 84 L276 96 Q276 102 266 102 L54 102 Q46 102 48 94 Z"
            fill={accentColor}
          />
        ) : (
          <path
            d="M36 94 L44 68 Q48 56 68 52 L112 34 Q130 28 166 28 L206 28 Q228 28 246 48 L272 62 Q288 68 290 84 L290 96 Q290 102 280 102 L44 102 Q34 102 36 94 Z"
            fill={accentColor}
          />
        )}

        <path
          d={
            isSuv
              ? "M114 40 L158 38 L220 38 Q234 38 242 52 L246 60 L102 60 Z"
              : isHatch
              ? "M114 40 L162 38 L206 38 Q222 38 232 54 L236 60 L102 60 Z"
              : "M112 40 L164 38 L204 38 Q220 38 234 54 L238 60 L98 60 Z"
          }
          fill="#e0f2fe"
          opacity="0.92"
        />

        <line x1="164" y1="38" x2="164" y2="60" stroke={accentColor} strokeWidth="4" />

        <rect x="268" y="72" width="16" height="8" rx="3" fill="#fef08a" />
        <rect x="40" y="72" width="12" height="8" rx="3" fill="#fca5a5" />

        <circle cx="92" cy="102" r="20" fill="#0f172a" />
        <circle cx="92" cy="102" r="11" fill="#cbd5e1" />
        <circle cx="92" cy="102" r="4" fill="#475569" />

        <circle cx="232" cy="102" r="20" fill="#0f172a" />
        <circle cx="232" cy="102" r="11" fill="#cbd5e1" />
        <circle cx="232" cy="102" r="4" fill="#475569" />
      </svg>
    </div>
  );
}

export default CarIllustration;
