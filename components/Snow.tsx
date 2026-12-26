"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";

const FLAKE_COUNT = 44;
const SNOW_MONTHS = [11, 0, 1]; // December–February, as Date#getMonth() values

// The page is prerendered at build time, so the season is checked in the
// visitor's browser: the static HTML never contains snow.
const subscribe = () => () => {};
const isSnowSeason = () => SNOW_MONTHS.includes(new Date().getMonth());

function useSnowSeason() {
  return useSyncExternalStore(subscribe, isSnowSeason, () => false);
}

// Repeatable pseudo-random number in [0, 1), so flakes keep their places
// across re-renders.
function noise(i: number, salt: number) {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, i) => {
  const duration = 16 + noise(i, 1) * 16;
  return {
    left: `${noise(i, 2) * 100}%`,
    width: 2.5 + noise(i, 3) * 2.5,
    height: 2 + noise(i, 4) * 1.5,
    opacity: 0.4 + noise(i, 5) * 0.5,
    animationDuration: `${duration}s`,
    // Negative delay: the snow is already mid-fall when it first appears.
    animationDelay: `${-noise(i, 6) * duration}s`,
    "--snow-drift": `${(noise(i, 7) - 0.5) * 120}px`,
    "--snow-spin": `${noise(i, 8) * 360}deg`,
  } as CSSProperties;
});

/** Falling snow for a dark, positioned, overflow-hidden panel. */
export function Snow() {
  if (!useSnowSeason()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden [container-type:size] motion-reduce:hidden"
    >
      {FLAKES.map((style, i) => (
        <span
          key={i}
          className={`absolute top-0 animate-[snow-fall_linear_infinite] rounded-[60%_40%_55%_45%] bg-bg-base ${
            i % 2 ? "max-sm:hidden" : ""
          }`}
          style={style}
        />
      ))}
    </div>
  );
}

const CAP_WIDTH = 278;
const CAP_HEIGHT = 58;
const BRUSH_WIDTH = 28;
const STRIP_COUNT = 14;
const SNOWBALL = { x: 76, y: 22, reach: 26 };

/**
 * Snowdrift with a snowball lying on a 56px-high pill button. The parent must
 * be `relative`. Moving the pointer over the snow brushes it off until the next
 * page load. Mirrored on mobile, where the button wraps under the name and the
 * snowball would cover it.
 */
export function SnowCap() {
  return useSnowSeason() ? <BrushableSnowCap /> : null;
}

function BrushableSnowCap() {
  const svgRef = useRef<SVGSVGElement>(null);
  const brushedRef = useRef<SVGPathElement>(null);
  const [ballOff, setBallOff] = useState(false);
  const [cleared, setCleared] = useState(false);

  // Listens on the window, not the SVG: the snow is only a few pixels thick, so
  // a fast pointer would jump over it, and it must not block the button.
  useEffect(() => {
    if (cleared) return;
    const sweptStrips = new Set<number>();
    let brushed = "";
    let last: { x: number; y: number } | null = null;

    function onPointerDown(e: PointerEvent) {
      last = { x: e.clientX, y: e.clientY };
    }

    function onPointerMove(e: PointerEvent) {
      const svg = svgRef.current;
      if (!svg) return;
      const from = last ?? { x: e.clientX, y: e.clientY };
      last = { x: e.clientX, y: e.clientY };

      const rect = svg.getBoundingClientRect();
      const mirrored = getComputedStyle(svg).scale.startsWith("-1");
      const dx = e.clientX - from.x;
      const dy = e.clientY - from.y;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
      const before = brushed;

      // Walk the whole way since the last event, in SVG coordinates.
      for (let i = 1; i <= steps; i++) {
        const along = (from.x + (dx * i) / steps - rect.left) / rect.width;
        const x = (mirrored ? 1 - along : along) * CAP_WIDTH;
        const y =
          ((from.y + (dy * i) / steps - rect.top) / rect.height) * CAP_HEIGHT;

        if (Math.hypot(x - SNOWBALL.x, y - SNOWBALL.y) < SNOWBALL.reach) {
          setBallOff(true);
        }
        if (x < -10 || x > CAP_WIDTH + 10 || y < 14 || y > CAP_HEIGHT) continue;
        // A zero-length line with round caps draws a dot.
        brushed += `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
        if (y > 24 && y < 52) {
          sweptStrips.add(Math.floor((x / CAP_WIDTH) * STRIP_COUNT));
        }
      }

      if (brushed === before) return;
      brushedRef.current?.setAttribute("d", brushed);

      // Nearly clean: drop the leftover specks too.
      const swept = [...sweptStrips].filter((s) => s >= 0 && s < STRIP_COUNT);
      if (swept.length >= STRIP_COUNT - 2) {
        setBallOff(true);
        setCleared(true);
      }
    }

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, [cleared]);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      // The button keeps its dark fill on hover while this attribute is there.
      data-snow={cleared ? undefined : ""}
      viewBox={`0 0 ${CAP_WIDTH} ${CAP_HEIGHT}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute -top-10 left-0 h-[58px] w-full overflow-visible max-sm:-scale-x-100"
    >
      <defs>
        <radialGradient id="snowball-shade" cx="0.38" cy="0.3" r="0.8">
          <stop offset="0.45" stopColor="var(--color-bg-base)" />
          <stop offset="1" stopColor="#cfccc4" />
        </radialGradient>
        <mask
          id="snow-left"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={CAP_WIDTH}
          height={CAP_HEIGHT}
        >
          <rect width={CAP_WIDTH} height={CAP_HEIGHT} fill="white" />
          <path
            ref={brushedRef}
            stroke="black"
            strokeWidth={BRUSH_WIDTH}
            strokeLinecap="round"
          />
        </mask>
      </defs>
      <path
        fill="url(#snowball-shade)"
        className={`origin-center [transform-box:fill-box] ${
          ballOff ? "animate-[snowball-roll_900ms_linear_forwards]" : ""
        }`}
        d="M61 23C60 13 67 6 76 6C86 6 92 13 92 22C92 32 86 39 77 39C67 39 62 32 61 23Z"
      />
      <g mask="url(#snow-left)">
        <path
          fill="var(--color-bg-raised)"
          className={`transition-opacity duration-300 ${cleared ? "opacity-0" : ""}`}
          d="M3 54C2 46 8 38 18 32C25 28 40 27 48 30C56 33 62 37 72 37.5C110 36 150 38 185 36.5C215 35.5 235 36 252 36C264 37 273 45 275.5 54C275.5 57 273 57 271 54C266 49 258 45.5 248 44.5C200 42.5 140 44 90 43C65 43 48 45.5 34 46.5C22 47.5 12 51 7 56C5 58 2.5 57 3 54Z"
        />
      </g>
    </svg>
  );
}
