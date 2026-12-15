"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { tourSections } from "@/lib/tour-sections";
import styles from "./tour.module.css";

const navLinks = [
  { label: "Platform", href: "#s1" },
  { label: "AI", href: "#s4" },
  { label: "Log in", href: "/login" },
  { label: "Sign up", href: "/signup" },
];

export function Tour() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<import("./stage").TourStage | null>(null);
  const [active, setActive] = useState(0);
  const [progress, setProgress] = useState(0);
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    // three.js is only loaded in the browser, after first paint.
    import("./stage")
      .then(({ TourStage }) => {
        if (cancelled) return;
        try {
          stageRef.current = new TourStage(canvas, tourSections);
          stageRef.current.setSection(indexFromScroll());
        } catch {
          setWebgl(false);
        }
      })
      .catch(() => setWebgl(false));
    return () => {
      cancelled = true;
      stageRef.current?.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? window.scrollY / max : 0);
      const i = indexFromScroll();
      setActive(i);
      stageRef.current?.setSection(i);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const goTo = useCallback((i: number) => {
    window.scrollTo({ top: i * window.innerHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea")) return;
      const i = indexFromScroll();
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        goTo(Math.min(tourSections.length - 1, i + 1));
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        goTo(Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo]);

  const section = tourSections[active];
  const next = tourSections[active + 1];
  const last = tourSections.length - 1;

  return (
    <div className={`${styles.root} ${section.dark ? styles.dark : ""} ${webgl ? "" : styles.noWebgl}`}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />

      {/* Scroll track: one screen per section, snapped. */}
      <div className={styles.track}>
        {tourSections.map((s, i) => (
          <section key={s.label} id={`s${i}`} className={styles.snap} aria-label={s.title} />
        ))}
      </div>

      <header className={styles.header}>
        <button className={styles.logo} onClick={() => goTo(0)}>
          TalentHub AI
        </button>
        <nav className={styles.nav}>
          {navLinks.map((l) => (
            <a key={l.label} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
      </header>

      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          className={styles.panels}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={styles.left}>
            <h1 className={active === 0 ? styles.titleHuge : styles.title}>{section.title}</h1>
            <p className={styles.kicker}>{section.kicker}</p>
            <p className={styles.lead}>{section.lead}</p>
            {section.body && <p className={styles.body}>{section.body}</p>}
            {section.meta && <p className={styles.meta}>{section.meta}</p>}
            {active === 0 && (
              <div className={styles.ctaRow}>
                <button className={styles.cta} onClick={() => goTo(1)}>
                  Start the tour ↓
                </button>
                <span className={styles.hint}>or scroll down</span>
              </div>
            )}
            {active === last && (
              <div className={styles.ctaRow}>
                <a className={styles.cta} href="/signup">
                  Create a profile →
                </a>
                <a className={styles.ctaGhost} href="/signup?as=employer">
                  Start hiring →
                </a>
              </div>
            )}
          </div>

          {section.list && (
            <div className={styles.right}>
              <p className={styles.listTitle}>{section.listTitle}</p>
              <ul className={styles.list}>
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <footer className={styles.footer}>
        <button className={styles.next} onClick={() => goTo(next ? active + 1 : 0)}>
          {next ? `Next: ${next.label} ↓` : "Back to start ↑"}
        </button>
        <nav className={styles.timeline} aria-label="Sections">
          <div className={styles.rail}>
            <div className={styles.railFill} style={{ width: `${progress * 100}%` }} />
            <div className={styles.knob} style={{ left: `${progress * 100}%` }} />
          </div>
          <ol className={styles.ticks}>
            {tourSections.map((s, i) => (
              <li key={s.label} style={{ left: `${(i / last) * 100}%` }}>
                <button
                  onClick={() => goTo(i)}
                  className={i === active ? styles.tickActive : styles.tick}
                  aria-current={i === active ? "step" : undefined}
                >
                  <span>{s.tick}</span>
                  <span>{s.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      </footer>
    </div>
  );
}

function indexFromScroll() {
  return Math.max(0, Math.min(tourSections.length - 1, Math.round(window.scrollY / window.innerHeight)));
}
