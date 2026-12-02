import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./HomePage.module.css";

export default function HomePage() {
  const navigate = useNavigate();

  // Parallax halus mengikuti kursor — photostrip & lapisan bentuk bergeser
  // berlawanan arah biar ada kesan kedalaman. Dimatikan kalau user memakai
  // prefers-reduced-motion (konsisten dengan prinsip desain).
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    function handleMove(e: MouseEvent) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setParallax({
          x: e.clientX / window.innerWidth - 0.5,
          y: e.clientY / window.innerHeight - 0.5,
        });
      });
    }

    window.addEventListener("mousemove", handleMove);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={styles.page}>
      <div className={styles.blobTeal} aria-hidden="true" />
      <div className={styles.blobPurple} aria-hidden="true" />
      <div className={styles.blobYellow} aria-hidden="true" />
      <div className={styles.blobPink} aria-hidden="true" />

      {/* Bentuk-bentuk Memphis yang melayang + parallax berlawanan arah */}
      <div
        className={styles.shapesLayer}
        aria-hidden="true"
        style={{ transform: `translate3d(${parallax.x * -16}px, ${parallax.y * -12}px, 0)` }}
      >
        <svg className={`${styles.shape} ${styles.shapeRing}`} viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="17" fill="none" stroke="var(--color-teal-bright)" strokeWidth="6" />
        </svg>

        <svg className={`${styles.shape} ${styles.shapePlus}`} viewBox="0 0 44 44">
          <path d="M18 2 h8 v16 h16 v8 h-16 v16 h-8 v-16 h-16 v-8 h16 z" fill="var(--color-bold-purple)" />
        </svg>

        <svg className={`${styles.shape} ${styles.shapeTriangle}`} viewBox="0 0 44 40">
          <polygon points="22,3 41,37 3,37" fill="var(--color-sun-yellow)" stroke="var(--color-ink-black)" strokeWidth="3" strokeLinejoin="round" />
        </svg>

        <svg className={`${styles.shape} ${styles.shapeZigzag}`} viewBox="0 0 96 24">
          <path
            d="M3 18 L15 6 L27 18 L39 6 L51 18 L63 6 L75 18 L87 6"
            fill="none"
            stroke="var(--color-pink-pop)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <svg className={`${styles.shape} ${styles.shapeDot}`} viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill="var(--color-pink-pop)" />
        </svg>

        <svg className={`${styles.shape} ${styles.shapeCross}`} viewBox="0 0 20 20">
          <path d="M10 2 v16 M2 10 h16" stroke="var(--color-teal-bright)" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>

      <TopMarquee />

      <main className={styles.hero}>
        {/* Parallax searah kursor (kebalikan dari shapesLayer → kesan depth) */}
        <div
          className={styles.stripParallax}
          style={{ transform: `translate3d(${parallax.x * 18}px, ${parallax.y * 14}px, 0)` }}
        >
          <div className={styles.photostrip} aria-hidden="true">
            <div className={styles.photostripFrame} style={{ background: "var(--color-teal-bright)", animationDelay: "0.85s" }}>
              <span className={styles.frameFace}>😎</span>
            </div>
            <div className={styles.photostripFrame} style={{ background: "var(--color-sun-yellow)", animationDelay: "1s" }}>
              <span className={styles.frameFace}>🎉</span>
            </div>
            <div className={styles.photostripFrame} style={{ background: "var(--color-bold-purple)", animationDelay: "1.15s" }}>
              <span className={styles.frameFace}>✨</span>
            </div>
            <span className={styles.photostripLabel}>memoire</span>
          </div>
        </div>

        <div className={styles.copy}>
          <span className={styles.eyebrow}>photobooth pribadimu</span>

          <h1 className={styles.title}>
            <span className={styles.titleWrap}>
              {"Memoire".split("").map((char, i) => (
                <span key={i} className={styles.titleLetter} style={{ animationDelay: `${0.3 + i * 0.055}s` }}>
                  <span className={styles.titleLetterInner}>{char}</span>
                </span>
              ))}

              <SparkleSvg className={styles.sparkleA} />
              <SparkleSvg className={styles.sparkleB} />

              <svg className={styles.underline} viewBox="0 0 220 20" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path
                  d="M2 14C40 4 80 4 110 12C140 20 180 4 218 10"
                  fill="none"
                  stroke="var(--color-pink-pop)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p className={styles.tagline}>
            Pilih template, Nyalain kamera, senyum tiga detik — hasilnya langsung
            jadi photostrip yang siap disimpan &amp; dibagikan.
          </p>

          <button type="button" className={styles.cta} onClick={() => navigate("/template")}>
            Ayo mulai!
            <span className={styles.ctaArrow} aria-hidden="true">
              →
            </span>
          </button>

          <ul className={styles.chips} aria-label="Fitur utama">
            <li className={styles.chip} style={{ animationDelay: "0.55s", "--tilt": "-2deg" } as React.CSSProperties}>
              🎞️ Bermacam template
            </li>
            <li className={styles.chip} style={{ animationDelay: "0.65s", "--tilt": "1.5deg" } as React.CSSProperties}>
              🎨 Filter warna
            </li>
            <li className={styles.chip} style={{ animationDelay: "0.75s", "--tilt": "-1deg" } as React.CSSProperties}>
              ✨ Stiker &amp; emoji
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}

/** Banner teks berjalan di tepi atas — elemen retro khas Memphis/Retro Pop. */
const MARQUEE_WORDS = ["photobooth pribadimu", "ambil foto", "hias stiker & emoji", "simpan otomatis"];

// Didefinisikan di level modul supaya tidak dibuat ulang tiap render
// (komponen baru per render = seluruh isi marquee di-mount ulang).
function MarqueeHalf() {
  return (
    <>
      {Array.from({ length: 3 }).flatMap((_, round) =>
        MARQUEE_WORDS.map((word, i) => (
          <span key={`${round}-${i}`} className={styles.marqueeItem}>
            {word}
            <span className={styles.marqueeStar}>✦</span>
          </span>
        ))
      )}
    </>
  );
}

function TopMarquee() {
  return (
    <div className={styles.marquee} aria-hidden="true">
      <div className={styles.marqueeTrack}>
        <MarqueeHalf />
        <MarqueeHalf />
      </div>
    </div>
  );
}

function SparkleSvg({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="-12 -12 24 24" aria-hidden="true">
      <path
        d="M0 -11 Q 1.8 -1.8 11 0 Q 1.8 1.8 0 11 Q -1.8 1.8 -11 0 Q -1.8 -1.8 0 -11 Z"
        fill="var(--color-sun-yellow)"
        stroke="var(--color-ink-black)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
