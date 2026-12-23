export interface HeroPortrait {
  id: string;
  url: string;
  alt: string;
}

const ROW_CONFIGS = [
  { direction: "left" as const, secPerSlot: 4.5, phaseOffset: 0.11 },
  { direction: "right" as const, secPerSlot: 5.2, phaseOffset: 0.4 },
  { direction: "left" as const, secPerSlot: 4.8, phaseOffset: 0.28 },
  { direction: "right" as const, secPerSlot: 5.6, phaseOffset: 0.54 },
];

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Deterministic 32-bit FNV-1a hash so portrait shuffling is completely random-looking
 * across faculty/students/grades while remaining 100% SSR & hydration consistent.
 */
function hashPortraitId(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function stableShuffle(portraits: HeroPortrait[]): HeroPortrait[] {
  return [...portraits].sort((a, b) => {
    const diff = hashPortraitId(a.id) - hashPortraitId(b.id);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });
}

/**
 * Build one seamless half-track for a given row.
 * Portraits are deterministically shuffled across all members and then partitioned
 * round-robin into 4 balanced rows (row counts always differ by at most 1 even as
 * new members are added later).
 */
function buildRowItems(shuffledPortraits: HeroPortrait[], rowIndex: number): HeroPortrait[] {
  const count = shuffledPortraits.length;
  if (count === 0) return [];

  let rowPool: HeroPortrait[];
  if (count >= 16) {
    rowPool = shuffledPortraits.filter((_, idx) => idx % 4 === rowIndex);
  } else {
    const preferredStride = [1, 3, 5, 7][rowIndex % 4];
    const step =
      count > preferredStride && gcd(count, preferredStride) === 1 ? preferredStride : 1;
    const offset = (rowIndex * Math.max(1, Math.ceil(count / 4))) % count;
    rowPool = [];
    for (let i = 0; i < count; i++) {
      rowPool.push(shuffledPortraits[(offset + i * step) % count]);
    }
  }

  // Ensure each half-track has >= 10 slots (~980px) so an 8-portrait viewport loops seamlessly
  const minSlots = 10;
  const filled: HeroPortrait[] = [];
  while (filled.length < minSlots) {
    filled.push(...rowPool);
  }
  return filled;
}

export function HeroPortraitWall({ portraits }: { portraits: HeroPortrait[] }) {
  if (portraits.length === 0) {
    return null;
  }

  const shuffled = stableShuffle(portraits);

  return (
    <div
      className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-[56%] overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle ambient glow behind portraits */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_50%,rgba(59,130,246,0.22),transparent_72%)]" />

      <div className="hero-wall-mask-x h-full w-full">
        <div className="hero-wall-mask-y flex h-full w-full flex-col justify-center gap-1.5 py-2 xl:gap-2">
          {ROW_CONFIGS.map((cfg, rowIdx) => {
            const halfItems = buildRowItems(shuffled, rowIdx);
            const durationSec = Number((halfItems.length * cfg.secPerSlot).toFixed(2));
            const delaySec = Number((-durationSec * cfg.phaseOffset).toFixed(2));
            const trackClass =
              cfg.direction === "left"
                ? "hero-marquee-track-left"
                : "hero-marquee-track-right";

            return (
              <div key={rowIdx} className="relative flex w-full items-end overflow-visible">
                <div
                  className={trackClass}
                  style={{
                    animationDuration: `${durationSec}s`,
                    animationDelay: `${delaySec}s`,
                  }}
                >
                  {[0, 1].map((dupIdx) => (
                    <div
                      key={dupIdx}
                      className="flex shrink-0 items-end gap-1.5 pr-1.5"
                    >
                      {halfItems.map((item, itemIdx) => (
                        <div
                          key={`${rowIdx}-${dupIdx}-${item.id}-${itemIdx}`}
                          className="hero-portrait-item pointer-events-auto relative flex h-24 w-[74px] min-[1400px]:h-[108px] min-[1400px]:w-[82px] 2xl:h-[118px] 2xl:w-[88px] shrink-0 items-end justify-center"
                        >
                          <img
                            src={item.url}
                            alt={item.alt}
                            loading="lazy"
                            decoding="async"
                            draggable={false}
                            className="hero-portrait-fade max-h-full w-auto max-w-full object-contain object-bottom"
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
