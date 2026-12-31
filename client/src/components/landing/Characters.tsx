/**
 * The cast: Hexa, who does the applying, Asha, who is looking for work, and Dev,
 * who hires. One ink line, flat colour, solid black hair. The video uses the same art.
 */
import type { ReactNode } from "react";

const INK = "#10201A";
const MINT = "#4FE0A0";
const GREEN = "#35D08D";
const DEEP = "#1FA56C";
const SUN = "#FFC53D";
const SKIN = "#D59A6A";
const BLUSH = "#E27D5F";
const HAIR = "#17120F";
const LINE = 3.5;

function Art({ box, className, children }: { box: string; className?: string; children: ReactNode }) {
  return (
    <svg viewBox={box} className={className} fill="none" stroke={INK} strokeWidth={LINE} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {children}
    </svg>
  );
}

type Tube = { d: string; w: number };
/** Limbs and fingers as thick lines that share one outline, so a hand joins its arm without a seam. */
function Limb({ parts, fill, into }: {
  parts: Tube[];
  fill: string;
  /** Drawn without an outline, where a sleeve runs into the shoulder. */
  into?: Tube;
}) {
  return (
    <>
      {parts.map(p => <path key={`o${p.d}`} d={p.d} strokeWidth={p.w + LINE * 2} />)}
      {parts.map(p => <path key={p.d} d={p.d} stroke={fill} strokeWidth={p.w} />)}
      {into && <path d={into.d} stroke={fill} strokeWidth={into.w} />}
    </>
  );
}

/** An open hand, wrist at 0,0, fingers up. */
const openHand: Tube[] = [
  { d: "M0 0V-20", w: 25 },
  { d: "M-11 -26L-18 -52", w: 8.5 },
  { d: "M-3 -28L-5 -60", w: 8.5 },
  { d: "M5 -28L8 -58", w: 8.5 },
  { d: "M12 -24L20 -48", w: 8 },
  { d: "M-10 -10L-28 -24", w: 8.5 },
];

type Mood = "happy" | "sending" | "asleep";

const HEAD = "M91 25Q100 19.5 109 25L150 48.5Q159 54 159 64V113Q159 123 150 128.5L109 152Q100 157.5 91 152L50 128.5Q41 123 41 113V64Q41 54 50 48.5Z";

/** The figure alone, in a 200 by 236 space. */
export function HexaBody({ mood = "happy", reach }: { mood?: Mood; reach?: "out" | "high" }) {
  return (
    <>
      <Limb fill={GREEN} parts={[{ d: "M84 196V218", w: 11 }, { d: "M116 196V218", w: 11 }]} />
      <path d="M70 228q0-13 14-13h7v13zM130 228q0-13-14-13h-7v13z" fill={INK} />
      <Limb fill={GREEN} parts={mood === "asleep" ? [{ d: "M72 166Q52 180 58 198", w: 11 }] : [{ d: "M72 166Q46 172 38 192", w: 11 }]} />
      <path d="M72 152h56q10 26 7 46-35 12-70 0-3-20 7-46z" fill="#fff" />
      <path d="M78 153 128 199" strokeWidth="6" />
      <g transform="rotate(8 134 192)">
        <path d="m120 180 14 11 14-11v-9h-28z" fill="#fff" />
        <rect x="114" y="180" width="40" height="28" rx="6" fill={SUN} />
        <path d="M114 188q20 13 40 0" />
      </g>
      <path d="M100 22V9" />
      <circle cx="100" cy="7" r="5.5" fill={SUN} />
      <rect x="29" y="72" width="14" height="32" rx="6" fill={SUN} />
      <rect x="157" y="72" width="14" height="32" rx="6" fill={SUN} />
      <path d={HEAD} fill={GREEN} />
      <path d="M109 25L150 48.5Q159 54 159 64V113Q159 123 150 128.5L109 152Q100 157.5 91 152 146 130 134 40z" fill={DEEP} stroke="none" />
      <path d={HEAD} />
      <path d="M54 58q3-4 12-9" stroke="#fff" strokeWidth="5" />
      <rect x="53" y="64" width="94" height="54" rx="25" fill={INK} />
      {mood === "asleep" ? (
        <path d="M70 92q8 6 16 0M114 92q8 6 16 0" stroke={MINT} strokeWidth="5" />
      ) : (
        <g className="hx-blink" fill={MINT} stroke="none">
          <rect x="71" y="78" width="13" height="21" rx="6.5" />
          <rect x="116" y="78" width="13" height="21" rx="6.5" />
        </g>
      )}
      {mood !== "asleep" && <path d="M92 101q8 7 16 0" stroke={MINT} strokeWidth="4" />}
      {mood === "asleep" && <path d="M164 44h14l-14 16h14M184 20h10l-10 12h10" strokeWidth="4" />}
      {mood === "asleep" && <Limb fill={GREEN} parts={[{ d: "M128 164Q148 172 144 186", w: 11 }]} />}
      {mood === "happy" && !reach && (
        <g className="hx-wave">
          <Limb fill={GREEN} parts={[{ d: "M128 164Q164 164 176 136", w: 11 }, { d: "M176 136L172 124M176 136L184 125", w: 8 }]} />
        </g>
      )}
      {reach === "out" && <Limb fill={GREEN} parts={[{ d: "M128 164Q172 160 190 118", w: 11 }, { d: "M190 118L186 104M190 118L198 106", w: 8 }]} />}
      {reach === "high" && <Limb fill={GREEN} parts={[{ d: "M128 166Q190 156 192 74", w: 11 }, { d: "M192 74L182 58M192 74L193 53M192 74L203 58", w: 8 }]} />}
      {mood === "sending" && (
        <>
          <Limb fill={GREEN} parts={[{ d: "M128 164Q160 168 172 146", w: 11 }]} />
          <g className="hx-hover">
            <path d="m154 134 52-34-18 54-11-17z" fill="#fff" />
            <path d="m177 137 29-37" />
          </g>
        </>
      )}
    </>
  );
}

export function Hexa({ mood = "happy", className }: { mood?: Mood; className?: string }) {
  return <Art box="18 -2 196 234" className={className}><HexaBody mood={mood} /></Art>;
}

type Face = "smile" | "laugh" | "tired";

/** Asha's head, centred on 0,0. The hair behind it is separate, so shoulders can sit between. */
const AshaBack = () => (
  <path d="M-50-20C-62-88-20-104 6-102 52-100 70-62 60-12 54 24 82 44 74 84 70 104 40 112 0 112-44 112-72 104-74 82-76 50-46 28-50-20z" fill={HAIR} stroke={HAIR} />
);
function AshaFace({ face }: { face: Face }) {
  return (
    <>
      <path d="M-15 46V96Q0 112 15 96V46z" fill={SKIN} />
      <path d="M-15 66q14 12 30 0" strokeWidth="2.5" />
      <path d="M-43-14C-44 24-26 60 0 60S44 24 43-14C42-52-42-52-43-14z" fill={SKIN} />
      <g fill={BLUSH} stroke="none" opacity=".55"><ellipse cx="-26" cy="21" rx="8" ry="5" /><ellipse cx="26" cy="21" rx="8" ry="5" /></g>
      <path d="M-47 8C-50-26-30-38-10-62 0-36 30-22 47 8 58-56 32-88 2-88-36-88-58-54-47 8z" fill={HAIR} stroke={HAIR} />
      {face === "tired" ? (
        <>
          <path d="M-25 5q8 5 16 0M9 5q8 5 16 0M-26-9l15 3M26-9 11-6M-9 38q9-7 18 0" />
          <path d="M-23 12q6 3 12 0M11 12q6 3 12 0" strokeWidth="2" />
        </>
      ) : (
        <>
          <g fill={INK} stroke="none"><ellipse cx="-17" cy="4" rx="4.3" ry="5.6" /><ellipse cx="17" cy="4" rx="4.3" ry="5.6" /></g>
          <path d="M-27-10q8-7 17-3M27-10q-8-7-17-3" />
          {face === "laugh" ? <path d="M-17 29Q0 34 17 29 14 49 0 49T-17 29z" fill="#fff" /> : <path d="M-13 33q13 12 26 0" />}
        </>
      )}
      <path d="M1 9q8 9-2 12" strokeWidth="3" />
      <circle cx="-46" cy="32" r="4.5" fill={SUN} strokeWidth="2.5" />
      <circle cx="46" cy="32" r="4.5" fill={SUN} strokeWidth="2.5" />
    </>
  );
}

/** Dev, who reads the application. */
function DevHead() {
  return (
    <>
      <path d="M-17 44V96Q0 110 17 96V44z" fill="#B97A4C" />
      <path d="M-46-6q-14-4-12 12t14 12zM46-6q14-4 12 12T44 18z" fill="#B97A4C" />
      <path d="M-45-20C-46 28-30 64 0 64S46 28 45-20C44-58-44-58-45-20z" fill="#B97A4C" />
      <path d="M-46-4C-46 40-30 68 0 68S46 40 46-4C40 14 32 20 20 20 8 16-8 16-20 20-32 20-40 14-46-4z" fill={HAIR} stroke={HAIR} />
      <path d="M-15 34q15 12 30 0-4 13-15 13T-15 34z" fill="#fff" />
      <path d="M-48-14C-56-66-40-86-8-82 14-98 58-82 48-14 44-32 34-42 24-46-2-36-24-40-36-46-42-38-46-28-48-14z" fill={HAIR} stroke={HAIR} />
      <g strokeWidth="3"><circle cx="-18" cy="0" r="13" fill="#fff" fillOpacity=".35" /><circle cx="18" cy="0" r="13" fill="#fff" fillOpacity=".35" /><path d="M-5-1q5-4 10 0M-31-2l-14-4M31-2l14-4" /></g>
      <g fill={INK} stroke="none"><circle cx="-17" cy="1" r="4" /><circle cx="19" cy="1" r="4" /></g>
      <path d="M-28-20q9-6 18-2M10-22q9-4 18 2" />
    </>
  );
}

/** Asha with her phone at her ear. */
export function AshaOnCall({ className }: { className?: string }) {
  return (
    <Art box="0 0 380 392" className={className}>
      <g transform="translate(180 124) rotate(4)"><AshaBack /></g>
      <path d="M60 394C58 300 84 238 150 218Q178 234 210 218C262 234 286 268 284 394z" fill={SUN} />
      <path d="M104 394q2-46-8-78" />
      <g transform="translate(180 124) rotate(4)"><AshaFace face="laugh" /></g>
      <path d="M150 218q28 42 60 0M158 236q22 20 44 0" />
      <Limb fill={SKIN} parts={[{ d: "M318 268Q306 212 264 178", w: 25 }]} />
      <Limb fill={SUN} parts={[{ d: "M254 262Q300 338 320 268", w: 44 }]} into={{ d: "M228 262Q250 292 266 298", w: 42 }} />
      <path d="M298 262q22-12 44 4" />
      <g transform="rotate(-16 238 150)">
        <rect x="224" y="104" width="25" height="76" rx="8" fill="#fff" />
        <path d="M233 113h7" strokeWidth="3" />
      </g>
      <Limb fill={SKIN} parts={[{ d: "M262 176L236 164", w: 9 }, { d: "M262 166L234 152", w: 9 }, { d: "M260 156L232 140", w: 9 }, { d: "M264 178V160", w: 16 }]} />
      <path className="hx-ring" d="M284 116q18 6 24 24M296 92q32 10 42 42" strokeWidth="5" />
    </Art>
  );
}

/** Late at night, the same form again. */
export function AshaTired({ className }: { className?: string }) {
  return (
    <Art box="0 0 420 340" className={className}>
      <clipPath id="cast-desk"><path d="M0 0h420v326H0z" /></clipPath>
      <g clipPath="url(#cast-desk)">
        <g transform="translate(196 122) rotate(-9)"><AshaBack /></g>
        <path d="M100 344C98 268 116 226 166 212Q192 226 220 212C272 224 300 262 298 344z" fill={SUN} />
        <g transform="translate(196 122) rotate(-9)"><AshaFace face="tired" /></g>
        <path d="M168 212q26 38 54 0M176 230q18 16 40-1" />
        <Limb fill={SKIN} parts={[{ d: "M124 226Q134 196 146 176", w: 23 }, { d: "M146 176L158 148", w: 9 }, { d: "M140 172L148 142", w: 9 }, { d: "M150 182L166 160", w: 9 }]} />
        <Limb fill={SUN} parts={[{ d: "M104 336Q104 278 122 232", w: 38 }]} into={{ d: "M150 344Q136 340 122 336", w: 30 }} />
        <path d="M104 226q18-6 38 10" />
      </g>
      <path d="M10 326h400" strokeWidth="5" />
      <path d="M226 322 248 226q2-8 11-8h112q10 0 8 10l-20 94z" fill="#fff" />
      <path d="M200 322h164v6H200z" fill="#fff" />
      <path d="M301 262a8 8 0 1 0 16 0 8 8 0 1 0-16 0" fill={GREEN} />
      <path d="M36 322v-34h34v34zM70 294q14 0 12 12t-12 10" fill="#fff" />
      <path d="M44 278q-6-8 0-14t0-14M58 278q-6-8 0-14t0-14" strokeWidth="3" />
    </Art>
  );
}

/** Asha and Hexa, when the call comes. */
export function HighFive({ className }: { className?: string }) {
  return (
    <Art box="0 0 560 400" className={className}>
      <circle cx="378" cy="238" r="160" fill={SUN} stroke="none" />
      <circle cx="146" cy="262" r="136" fill={MINT} stroke="none" />
      <g transform="translate(404 152) rotate(-5)"><AshaBack /></g>
      <path d="M306 402C302 322 326 264 376 246Q404 262 434 246C500 264 528 320 524 402z" fill="#fff" />
      <path d="M482 402q2-42 8-68" />
      <g transform="translate(404 152) rotate(-5)"><AshaFace face="laugh" /></g>
      <path d="M376 246q28 42 58 0M384 264q22 20 44 0" />
      <Limb fill={SKIN} parts={[{ d: "M288 258Q280 214 282 176", w: 25 }, ...openHand.map(p => ({ ...p, d: shift(p.d, 282, 176) }))]} />
      <Limb fill="#fff" parts={[{ d: "M352 292Q304 318 290 262", w: 44 }]} into={{ d: "M376 290Q356 300 342 296", w: 42 }} />
      <path d="M268 262q20-12 44-4" />
      <g transform="translate(18 104) scale(1.24)"><HexaBody reach="high" /></g>
      <path d="M232 88 220 64M262 78V48M294 88l12-24" strokeWidth="5" />
      <path d="M4 400h552" strokeWidth="5" />
    </Art>
  );
}

/** Moves a simple absolute "M x y L x y" path. */
function shift(d: string, x: number, y: number) {
  return d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, c, a, b) => `${c}${+a + x} ${+b + y}`).replace(/V(-?[\d.]+)/, (_, b) => `V${+b + y}`);
}

/** Dev with the CV that just arrived. */
export function DevReading({ className }: { className?: string }) {
  return (
    <Art box="0 0 360 392" className={className}>
      <path d="M66 394C62 304 86 256 146 236Q176 252 208 236C268 256 294 304 290 394z" fill="#3E7C93" />
      <path d="M146 236 178 300 208 236" fill="#fff" />
      <g transform="translate(178 128)"><DevHead /></g>
      <path d="m146 234-18 24 34 22 16-22 16 22 34-22-20-24-30 26z" fill="#fff" />
      <Limb fill="#3E7C93" parts={[{ d: "M88 316Q70 372 112 374", w: 42 }]} into={{ d: "M98 288Q88 306 88 330", w: 42 }} />
      <Limb fill="#3E7C93" parts={[{ d: "M268 316Q286 372 250 374", w: 42 }]} into={{ d: "M258 288Q268 306 268 330", w: 42 }} />
      <g transform="rotate(-4 182 330)">
        <rect x="126" y="280" width="112" height="140" rx="8" fill="#fff" />
        <circle cx="150" cy="304" r="10" fill={MINT} />
        <path d="M170 299h48M170 311h32M142 332h78M142 348h78M142 364h52" strokeWidth="4" />
      </g>
      <Limb fill="#B97A4C" parts={[{ d: "M116 366L140 352", w: 9 }, { d: "M116 378L142 368", w: 9 }]} />
      <Limb fill="#B97A4C" parts={[{ d: "M248 362L226 348", w: 9 }, { d: "M248 376L224 364", w: 9 }]} />
    </Art>
  );
}

const Card = ({ children, className }: { children: ReactNode; className?: string }) => (
  <Art box="0 0 420 220" className={className}>{children}</Art>
);

/** Hexa sends a CV on its way. */
export function EmailArt({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <g transform="translate(6 6) scale(.9)"><HexaBody reach="out" /></g>
      <path d="M200 112q34-34 62-8t40-16" strokeDasharray="1 13" strokeWidth="5" />
      <g transform="rotate(-9 340 96)">
        <path d="M290 30h92v80h-92z" fill="#fff" />
        <path d="M306 48h38M306 62h60M306 76h52" strokeWidth="4" />
        <path d="M274 74h124v80H274z" fill={SUN} />
        <path d="m274 74 62 46 62-46" fill="#fff" />
      </g>
    </Card>
  );
}

/** A company form, filled up to the button the person presses. */
export function FormArt({ className }: { className?: string }) {
  return (
    <Card className={className}>
      <rect x="150" y="10" width="240" height="200" rx="14" fill="#fff" />
      <path d="M150 44h240" />
      <g fill={INK} stroke="none"><circle cx="170" cy="27" r="4.5" /><circle cx="186" cy="27" r="4.5" /><circle cx="202" cy="27" r="4.5" /></g>
      <rect x="172" y="60" width="196" height="28" rx="7" />
      <rect x="172" y="100" width="196" height="28" rx="7" />
      <path d="M186 74h84M186 114h124" stroke={DEEP} strokeWidth="8" />
      <rect x="172" y="146" width="110" height="42" rx="21" fill={SUN} />
      <path d="M200 167h54" strokeWidth="6" />
      <path d="m262 160 6 46 11-12 12 17 9-6-11-17 15-3z" fill="#fff" />
      <g transform="translate(-14 26) scale(.86)"><HexaBody reach="out" /></g>
    </Card>
  );
}
