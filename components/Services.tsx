"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type TouchEvent,
} from "react";
import { flushSync } from "react-dom";
import {
  SERVICE_TABS,
  mediaForService,
  perPageFor,
  type Ratio,
  type ServiceTabId,
} from "@/data/services";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  CursorIcon,
  PlayIcon,
} from "./icons";
import { MediaPlaceholder } from "./MediaPlaceholder";
import { Lightbox } from "./Lightbox";
import { Reveal } from "./Reveal";

function pad(i: number) {
  return String(i + 1).padStart(2, "0");
}

const TAB_META: Record<ServiceTabId, { label: string; icon: ReactNode }> = {
  design: { label: "Дизайн", icon: <CursorIcon size={17} /> },
  video: { label: "Монтаж відео", icon: <PlayIcon size={16} /> },
};

export function Services() {
  const [tabId, setTabId] = useState<ServiceTabId>("design");
  // null = no service card expanded (default state); index = that card is open
  // and drives the showcase panel.
  const [svcIndex, setSvcIndex] = useState<number | null>(null);
  const [format, setFormat] = useState<Ratio>("9 / 16");
  const [page, setPage] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  // Bumped each time the lightbox closes, so the active rail segment
  // remounts and restarts its countdown from 0 (rather than resuming from
  // wherever it was frozen while the video played).
  const [restartTick, setRestartTick] = useState(0);
  const lightboxWasOpenRef = useRef(false);

  const tab = SERVICE_TABS.find((t) => t.id === tabId)!;
  const service = svcIndex !== null ? tab.services[svcIndex] : null;
  const isDesign = service?.key === "design";

  const media = service ? mediaForService(service, format) : [];
  const ratio = media[0]?.ratio ?? "9 / 16";
  const perPage = perPageFor(ratio);
  const pages = Math.max(1, Math.ceil(media.length / perPage));
  const currentPage = Math.min(page, pages - 1);
  const pageItems = media.slice(
    currentPage * perPage,
    currentPage * perPage + perPage
  );
  const stretchPanel = !(isDesign && format === "9 / 16");
  const lightboxOpen = lightboxIndex !== null;
  // While the lightbox is open, treat the rail as paused (same as
  // hover/focus/touch) so the gallery doesn't advance behind the viewer.
  const railPaused = isPaused || lightboxOpen;

  // Auto-advances the case gallery every 4s; pauses on hover/focus/touch/
  // lightbox and restarts from 0 whenever the page changes (manually or
  // automatically) or the lightbox closes.
  useEffect(() => {
    if (pages <= 1 || railPaused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const id = setTimeout(() => {
      setPage((p) => (Math.min(p, pages - 1) + 1) % pages);
    }, 4000);
    return () => clearTimeout(id);
  }, [currentPage, pages, railPaused, restartTick]);

  // Marks a fresh countdown (via restartTick) the moment the lightbox closes,
  // so the segment that was frozen mid-fill starts over instead of resuming.
  useLayoutEffect(() => {
    if (lightboxWasOpenRef.current && !lightboxOpen) {
      setRestartTick((t) => t + 1);
    }
    lightboxWasOpenRef.current = lightboxOpen;
  }, [lightboxOpen]);

  // Direct links: /#decks opens "Презентації" and scrolls to it. Waits a frame
  // so the page is laid out, and renders the card before scrolling to it.
  useEffect(() => {
    let frame = 0;
    function openFromHash() {
      const key = window.location.hash.slice(1);
      const target = SERVICE_TABS.find((t) =>
        t.services.some((s) => s.key === key)
      );
      if (!target) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        flushSync(() => {
          setTabId(target.id);
          setSvcIndex(target.services.findIndex((s) => s.key === key));
          setPage(0);
        });
        // On desktop the gallery starts level with the first card, so scroll to
        // the whole column: going to the third card would cut the gallery off.
        const card = document.getElementById(key);
        const desktop = window.matchMedia("(min-width: 768px)").matches;
        (desktop ? card?.parentElement : card)?.scrollIntoView({
          behavior: "instant",
        });
      });
    }
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", openFromHash);
    };
  }, []);

  function selectTab(id: ServiceTabId) {
    setTabId(id);
    setSvcIndex(null);
    setPage(0);
  }
  function selectService(i: number) {
    setSvcIndex((current) => (current === i ? null : i));
    setPage(0);
  }
  function selectFormat(f: Ratio) {
    setFormat(f);
    setPage(0);
  }
  function prevPage() {
    setPage((p) => (Math.min(p, pages - 1) - 1 + pages) % pages);
  }
  function nextPage() {
    setPage((p) => (Math.min(p, pages - 1) + 1) % pages);
  }

  function onTouchStart(e: TouchEvent) {
    setTouchStartX(e.touches[0].clientX);
  }
  function onTouchEnd(e: TouchEvent) {
    if (touchStartX === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 40) {
      if (dx < 0) nextPage();
      else prevPage();
    }
    setTouchStartX(null);
  }
  function onGalleryKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (pages <= 1) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    // The focused example unmounts with its page, so keep focus on the gallery.
    e.currentTarget.focus();
    if (e.key === "ArrowLeft") prevPage();
    else nextPage();
  }

  // Shared between the desktop side panel and the mobile inline preview
  // (rendered inside whichever service card is open) — always reflects
  // `service`, the currently selected card, so both mounts stay in sync.
  const showcaseContent = (
    <>
      <div className="mb-4 flex items-center justify-between gap-3.5 max-sm:gap-1.5">
        <p className="m-0 text-[18px] max-sm:text-[15px] text-label">Приклад</p>
        <div className="flex items-center gap-2.5">
          {isDesign ? (
            <div className="flex gap-1 max-sm:gap-0.5 rounded-pill border border-white/90 bg-white/50 p-1 max-sm:p-0.5">
              {(["9 / 16", "4 / 5"] as Ratio[]).map((f) => {
                const active = format === f;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => selectFormat(f)}
                    className={`rounded-pill px-3.5 max-sm:px-2 py-1.5 text-[18px] max-sm:text-[15px] transition-all duration-200 ${
                      active ? "bg-ink text-bg-base" : "bg-transparent text-label"
                    }`}
                  >
                    {f === "4 / 5" ? "Каруселі" : "Креативи"}
                  </button>
                );
              })}
            </div>
          ) : null}
          {service && !isDesign ? (
            <p className="m-0 text-[18px] max-sm:text-[15px] text-label">{service.title}</p>
          ) : null}
        </div>
      </div>

      {service ? (
        <div
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div
            tabIndex={pages > 1 ? 0 : -1}
            onKeyDown={onGalleryKeyDown}
            onTouchStart={(e) => {
              onTouchStart(e);
              setIsPaused(true);
            }}
            onTouchEnd={(e) => {
              onTouchEnd(e);
              setIsPaused(false);
            }}
            // Keyboard focus only: a clicked example gets focus back when the
            // lightbox closes, and that must not leave the gallery paused.
            onFocus={(e) => {
              if (e.target.matches(":focus-visible")) setIsPaused(true);
            }}
            onBlur={() => setIsPaused(false)}
            className="relative overflow-hidden rounded-frame bg-ink/6 outline-bronze-deep focus-visible:outline-3 focus-visible:outline-offset-2 not-focus-visible:outline-none"
          >
            <div
              className="flex items-stretch transition-transform duration-[480ms] ease-[cubic-bezier(0.65,0.05,0.36,1)]"
              style={{
                flexWrap: perPage === 4 ? "wrap" : "nowrap",
                gap: perPage === 1 ? "0px" : "12px",
              }}
            >
              {pageItems.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => setLightboxIndex(currentPage * perPage + i)}
                  className={`relative min-w-0 flex-none outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-frame after:border-bronze-deep focus-visible:after:border-4 ${
                    item.kind === "video" ? "cursor-pointer" : "cursor-zoom-in"
                  }`}
                  style={{
                    width: perPage === 1 ? "100%" : "calc(50% - 6px)",
                    aspectRatio: item.ratio,
                  }}
                >
                  <MediaPlaceholder
                    ratio={item.ratio}
                    kind={item.kind}
                    alt={item.alt}
                    src={item.src}
                    poster={item.poster}
                    fill
                  />
                </button>
              ))}
            </div>

            {pages > 1 ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    prevPage();
                  }}
                  aria-label="Попередній приклад"
                  className="absolute top-1/2 left-3 flex h-10.5 w-10.5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill bg-ink/70 text-bg-base transition-colors hover:bg-ink"
                >
                  <ArrowLeftIcon size={18} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    nextPage();
                  }}
                  aria-label="Наступний приклад"
                  className="absolute top-1/2 right-3 flex h-10.5 w-10.5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill bg-ink/70 text-bg-base transition-colors hover:bg-ink"
                >
                  <ArrowRightIcon size={18} />
                </button>
              </>
            ) : null}
          </div>

          {pages > 1 ? (
            <div
              role="tablist"
              aria-label="Приклади кейсів"
              className="mt-3.5 flex gap-1.5"
            >
              {Array.from({ length: pages }, (_, i) => {
                const isDone = i < currentPage;
                const isActive = i === currentPage;
                return (
                  <button
                    key={i}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Приклад ${i + 1} з ${pages}`}
                    onClick={() => setPage(i)}
                    className="h-[3px] flex-1 cursor-pointer overflow-hidden rounded-pill bg-ink/12"
                  >
                    <span
                      key={isActive ? `${currentPage}-${restartTick}` : "static"}
                      className={`block h-full rounded-pill bg-ink motion-reduce:!w-full motion-reduce:!animate-none ${
                        isDone
                          ? "w-full"
                          : isActive
                            ? `w-0 animate-[rail-fill_4000ms_linear_forwards] ${
                                railPaused ? "[animation-play-state:paused]" : ""
                              }`
                            : "w-0"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="flex min-h-[260px] flex-1 flex-col items-center justify-center gap-4 rounded-frame bg-ink/6 px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-pill border border-ink/10 bg-white/70 text-bronze-deep">
            <CursorIcon size={19} />
          </span>
          <div>
            <p className="m-0 text-[20px] max-sm:text-[18px] font-medium text-ink">
              Оберіть послугу
            </p>
            <p className="m-0 mt-1 text-[18px] text-label">
              щоб побачити приклади робіт і ціну
            </p>
          </div>
        </div>
      )}
    </>
  );

  return (
    <section
      id="services"
      data-screen-label="Services"
      className="px-[clamp(14px,4vw,60px)] py-[clamp(48px,7vw,110px)]"
    >
      <div className="rounded-panel-services border border-white/90 bg-[linear-gradient(180deg,#F1F0EC_0%,#FAFAF7_60%)] p-[clamp(24px,4vw,56px)]">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <h2 className="m-0 text-[clamp(38px,9vw,108px)] leading-[0.95] font-normal tracking-[-0.04em]">
            послуги
            <br />
            <span className="text-[clamp(38px,9vw,108px)] text-bronze-deep">та прайс</span>
          </h2>
          <p className="m-0 text-[18px] max-sm:text-[15px] text-label-light">Оберіть напрям</p>
        </div>

        <div className="mt-[clamp(24px,3vw,40px)] flex flex-wrap gap-2.5">
          {SERVICE_TABS.map((t, i) => {
            const active = t.id === tabId;
            return (
              <Reveal key={t.id} delay={i * 80} className="flex-[1_1_200px]">
                <button
                  type="button"
                  onClick={() => selectTab(t.id)}
                  className={`flex w-full items-center gap-3.5 rounded-card-sm border border-ink px-5.5 py-4.5 text-left text-[clamp(22px,1.6vw,24px)] max-sm:text-[20px] font-medium tracking-[-0.01em] transition-all duration-200 ${
                    active
                      ? "bg-ink text-bg-base hover:bg-[#262626]"
                      : "bg-[#F1F0EC] text-ink"
                  }`}
                >
                  <span className="inline-flex text-[19px] opacity-90">
                    {TAB_META[t.id].icon}
                  </span>
                  {TAB_META[t.id].label}
                </button>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 items-stretch gap-4 md:grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
          <div className="flex scroll-mt-6 flex-col gap-2.5">
            {tab.services.map((sv, i) => {
              const open = i === svcIndex;
              return (
                <Reveal
                  key={sv.key}
                  id={sv.key}
                  delay={i * 70}
                  className={`scroll-mt-14 overflow-hidden rounded-card border transition-colors duration-200 ${
                    open
                      ? "border-bronze/50 bg-white"
                      : "border-ink/8 bg-[#F6F5F2] hover:bg-white"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectService(i)}
                    aria-expanded={open}
                    className="flex w-full items-center gap-4 bg-transparent px-5 py-5 text-left text-inherit"
                  >
                    <span className="text-[18px] tracking-[0.12em] text-label-lightest">
                      {pad(i)}
                    </span>
                    <span className="flex-1">
                      <span className="block text-[clamp(22px,1.7vw,24px)] max-sm:text-[20px] leading-[1.25] font-medium tracking-[-0.02em]">
                        {sv.title}
                      </span>
                      <span className="mt-1 block text-[18px] max-sm:text-[15px] text-label">
                        {sv.priceHint}
                      </span>
                    </span>
                    <span
                      className={`flex h-8.5 w-8.5 flex-none items-center justify-center rounded-pill border border-ink/18 ${
                        open ? "bg-ink text-bg-base" : "bg-transparent text-ink"
                      }`}
                    >
                      <ArrowUpRightIcon size={17} />
                    </span>
                  </button>
                  {open ? (
                    <div className="px-5 pb-6">
                      <div className="glass-showcase relative mb-5 flex flex-col rounded-panel-showcase p-[clamp(16px,2vw,24px)] md:hidden">
                        {showcaseContent}
                      </div>

                      <p className="m-0 mb-2.5 text-[18px] max-sm:text-[15px] text-label-lightest">
                        Що входить
                      </p>
                      {sv.includes.map((inc) => (
                        <div
                          key={inc}
                          className="flex gap-2.5 py-1.5 text-[18px] max-sm:text-[15px] leading-[1.45] text-body-muted"
                        >
                          <span className="text-bronze">✓</span>
                          {inc}
                        </div>
                      ))}

                      <p className="m-0 mt-5.5 mb-2.5 text-[18px] max-sm:text-[15px] text-label-lightest">
                        Вартість
                      </p>
                      {sv.prices.map((p) => (
                        <div
                          key={p.label}
                          className="flex items-baseline gap-2.5 border-b border-ink/7 py-1.5"
                        >
                          <span className="text-[20px] max-sm:text-[18px] text-body-muted">
                            {p.label}
                          </span>
                          <span className="h-px flex-1" />
                          <span className="text-[20px] max-sm:text-[18px] font-semibold tracking-[-0.01em] whitespace-nowrap">
                            {p.value}
                          </span>
                        </div>
                      ))}

                      {sv.packages ? (
                        <div className="mt-4.5 rounded-plate border border-ink/6 bg-bg-raised p-4.5">
                          <p className="m-0 mb-2.5 text-[20px] max-sm:text-[18px] font-semibold tracking-[-0.01em]">
                            {sv.packagesTitle}
                          </p>
                          {sv.packages.map((pk) => (
                            <div
                              key={pk.label}
                              className="flex items-baseline gap-2.5 py-1.5"
                            >
                              <span className="text-[20px] max-sm:text-[18px] text-body-muted">
                                {pk.label}
                              </span>
                              <span className="flex-1 border-b border-dotted border-ink/20" />
                              <span className="text-[20px] max-sm:text-[18px] font-semibold">
                                {pk.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {sv.note ? (
                        <p className="m-0 mt-3.5 text-[18px] max-sm:text-[15px] leading-[1.5] text-label-light">
                          {sv.note}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </Reveal>
              );
            })}
          </div>

          <Reveal
            delay={120}
            className={`glass-showcase relative hidden flex-col rounded-panel-showcase p-[clamp(16px,2vw,24px)] md:flex ${
              service && !stretchPanel ? "self-start" : "self-stretch"
            }`}
          >
            {showcaseContent}
            <div className="min-h-0 flex-1" />
          </Reveal>
        </div>
      </div>

      {lightboxIndex !== null ? (
        <Lightbox
          items={media}
          index={lightboxIndex}
          onNavigate={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
        />
      ) : null}
    </section>
  );
}
