export interface HeroPortrait {
  id: string;
  url: string;
  alt: string;
}

const ROW_CONFIGS = [
  { direction: "left" as const, durationSec: 36, delaySec: -4 },
  { direction: "right" as const, durationSec: 42, delaySec: -17 },
  { direction: "left" as const, durationSec: 39, delaySec: -11 },
  { direction: "right" as const, durationSec: 46, delaySec: -25 },
];

/**
 * Build one seamless half-track for a given row with staggered start offsets
 * so small teams tile smoothly without vertical face collisions.
 */
function buildRowItems(portraits: HeroPortrait[], rowIndex: number): HeroPortrait[] {
  const count = portraits.length;
  if (count === 0) return [];

  const startOffset =
    count === 1 ? 0 : (rowIndex * Math.max(1, Math.floor(count / 4) + 1) + rowIndex) % count;

  const rotated: HeroPortrait[] = [];
  for (let i = 0; i < count; i++) {
    rotated.push(portraits[(startOffset + i) % count]);
  }

  // Ensure each half-track has at least 8 portrait slots to seamlessly fill wide displays
  const minSlots = 8;
  const filled: HeroPortrait[] = [];
  while (filled.length < minSlots) {
    filled.push(...rotated);
  }
  return filled;
}

export function HeroPortraitWall({ portraits }: { portraits: HeroPortrait[] }) {
  if (portraits.length === 0) {
    return null;
  }

  return (
    <div
      className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-[54%] xl:w-[50%] overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle ambient glow behind portraits */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_50%,rgba(59,130,246,0.22),transparent_72%)]" />

      <div className="hero-wall-mask-x h-full w-full">
        <div className="hero-wall-mask-y flex h-full w-full flex-col justify-center gap-1.5 py-2 xl:gap-2">
          {ROW_CONFIGS.map((cfg, rowIdx) => {
            const halfItems = buildRowItems(portraits, rowIdx);
            const trackClass =
              cfg.direction === "left"
                ? "hero-marquee-track-left"
                : "hero-marquee-track-right";

            return (
              <div key={rowIdx} className="relative flex w-full items-end overflow-visible">
                <div
                  className={trackClass}
                  style={{
                    animationDuration: `${cfg.durationSec}s`,
                    animationDelay: `${cfg.delaySec}s`,
                  }}
                >
                  {[0, 1].map((dupIdx) => (
                    <div
                      key={dupIdx}
                      className="flex shrink-0 items-end gap-4 pr-4"
                    >
                      {halfItems.map((item, itemIdx) => (
                        <div
                          key={`${rowIdx}-${dupIdx}-${item.id}-${itemIdx}`}
                          className="hero-portrait-item pointer-events-auto relative flex h-28 w-24 xl:h-[122px] xl:w-[104px] shrink-0 items-end justify-center"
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
