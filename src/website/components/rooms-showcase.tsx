"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CURATED_ROOMS, type RoomCategory } from "@/lib/rooms";
import { RoomAmbientGraphic, RoomIcon } from "@/website/components/room-graphics";

type FilterKind = "all" | RoomCategory;

export function RoomsShowcase() {
  const [filterKind, setFilterKind] = useState<FilterKind>("all");
  const visibleRooms = filterKind === "all" ? CURATED_ROOMS : CURATED_ROOMS.filter((room) => room.category === filterKind);
  const [selectedSlug, setSelectedSlug] = useState(CURATED_ROOMS[0].slug);
  const carouselRef = useRef<HTMLDivElement>(null);
  const active = visibleRooms.find((room) => room.slug === selectedSlug) ?? visibleRooms[0];

  function scrollCarousel(dir: -1 | 1) {
    const el = carouselRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.65), behavior: "smooth" });
  }

  const filterTabs: { id: FilterKind; label: string; count: number }[] = [
    { id: "all", label: "All rooms", count: CURATED_ROOMS.length },
    { id: "one-to-one", label: "1-on-1 rooms", count: CURATED_ROOMS.filter((r) => r.category === "one-to-one").length },
    { id: "group", label: "Group rooms", count: CURATED_ROOMS.filter((r) => r.category === "group").length },
  ];

  return (
    <section
      className="rs-section"
      aria-labelledby="rooms-showcase-title"
      style={
        {
          "--rs-accent": active.accent,
          "--rs-accent-soft": active.accentSoft,
        } as React.CSSProperties
      }
    >
      <div className="rs-header">
        <div className="rs-header-copy">
          <span className="meta">02 · 1-ON-1 &amp; GROUP ROOMS</span>
          <h2 id="rooms-showcase-title">Choose a room built for your exact mood.</h2>
        </div>
        <div className="rs-header-right">
          <div className="rs-filter-row" role="tablist" aria-label="Filter rooms by type">
            {filterTabs.map((tab) => {
              const isSelected = filterKind === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`rs-filter-btn ${isSelected ? "is-active" : ""}`}
                  onClick={() => {
                    setFilterKind(tab.id);
                    const nextList = tab.id === "all" ? CURATED_ROOMS : CURATED_ROOMS.filter((r) => r.category === tab.id);
                    if (nextList[0]) setSelectedSlug(nextList[0].slug);
                  }}
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="rs-kind-glide"
                      className="rs-filter-glide"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      aria-hidden="true"
                    />
                  ) : null}
                  <span>{tab.label}</span>
                  <i>{tab.count}</i>
                </button>
              );
            })}
          </div>
          <Link className="btn-ghost" href="/groups">
            Live groups &rarr;
          </Link>
        </div>
      </div>

      {/* Featured Spotlight Stage */}
      <div className="rs-spotlight panel">
        <RoomAmbientGraphic accent={active.accent} accentSoft={active.accentSoft} />

        <div className="rs-spotlight-media">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.slug}
              className="rs-spotlight-img-wrap"
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            >
              <Image
                src={active.image}
                alt={active.imageAlt}
                fill
                sizes="(max-width: 900px) 100vw, 56vw"
                className="rs-spotlight-img"
                priority
              />
            </motion.div>
          </AnimatePresence>
          <div className="rs-spotlight-scrim" aria-hidden="true" />
          <div className="rs-spotlight-badge-row">
            <span className="rs-badge">
              <i aria-hidden="true" />
              {active.schedule}
            </span>
            <span className="rs-badge rs-badge-muted">{active.capacity}</span>
          </div>
        </div>

        <div className="rs-spotlight-body">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={active.slug}
              className="rs-spotlight-copy"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="rs-title-row">
                <RoomIcon slug={active.slug} size={50} />
                <div>
                  <span className="rs-eyebrow">{active.eyebrow}</span>
                  <h3>{active.name}</h3>
                </div>
              </div>

              <p className="rs-tagline">{active.tagline}</p>
              <p className="quiet rs-desc">{active.description}</p>

              <ul className="rs-vibes" aria-label="Room vibe tags">
                {active.vibeTags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </ul>

              <div className="rs-cta-row">
                <Link className="btn rs-enter-btn" href={`/rooms/${active.slug}`}>
                  Enter {active.name} &rarr;
                </Link>
                <span className="meta">{active.format}</span>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Interactive Horizontal Rooms Carousel */}
      <div className="rs-carousel-shell">
        <div className="rs-carousel-bar">
          <span className="meta">{visibleRooms.length} {filterKind === "all" ? "ROOMS" : filterKind === "one-to-one" ? "1-ON-1 ROOMS" : "GROUP ROOMS"} · SWIPE OR SCROLL</span>
          <div className="rs-carousel-arrows">
            <button type="button" className="rs-arrow-btn" onClick={() => scrollCarousel(-1)} aria-label="Scroll rooms left">&larr;</button>
            <button type="button" className="rs-arrow-btn" onClick={() => scrollCarousel(1)} aria-label="Scroll rooms right">&rarr;</button>
          </div>
        </div>
        <div ref={carouselRef} className="rs-carousel" role="tablist" aria-label="Select a themed room">
          {visibleRooms.map((room) => {
          const isSelected = room.slug === active.slug;
          return (
            <button
              key={room.slug}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`rs-card ${isSelected ? "is-active" : ""}`}
              style={
                {
                  "--card-accent": room.accent,
                  "--card-soft": room.accentSoft,
                } as React.CSSProperties
              }
              onClick={() => setSelectedSlug(room.slug)}
              onMouseEnter={() => setSelectedSlug(room.slug)}
            >
              <div className="rs-card-media">
                <Image
                  src={room.image}
                  alt={room.imageAlt}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="rs-card-img"
                />
                <div className="rs-card-scrim" aria-hidden="true" />
                <span className="rs-card-index">{room.index}</span>
                <div className="rs-card-icon">
                  <RoomIcon slug={room.slug} size={34} />
                </div>
              </div>
              <div className="rs-card-info">
                <strong>{room.name}</strong>
                <span>{room.schedule}</span>
              </div>
            </button>
          );
        })}
        </div>
      </div>
    </section>
  );
}
