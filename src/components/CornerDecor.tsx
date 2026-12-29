interface MughalCornerSvgProps {
  strokeColor: string;
  dotColor: string;
}

function MughalCornerSvg({ strokeColor, dotColor }: MughalCornerSvgProps) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full"
      aria-hidden="true"
    >
      {/* Delicate outer double-line corner frame */}
      <path
        d="M12 222 V28 C12 19 19 12 28 12 H222"
        stroke={strokeColor}
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M20 202 V32 C20 25 25 20 32 20 H202"
        stroke={strokeColor}
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeDasharray="2 4"
      />

      {/* Mughal scalloped inner arch accent */}
      <path
        d="M20 108 C38 106 54 96 68 82 C82 68 96 54 108 20"
        stroke={strokeColor}
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M20 124 C45 118 66 105 84 86 C103 67 116 46 124 20"
        stroke={strokeColor}
        strokeWidth="0.9"
        strokeLinecap="round"
      />

      {/* Corner Lotus / Rosette Bloom */}
      <g
        stroke={strokeColor}
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M44 44 C34 32 34 22 44 18 C54 22 54 32 44 44 Z" />
        <path d="M44 44 C32 34 22 34 18 44 C22 54 32 54 44 44 Z" />
        <path d="M44 44 C56 34 66 36 68 46 C60 54 52 52 44 44 Z" />
        <path d="M44 44 C34 56 36 66 46 68 C54 60 52 52 44 44 Z" />
        <path d="M44 44 C56 44 64 52 60 60 C52 64 44 56 44 44 Z" />
        <circle cx="44" cy="44" r="5.5" />
      </g>

      {/* Diagonal Paisley (Ambi / Boteh) Motif */}
      <g
        stroke={strokeColor}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M72 72 C88 64 106 72 110 88 C113 101 104 114 91 112 C78 110 74 96 81 86 C86 79 95 81 96 89 C97 95 91 98 88 94" />
        <path d="M76 76 C84 72 95 76 100 84" strokeWidth="0.85" />
        <path
          d="M108 106 C115 108 119 114 116 120 C110 119 107 113 108 106 Z"
          strokeWidth="1"
        />
      </g>

      {/* Top Horizontal Vine + Paisley + Leaves */}
      <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M84 36 C112 24 142 36 172 24 C188 18 202 20 216 14"
          strokeWidth="1.2"
        />
        <path
          d="M126 30 C134 22 146 24 148 33 C149 40 142 45 135 43 C129 41 128 34 134 32 C138 30 141 34 139 37"
          strokeWidth="1.1"
        />
        <path
          d="M106 31 C102 22 108 16 116 19 C115 26 111 30 106 31 Z"
          strokeWidth="1"
        />
        <path
          d="M114 33 C118 41 124 44 128 39 C124 34 119 32 114 33 Z"
          strokeWidth="1"
        />
        <path
          d="M162 27 C160 18 167 13 174 17 C172 23 167 26 162 27 Z"
          strokeWidth="1"
        />
        <path
          d="M174 25 C178 33 185 35 189 30 C185 25 179 24 174 25 Z"
          strokeWidth="1"
        />
        <path
          d="M196 19 C198 12 205 10 210 14 C206 18 201 20 196 19 Z"
          strokeWidth="0.95"
        />
      </g>

      {/* Left Vertical Vine + Paisley + Leaves */}
      <g stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M36 84 C24 112 36 142 24 172 C18 188 20 202 14 216"
          strokeWidth="1.2"
        />
        <path
          d="M30 126 C22 134 24 146 33 148 C40 149 45 142 43 135 C41 129 34 128 32 134 C30 138 34 141 37 139"
          strokeWidth="1.1"
        />
        <path
          d="M31 106 C22 102 16 108 19 116 C26 115 30 111 31 106 Z"
          strokeWidth="1"
        />
        <path
          d="M33 114 C41 118 44 124 39 128 C34 124 32 119 33 114 Z"
          strokeWidth="1"
        />
        <path
          d="M27 162 C18 160 13 167 17 174 C23 172 26 167 27 162 Z"
          strokeWidth="1"
        />
        <path
          d="M25 174 C33 178 35 185 30 189 C25 185 24 179 25 174 Z"
          strokeWidth="1"
        />
        <path
          d="M19 196 C12 198 10 205 14 210 C18 206 20 201 19 196 Z"
          strokeWidth="0.95"
        />
      </g>

      {/* Secondary Delicate Floral Flourish */}
      <g stroke={strokeColor} strokeWidth="1" strokeLinecap="round">
        <path d="M62 126 C72 122 80 126 84 134" />
        <path d="M126 62 C122 72 126 80 134 84" />
        <circle cx="88" cy="138" r="2.2" />
        <circle cx="138" cy="88" r="2.2" />
      </g>

      {/* Subtle Accent Dots */}
      <g fill={dotColor}>
        <circle cx="44" cy="44" r="2.6" />
        <circle cx="30" cy="30" r="1.8" />
        <circle cx="62" cy="24" r="1.6" />
        <circle cx="24" cy="62" r="1.6" />
        <circle cx="91" cy="91" r="2.2" />
        <circle cx="101" cy="77" r="1.5" />
        <circle cx="77" cy="101" r="1.5" />
        <circle cx="139" cy="34" r="1.8" />
        <circle cx="34" cy="139" r="1.8" />
        <circle cx="156" cy="24" r="1.5" />
        <circle cx="24" cy="156" r="1.5" />
        <circle cx="188" cy="20" r="1.4" />
        <circle cx="20" cy="188" r="1.4" />
        <circle cx="222" cy="12" r="2" />
        <circle cx="12" cy="222" r="2" />
        <circle cx="118" cy="118" r="1.8" />
      </g>
    </svg>
  );
}

interface CornerDecorProps {
  /**
   * "beige" (default): fixed across the beige page background in maroon + gold (~22% opacity)
   * "maroon": positioned absolutely inside maroon sections (Hero) in gold + beige (~34% opacity)
   */
  variant?: "beige" | "maroon";
}

export function CornerDecor({ variant = "beige" }: CornerDecorProps) {
  if (variant === "maroon") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden select-none"
      >
        {/* Top-Left */}
        <div className="corner-ornament-maroon absolute left-2 top-2 sm:left-4 sm:top-4">
          <MughalCornerSvg strokeColor="var(--gold)" dotColor="var(--beige)" />
        </div>

        {/* Top-Right */}
        <div className="corner-ornament-maroon absolute right-2 top-2 sm:right-4 sm:top-4 [transform:scaleX(-1)]">
          <MughalCornerSvg strokeColor="var(--gold)" dotColor="var(--beige)" />
        </div>

        {/* Bottom-Left (above curved transition wave) */}
        <div className="corner-ornament-maroon absolute left-2 bottom-10 sm:left-4 sm:bottom-14 [transform:scaleY(-1)]">
          <MughalCornerSvg strokeColor="var(--gold)" dotColor="var(--beige)" />
        </div>

        {/* Bottom-Right (above curved transition wave) */}
        <div className="corner-ornament-maroon absolute right-2 bottom-10 sm:right-4 sm:bottom-14 [transform:scale(-1,-1)]">
          <MughalCornerSvg strokeColor="var(--gold)" dotColor="var(--beige)" />
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
    >
      {/* Top-Left (safely below sticky announcement bar + navbar) */}
      <div className="corner-ornament-beige fixed left-1.5 sm:left-3 top-[116px] sm:top-[120px]">
        <MughalCornerSvg strokeColor="var(--maroon)" dotColor="var(--gold)" />
      </div>

      {/* Top-Right (mirrored horizontally) */}
      <div className="corner-ornament-beige fixed right-1.5 sm:right-3 top-[116px] sm:top-[120px] [transform:scaleX(-1)]">
        <MughalCornerSvg strokeColor="var(--maroon)" dotColor="var(--gold)" />
      </div>

      {/* Bottom-Left (mirrored vertically) */}
      <div className="corner-ornament-beige fixed left-1.5 sm:left-3 bottom-2 sm:bottom-3 [transform:scaleY(-1)]">
        <MughalCornerSvg strokeColor="var(--maroon)" dotColor="var(--gold)" />
      </div>

      {/* Bottom-Right (mirrored horizontally + vertically, behind WhatsApp button) */}
      <div className="corner-ornament-beige fixed right-1.5 sm:right-3 bottom-2 sm:bottom-3 [transform:scale(-1,-1)]">
        <MughalCornerSvg strokeColor="var(--maroon)" dotColor="var(--gold)" />
      </div>
    </div>
  );
}
