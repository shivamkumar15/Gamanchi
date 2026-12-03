export function NavSprigLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M11 29C12.5 22 16.5 14.5 24.5 8"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M15 21C11 20 8.5 16.5 9.5 12.5C13.5 12.5 16.5 15.5 15 21Z"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      <path
        d="M18.5 15.5C15.5 14 14 10.5 15.5 7C19 8 21 11 18.5 15.5Z"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      <path
        d="M16.8 21.5C20.5 22.5 24 20.5 25.5 17C22 15.5 18 17.5 16.8 21.5Z"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
      <path
        d="M21 15C24.5 15.5 27.5 13 28 9.5C24.5 8.8 21.5 11 21 15Z"
        stroke="currentColor"
        strokeWidth="1.05"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeroCircularSeal() {
  return (
    <div className="hero-seal" aria-hidden="true">
      <svg className="hero-seal-ring" viewBox="0 0 120 120" width="98" height="98">
        <defs>
          <path
            id="sealPath"
            d="M 60, 60 m -42, 0 a 42,42 0 1,1 84,0 a 42,42 0 1,1 -84,0"
          />
        </defs>
        <text
          fill="currentColor"
          fontSize="7.4"
          fontWeight="500"
          letterSpacing="3.1"
          fontFamily="var(--sans)"
        >
          <textPath href="#sealPath" startOffset="0%">
            NATURE&apos;S CARE • IN EVERY BAR •
          </textPath>
        </text>
      </svg>
      <svg className="hero-seal-leaf" width="28" height="28" viewBox="0 0 28 28" fill="none">
        <path
          d="M8 21C10 15 14 10 21 6"
          stroke="currentColor"
          strokeWidth="1.05"
          strokeLinecap="round"
        />
        <path
          d="M12.5 14.5C9.5 13.5 8 10.5 9.2 8C12 8.2 14 10.5 12.5 14.5Z"
          stroke="currentColor"
          strokeWidth="0.95"
        />
        <path
          d="M14.5 15C17.5 16 20 14 21 11C18.2 10 15.5 11.8 14.5 15Z"
          stroke="currentColor"
          strokeWidth="0.95"
        />
      </svg>
    </div>
  );
}

export function CornerBotanicalSprig({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="176"
      height="132"
      viewBox="0 0 176 132"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 124C38 96 74 72 138 34"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
      />
      <path
        d="M44 96C34 78 36 58 50 48C62 60 60 80 44 96Z"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M78 72C68 58 72 40 86 30C96 42 94 60 78 72Z"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M62 84C82 92 104 88 118 74C102 64 80 68 62 84Z"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M104 54C122 58 142 52 152 38C136 30 116 38 104 54Z"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M126 39C128 24 139 14 154 12C154 27 142 37 126 39Z"
        stroke="currentColor"
        strokeWidth="1.05"
      />
    </svg>
  );
}

export function StoryBranchArt({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      width="220"
      height="260"
      viewBox="0 0 220 260"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M214 18C170 46 132 94 114 164C104 202 108 232 118 250"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M168 58C144 48 118 54 104 72C126 84 152 78 168 58Z"
        fill="rgba(78, 92, 58, 0.14)"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M142 96C116 92 94 104 84 126C108 134 132 120 142 96Z"
        fill="rgba(78, 92, 58, 0.12)"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M126 138C148 146 172 138 186 118C164 108 140 116 126 138Z"
        fill="rgba(78, 92, 58, 0.14)"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M114 180C138 194 166 190 184 172C162 158 134 162 114 180Z"
        fill="rgba(78, 92, 58, 0.10)"
        stroke="currentColor"
        strokeWidth="1.05"
      />
      <path
        d="M114 196C90 198 70 212 64 234C88 236 108 220 114 196Z"
        fill="rgba(78, 92, 58, 0.12)"
        stroke="currentColor"
        strokeWidth="1.05"
      />
    </svg>
  );
}

export function LotusOrbitEmblem() {
  return (
    <div className="lotus-emblem" aria-hidden="true">
      <svg width="240" height="240" viewBox="0 0 240 240" fill="none">
        <circle
          cx="120"
          cy="120"
          r="94"
          stroke="currentColor"
          strokeWidth="0.75"
          strokeDasharray="2 3"
          opacity="0.45"
        />
        <circle cx="120" cy="120" r="78" stroke="currentColor" strokeWidth="0.65" opacity="0.28" />
        {/* Orbit sparkles */}
        <path
          d="M120 20L121.8 25.2L127 27L121.8 28.8L120 34L118.2 28.8L113 27L118.2 25.2Z"
          fill="currentColor"
          opacity="0.75"
        />
        <path
          d="M198 92L199.3 95.7L203 97L199.3 98.3L198 102L196.7 98.3L193 97L196.7 95.7Z"
          fill="currentColor"
          opacity="0.6"
        />
        <path
          d="M44 150L45.3 153.7L49 155L45.3 156.3L44 160L42.7 156.3L39 155L42.7 153.7Z"
          fill="currentColor"
          opacity="0.6"
        />
        {/* Botanical lotus */}
        <path
          d="M120 74C131 92 134 114 120 138C106 114 109 92 120 74Z"
          stroke="currentColor"
          strokeWidth="1.15"
        />
        <path
          d="M120 138C138 122 152 100 148 82C132 90 122 110 120 138Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <path
          d="M120 138C102 122 88 100 92 82C108 90 118 110 120 138Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <path
          d="M120 138C144 134 166 118 168 98C148 102 130 118 120 138Z"
          stroke="currentColor"
          strokeWidth="1.05"
        />
        <path
          d="M120 138C96 134 74 118 72 98C92 102 110 118 120 138Z"
          stroke="currentColor"
          strokeWidth="1.05"
        />
        <path
          d="M120 138C148 144 170 138 176 122C154 118 134 126 120 138Z"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.85"
        />
        <path
          d="M120 138C92 144 70 138 64 122C86 118 106 126 120 138Z"
          stroke="currentColor"
          strokeWidth="1"
          opacity="0.85"
        />
        <path d="M120 138V166" stroke="currentColor" strokeWidth="1" opacity="0.7" />
        <path
          d="M120 166L121.6 170.4L126 172L121.6 173.6L120 178L118.4 173.6L114 172L118.4 170.4Z"
          fill="currentColor"
          opacity="0.75"
        />
      </svg>
    </div>
  );
}
