import { photos, type PhotoKey } from "@/lib/photos";
import { cn } from "@/lib/utils";

/**
 * Renders a zero-network, 3D-inspired procedural architectural diorama matching DeutschAI's
 * emerald, champagne-gold, ivory and terracotta aesthetic. Never emits an `<img>` tag, so
 * broken image icons or `/_next/image` failures can never occur. Serves as an instant 0ms
 * first-paint canvas behind lazy WebGL scenes and as crisp artwork on compact cards.
 */
export function PhotoPanel({
  photo,
  className,
  decorative = false,
}: {
  photo: PhotoKey;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** The scene is mood only (the text beside it says what matters): hidden from screen readers. */
  decorative?: boolean;
}) {
  const entry = photos[photo];
  return (
    <div
      className={cn("relative overflow-hidden bg-sidebar", className)}
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": entry.alt })}
    >
      <ArchitecturalDiorama variant={photo} />
    </div>
  );
}

const SKY_BACKDROPS: Record<PhotoKey, string> = {
  landing:
    "radial-gradient(circle at 76% 30%, rgba(240,200,147,0.58) 0%, rgba(215,181,109,0.22) 28%, transparent 56%), linear-gradient(180deg, #102B23 0%, #173C30 34%, #2F5A4B 62%, #C9A981 100%)",
  auth:
    "radial-gradient(circle at 68% 24%, rgba(215,181,109,0.42) 0%, rgba(95,143,124,0.18) 34%, transparent 60%), linear-gradient(180deg, #0C2019 0%, #15362B 45%, #234E40 76%, #132C24 100%)",
  onboarding:
    "radial-gradient(circle at 28% 26%, rgba(242,184,128,0.46) 0%, rgba(215,181,109,0.18) 32%, transparent 58%), linear-gradient(180deg, #122E25 0%, #1E4739 42%, #3B6857 74%, #1A3A2E 100%)",
  village:
    "radial-gradient(circle at 78% 26%, rgba(240,200,147,0.48) 0%, transparent 52%), linear-gradient(180deg, #173C30 0%, #275344 55%, #8BA48E 100%)",
  station:
    "radial-gradient(circle at 74% 24%, rgba(215,181,109,0.45) 0%, transparent 50%), linear-gradient(180deg, #133228 0%, #244C3F 58%, #5D7B6C 100%)",
  culture:
    "radial-gradient(circle at 72% 28%, rgba(232,196,142,0.42) 0%, transparent 52%), linear-gradient(180deg, #16362C 0%, #2B5949 56%, #748E7E 100%)",
  skyline:
    "radial-gradient(circle at 80% 22%, rgba(215,181,109,0.4) 0%, transparent 48%), linear-gradient(180deg, #0F2720 0%, #1A4034 55%, #375E50 100%)",
  university:
    "radial-gradient(circle at 70% 22%, rgba(240,200,147,0.52) 0%, transparent 54%), linear-gradient(180deg, #112D24 0%, #224B3D 52%, #9B9882 100%)",
};

function ArchitecturalDiorama({ variant }: { variant: PhotoKey }) {
  return (
    <div
      className="absolute inset-0 size-full"
      style={{ background: SKY_BACKDROPS[variant] }}
      aria-hidden
    >
      {variant === "auth" ? (
        <CathedralIllustration />
      ) : variant === "onboarding" ? (
        <ValleyIllustration />
      ) : variant === "station" ? (
        <StationIllustration />
      ) : variant === "culture" ? (
        <CultureIllustration />
      ) : variant === "skyline" ? (
        <SkylineIllustration />
      ) : variant === "university" ? (
        <UniversityIllustration />
      ) : (
        <TownIllustration />
      )}
    </div>
  );
}

/**
 * Gabled houses, a church tower and a castle on a hill, rendered in layered 3D-lit facets on
 * twilight emerald with a glowing alpine sun. No SVG `<defs>` IDs so it can mount multiple times.
 */
export function TownIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMax slice"
      className={cn("absolute inset-0 size-full", className)}
      aria-hidden
    >
      {/* Distant twilight stars */}
      <g fill="#FFF7E6" opacity="0.65">
        <circle cx="52" cy="64" r="1.4" />
        <circle cx="118" cy="42" r="1.8" />
        <circle cx="196" cy="78" r="1.2" />
        <circle cx="242" cy="48" r="1.5" />
        <circle cx="348" cy="68" r="1.7" />
        <circle cx="84" cy="116" r="1.1" />
      </g>
      {/* Alpine sun halo */}
      <circle cx="298" cy="154" r="76" fill="#F0C893" opacity="0.14" />
      <circle cx="298" cy="154" r="52" fill="#E8C083" opacity="0.26" />
      <circle cx="298" cy="154" r="34" fill="#F5D9A6" opacity="0.92" />
      {/* Distant alpine peaks */}
      <path d="M-20 310 L58 214 L126 274 L198 192 L276 266 L348 202 L420 286 V500 H-20Z" fill="#23483C" opacity="0.68" />
      <path d="M-20 326 L88 242 L152 288 L244 228 L322 276 L420 232 V500 H-20Z" fill="#1C3F33" opacity="0.82" />
      {/* Castle hill & Burg silhouette */}
      <path d="M0 324 C74 282 146 270 218 292 C282 312 340 278 400 264 V500 H0Z" fill="#17382D" />
      {/* Castle Keep & Turrets */}
      <g>
        <rect x="262" y="218" width="46" height="58" fill="#E6DAC4" />
        <rect x="292" y="218" width="16" height="58" fill="#C4B69E" />
        <polygon points="258,218 285,186 312,218" fill="#B85C38" />
        {/* Left & right watchtowers */}
        <rect x="242" y="232" width="18" height="48" fill="#DDD0B8" />
        <polygon points="239,232 251,204 263,232" fill="#5F8F7C" />
        <rect x="310" y="226" width="20" height="54" fill="#CFC1A8" />
        <polygon points="307,226 320,196 333,226" fill="#5F8F7C" />
        {/* Lit castle windows */}
        <g fill="#F4CC7B">
          <rect x="272" y="234" width="6" height="10" rx="1" />
          <rect x="286" y="234" width="6" height="10" rx="1" />
          <rect x="248" y="246" width="5" height="9" rx="1" />
          <rect x="317" y="240" width="6" height="10" rx="1" />
        </g>
      </g>
      {/* Foreground half-timbered street & Kirche */}
      <g>
        {/* Left gabled Fachwerkhaus */}
        <polygon points="6,500 6,368 48,326 90,368 90,500" fill="#EADCC4" />
        <polygon points="48,326 90,368 90,500 48,500" fill="#D5C4A8" opacity="0.45" />
        <polygon points="0,372 48,322 96,372 88,378 48,336 8,378" fill="#B85C38" />
        <path d="M14 402 H82 M14 438 H82 M48 340 V500 M26 402 L48 368 L70 402" stroke="#4A3527" strokeWidth="2.4" fill="none" />
        {/* Tall center-left house */}
        <polygon points="88,500 88,354 134,310 180,354 180,500" fill="#F2E7D3" />
        <polygon points="82,358 134,306 186,358 178,364 134,320 90,364" fill="#9A4A30" />
        <path d="M96 392 H172 M96 432 H172 M134 324 V500" stroke="#4A3527" strokeWidth="2.2" fill="none" />
        {/* Church spire */}
        <rect x="190" y="274" width="38" height="226" fill="#E3D7C3" />
        <rect x="210" y="274" width="18" height="226" fill="#C7B9A2" />
        <polygon points="184,274 209,192 234,274" fill="#5F8F7C" />
        <path d="M209 192 V174 M203 181 H215" stroke="#F7F2E9" strokeWidth="2" />
        <circle cx="209" cy="296" r="8" fill="#F4CC7B" />
        {/* Right houses */}
        <polygon points="232,500 232,374 274,334 316,374 316,500" fill="#E8C9B5" />
        <polygon points="226,378 274,330 322,378 314,384 274,344 234,384" fill="#B85C38" />
        <polygon points="314,500 314,358 358,318 402,358 402,500" fill="#D9DED3" />
        <polygon points="308,362 358,314 408,362 400,368 358,328 316,368" fill="#4F5A55" />
      </g>
      {/* Glowing golden windows */}
      <g fill="#F4CC7B">
        <rect x="24" y="410" width="14" height="18" rx="1.5" />
        <rect x="58" y="410" width="14" height="18" rx="1.5" />
        <rect x="108" y="366" width="14" height="18" rx="1.5" />
        <rect x="146" y="402" width="14" height="18" rx="1.5" />
        <rect x="252" y="396" width="14" height="18" rx="1.5" />
        <rect x="282" y="428" width="14" height="18" rx="1.5" />
        <rect x="336" y="388" width="15" height="20" rx="1.5" />
        <rect x="366" y="388" width="15" height="20" rx="1.5" />
      </g>
      {/* Floating golden fireflies */}
      <g fill="#F7D88B" opacity="0.8">
        <circle cx="66" cy="300" r="2.2" />
        <circle cx="164" cy="276" r="1.8" />
        <circle cx="248" cy="318" r="2.4" />
        <circle cx="342" cy="294" r="2" />
      </g>
    </svg>
  );
}

/** Berliner Dom & River Spree twilight diorama for Auth surfaces. */
function CathedralIllustration() {
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <g fill="#FFF7E6" opacity="0.65">
        <circle cx="64" cy="58" r="1.5" />
        <circle cx="132" cy="88" r="1.2" />
        <circle cx="288" cy="52" r="1.8" />
        <circle cx="346" cy="96" r="1.4" />
      </g>
      {/* Warm dusk moon glow */}
      <circle cx="276" cy="120" r="64" fill="#D7B56D" opacity="0.14" />
      <circle cx="276" cy="120" r="22" fill="#F2D79B" opacity="0.88" />
      {/* Grand central copper-sage cupola */}
      <path d="M136 250 C136 168 264 168 264 250 Z" fill="#5F8F7C" />
      <path d="M200 184 C236 184 264 212 264 250 H200 Z" fill="#467262" />
      {/* Dome ribs & golden lantern finial */}
      <rect x="190" y="146" width="20" height="32" fill="#E3D7C3" />
      <polygon points="186,146 200,116 214,146" fill="#D7B56D" />
      <path d="M200 116 V98 M194 105 H206" stroke="#F4CC7B" strokeWidth="2.2" />
      {/* Side corner towers */}
      <rect x="78" y="232" width="44" height="128" fill="#D7CCBA" />
      <path d="M78 232 C78 196 122 196 122 232 Z" fill="#5F8F7C" />
      <rect x="278" y="232" width="44" height="128" fill="#C2B5A0" />
      <path d="M278 232 C278 196 322 196 322 232 Z" fill="#4B7867" />
      {/* Cathedral facade & classical colonnade */}
      <rect x="64" y="256" width="272" height="108" fill="#E6DCC8" />
      <rect x="200" y="256" width="136" height="108" fill="#CFC3AE" opacity="0.55" />
      <polygon points="140,264 200,236 260,264" fill="#D7CCBA" stroke="#4A3527" strokeWidth="1.5" />
      {/* Warm glowing arched windows */}
      <g fill="#F4CC7B">
        <rect x="94" y="280" width="12" height="26" rx="6" />
        <rect x="158" y="286" width="14" height="32" rx="7" />
        <rect x="193" y="280" width="14" height="38" rx="7" />
        <rect x="228" y="286" width="14" height="32" rx="7" />
        <rect x="294" y="280" width="12" height="26" rx="6" />
      </g>
      {/* Granite Spree embankment */}
      <rect x="0" y="362" width="400" height="16" fill="#8F887C" />
      {/* Shimmering River Spree & golden window reflections */}
      <rect x="0" y="378" width="400" height="122" fill="#102922" />
      <g fill="#D7B56D" opacity="0.28">
        <rect x="86" y="394" width="28" height="4" rx="2" />
        <rect x="150" y="406" width="102" height="5" rx="2.5" />
        <rect x="166" y="424" width="72" height="4" rx="2" />
        <rect x="284" y="398" width="32" height="4" rx="2" />
        <rect x="180" y="444" width="46" height="3" rx="1.5" />
      </g>
    </svg>
  );
}

/** Monschau river valley & stone bridge diorama for Onboarding. */
function ValleyIllustration() {
  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <circle cx="116" cy="134" r="56" fill="#F2B880" opacity="0.18" />
      <circle cx="116" cy="134" r="28" fill="#F5D3A2" opacity="0.9" />
      {/* Sloping valley hills */}
      <path d="M-10 230 L150 296 L-10 360 Z" fill="#234C3E" />
      <path d="M410 212 L224 294 L410 364 Z" fill="#1A3E32" />
      {/* Half-timbered houses along both embankments */}
      <g>
        <polygon points="12,356 12,262 56,226 100,262 100,356" fill="#EFE4D1" />
        <polygon points="6,266 56,222 106,266 98,272 56,236 14,272" fill="#B85C38" />
        <polygon points="300,356 300,254 346,216 392,254 392,356" fill="#E8D8C0" />
        <polygon points="294,258 346,212 398,258 390,264 346,226 302,264" fill="#9A4A30" />
        <rect x="42" y="284" width="16" height="20" rx="1.5" fill="#F4CC7B" />
        <rect x="336" y="280" width="16" height="20" rx="1.5" fill="#F4CC7B" />
      </g>
      {/* Stone arch bridge */}
      <path
        d="M0 344 H400 V394 H322 A46 42 0 0 0 230 394 H170 A46 42 0 0 0 78 394 H0 Z"
        fill="#B8B0A2"
      />
      <rect x="0" y="338" width="400" height="8" fill="#D5CCC0" />
      {/* Winding emerald-gold river */}
      <path d="M0 394 H400 V500 H0 Z" fill="#133128" />
      <g fill="#F0C893" opacity="0.32">
        <rect x="96" y="414" width="66" height="4" rx="2" />
        <rect x="242" y="426" width="76" height="4" rx="2" />
        <rect x="148" y="452" width="108" height="5" rx="2.5" />
      </g>
    </svg>
  );
}

/** A2 Regional Bahnhof architectural card diorama. */
function StationIllustration() {
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
      <circle cx="300" cy="64" r="30" fill="#F2D29B" opacity="0.82" />
      <path d="M0 176 L92 126 L180 162 L286 118 L400 168 V260 H0Z" fill="#1C4034" opacity="0.7" />
      {/* Station main hall */}
      <rect x="92" y="122" width="216" height="138" fill="#E8DCC6" />
      <rect x="150" y="92" width="100" height="168" fill="#F2E9D8" />
      <polygon points="142,92 200,56 258,92" fill="#B85C38" />
      {/* Station clock */}
      <circle cx="200" cy="112" r="16" fill="#F4CC7B" stroke="#4A3527" strokeWidth="2.5" />
      <path d="M200 112 V103 M200 112 L207 116" stroke="#173C30" strokeWidth="2.2" strokeLinecap="round" />
      {/* Arched glass entrance & platform */}
      <path d="M168 228 V168 A32 32 0 0 1 232 168 V228 Z" fill="#233E35" />
      <rect x="112" y="154" width="22" height="32" rx="2" fill="#F4CC7B" />
      <rect x="266" y="154" width="22" height="32" rx="2" fill="#F4CC7B" />
      {/* Regional train stripe in foreground */}
      <rect x="20" y="216" width="154" height="34" rx="5" fill="#B85C38" />
      <rect x="34" y="226" width="34" height="12" rx="2" fill="#F4CC7B" />
      <rect x="78" y="226" width="34" height="12" rx="2" fill="#F4CC7B" />
      <rect x="122" y="226" width="34" height="12" rx="2" fill="#F4CC7B" />
    </svg>
  );
}

/** B1 Cultural Quarter classical museum portico diorama. */
function CultureIllustration() {
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
      <circle cx="292" cy="70" r="28" fill="#F2D29B" opacity="0.82" />
      <rect x="64" y="114" width="272" height="146" fill="#E6DAC5" />
      <polygon points="52,114 200,56 348,114" fill="#D5C8B2" />
      <polygon points="78,108 200,66 322,108" fill="#5F8F7C" opacity="0.7" />
      {/* Six classical columns */}
      {[92, 134, 176, 218, 260, 302].map((x) => (
        <rect key={x} x={x} y="122" width="16" height="106" fill="#F7F2E9" />
      ))}
      <rect x="50" y="226" width="300" height="14" fill="#C4B9A6" />
      <rect x="36" y="240" width="328" height="20" fill="#A69B8A" />
      <rect x="184" y="152" width="32" height="74" rx="16" fill="#F4CC7B" opacity="0.85" />
    </svg>
  );
}

/** B2 Business District modern German skyline diorama. */
function SkylineIllustration() {
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
      <circle cx="322" cy="56" r="26" fill="#F2D29B" opacity="0.78" />
      <rect x="74" y="116" width="58" height="144" fill="#2A4C41" />
      <rect x="148" y="64" width="70" height="196" fill="#3B6456" />
      <rect x="234" y="96" width="64" height="164" fill="#23443A" />
      <rect x="312" y="138" width="52" height="122" fill="#1B382F" />
      {/* Glowing horizontal office floor bands */}
      <g fill="#F4CC7B" opacity="0.85">
        <rect x="158" y="84" width="50" height="7" rx="1" />
        <rect x="158" y="108" width="50" height="7" rx="1" />
        <rect x="158" y="132" width="50" height="7" rx="1" />
        <rect x="84" y="142" width="38" height="6" rx="1" />
        <rect x="244" y="122" width="44" height="6" rx="1" />
        <rect x="244" y="150" width="44" height="6" rx="1" />
      </g>
      {/* Historic gabled foreground house */}
      <polygon points="108,260 108,204 140,176 172,204 172,260" fill="#EADCC4" />
      <polygon points="102,208 140,172 178,208 172,212 140,182 108,212" fill="#B85C38" />
    </svg>
  );
}

/** C1 University Hilltop & Clock Tower diorama. */
function UniversityIllustration() {
  return (
    <svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" aria-hidden>
      <circle cx="288" cy="60" r="32" fill="#F4CC7B" opacity="0.85" />
      <path d="M0 218 Q200 156 400 218 V260 H0Z" fill="#234B3D" />
      {/* University hall wings */}
      <rect x="76" y="134" width="248" height="74" fill="#EFE4D1" />
      <polygon points="70,134 200,104 330,134" fill="#9A4A30" />
      {/* Central clock tower */}
      <rect x="174" y="64" width="52" height="144" fill="#E6D9C2" />
      <polygon points="168,64 200,26 232,64" fill="#5F8F7C" />
      <circle cx="200" cy="96" r="14" fill="#F4CC7B" />
      {/* Lit library windows */}
      <g fill="#F4CC7B">
        <rect x="96" y="152" width="16" height="24" rx="2" />
        <rect x="128" y="152" width="16" height="24" rx="2" />
        <rect x="256" y="152" width="16" height="24" rx="2" />
        <rect x="288" y="152" width="16" height="24" rx="2" />
      </g>
    </svg>
  );
}
