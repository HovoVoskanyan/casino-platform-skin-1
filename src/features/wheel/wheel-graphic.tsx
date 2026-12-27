import type { Ref } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { WheelSegment } from "./api";
import { centreAngle, inkFor, LABEL_INNER, LABEL_OUTER, labelLayout, sliceAngle, sliceColors, slicePath } from "./geometry";
import { prizeText } from "./copy";

const R = 100;
/** The rim's lights: evenly spaced, fixed (they do not turn with the wheel). */
const BULBS = 24;

/**
 * The drawn wheel, restyled to the 2026-12 handoff (owner 2026-12-27: keep it drawn — the slices are the server's, in
 * its order, clockwise from the pointer — never the fixed eight-slice picture): a gold rim with its lights, the fixed
 * gold pointer at 12 o'clock and the ChoCho mark in the hub. The hub is no longer the Spin: the button under the wheel
 * is, and a tap anywhere on the wheel (`onTap`) goes to the same handler. Labels run along the radius and shrink (or
 * wrap, or are cut) to fit; a slice the player cannot land on now is dimmed. The picture is hidden from screen
 * readers — the list under it says the same in words, and the button is the one accessible Spin.
 */
export function WheelGraphic({ segments, currency, rotorRef, onTap, className }: {
  segments: WheelSegment[];
  currency: string | null | undefined;
  rotorRef?: Ref<HTMLDivElement>;
  /** A tap on the wheel: the page's one spin handler (absent while there is nothing to tap for). */
  onTap?: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  const n = segments.length;
  const colors = sliceColors(segments);
  const a = sliceAngle(n);

  return (
    <div
      aria-hidden
      data-testid="wheel-tap"
      data-live={onTap ? "true" : "false"}
      onClick={onTap}
      className={cn("relative aspect-square w-[min(278px,72vw)] flex-none select-none", onTap ? "cursor-pointer" : null, className)}
    >
      {/* the halo and its lights sit behind the wheel */}
      <span className="pointer-events-none absolute -inset-[9%] rounded-full bg-[radial-gradient(circle,rgba(127,39,189,.55)_0%,rgba(54,13,95,.4)_52%,transparent_72%)] blur-[8px]" />
      {/* the gold rim */}
      <span className="pointer-events-none absolute inset-0 rounded-full bg-[conic-gradient(from_210deg,#ffe997,#f0a30a,#ffd766,#c97a06,#ffe997,#f0a30a,#ffd766,#c97a06,#ffe997)] shadow-[0_18px_40px_rgba(0,0,0,.55),inset_0_0_0_1.5px_rgba(255,244,207,.75),inset_0_0_0_3px_rgba(122,61,0,.4)]" />
      <div ref={rotorRef} data-testid="wheel-rotor" className="absolute inset-[6.4%] overflow-hidden rounded-full bg-[#2c1050] shadow-[0_0_0_2px_rgba(122,61,0,.7),0_0_0_3.5px_rgba(255,233,151,.6)] will-change-transform">
        <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} className="block h-full w-full" focusable="false">
          {segments.map((s, i) => {
            const label = labelLayout(prizeText(t, s, currency), n);
            const fill = colors[i]!;
            const ink = s.eligible ? inkFor(fill) : "#d9cdef";
            const mid = (LABEL_INNER + LABEL_OUTER) / 2;
            const lineGap = label.fontSize * 1.08;
            return (
              <g key={s.id} data-slice={s.position} data-eligible={s.eligible ? "true" : "false"}>
                <path d={slicePath(i, n, R)} fill={fill} />
                {s.eligible ? null : <path d={slicePath(i, n, R)} fill="#0e061a" fillOpacity={0.62} />}
                <g transform={`rotate(${centreAngle(i, n)})`}>
                  <text
                    transform={`translate(0 ${-mid}) rotate(90)`}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={ink}
                    fillOpacity={s.eligible ? 1 : 0.7}
                    fontSize={label.fontSize}
                    fontWeight={800}
                    letterSpacing={-0.2}
                    style={{ paintOrder: "stroke" }}
                    stroke={ink === "#ffffff" ? "rgba(20,6,40,.45)" : "none"}
                    strokeWidth={ink === "#ffffff" ? 1.2 : 0}
                  >
                    {label.lines.map((line, k) => (
                      <tspan key={k} x={0} y={(k - (label.lines.length - 1) / 2) * lineGap}>{line}</tspan>
                    ))}
                  </text>
                </g>
              </g>
            );
          })}
          {n > 1
            ? segments.map((s, i) => (
                <line key={`edge-${s.id}`} x1={0} y1={0} x2={0} y2={-R} transform={`rotate(${i * a})`} stroke="#2c1400" strokeOpacity={0.35} strokeWidth={0.8} />
              ))
            : null}
        </svg>
      </div>
      {/* the rim's lights, over the gold and outside the turning slices */}
      <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} className="pointer-events-none absolute inset-0 h-full w-full" focusable="false">
        {Array.from({ length: BULBS }, (_, i) => (
          <g key={i} transform={`rotate(${(i + 0.5) * (360 / BULBS)})`}>
            <circle cx={0} cy={-R + 6.4} r={3.1} fill="#fff4cf" fillOpacity={0.28} />
            <circle cx={0} cy={-R + 6.4} r={1.9} fill={i % 2 ? "#fffbe8" : "#ffe997"} />
          </g>
        ))}
      </svg>
      {/* the fixed pointer: 12.2% of the wheel wide, its tip on the slices */}
      <svg viewBox="0 0 40 44" className="pointer-events-none absolute -top-[3.5%] left-1/2 z-[2] w-[12.2%] min-w-[26px] -translate-x-1/2 drop-shadow-[0_3px_4px_rgba(0,0,0,.55)]" focusable="false">
        <path d="M4 3 Q20 -2 36 3 L22 41 Q20 44 18 41 Z" fill="#ffc941" stroke="#fff4cf" strokeWidth={1.6} strokeLinejoin="round" />
        <path d="M20 1 L36 3 L22 41 Q20 44 20 42 Z" fill="#f08c0a" />
      </svg>
      {/* the hub: the ChoCho mark, 24% of the wheel — it does not turn, and it is not a button any more */}
      <span className="pointer-events-none absolute top-1/2 left-1/2 z-[3] flex aspect-square w-[24%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[3px] border-[#ffc941] bg-[radial-gradient(circle_at_50%_35%,#4a1d7a,#1d0a33)] shadow-[0_4px_14px_rgba(0,0,0,.6),inset_0_0_0_1.5px_rgba(255,244,207,.4)]">
        <img src="/chocho-logo-sm.webp" alt="" width={160} height={151} className="block w-[86%] object-contain" />
      </span>
    </div>
  );
}
