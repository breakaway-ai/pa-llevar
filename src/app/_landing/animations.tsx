"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionConfig, motion } from "motion/react";
import { useRef, type ComponentProps, type ReactNode } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * GSAP anima la entrada (hero, pasos, chat, tarjetas) y el papel picado.
 * Todo usa gsap.from(): sin JS o con movimiento reducido, el contenido se queda visible y quieto.
 */
export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const done = { clearProps: "transform,opacity,visibility" };

        gsap
          .timeline({ defaults: { ease: "power3.out", duration: 0.7 } })
          .from("[data-hero]", { y: 24, autoAlpha: 0, stagger: 0.1, ...done })
          .from(
            "[data-hero-card]",
            {
              y: 48,
              rotate: 6,
              autoAlpha: 0,
              duration: 0.9,
              ease: "back.out(1.5)",
              ...done,
            },
            "-=0.5",
          );

        gsap.to("[data-papel]", {
          skewX: 1.2,
          duration: 2.6,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
          transformOrigin: "50% 0%",
        });

        ScrollTrigger.batch("[data-reveal]", {
          start: "top 88%",
          once: true,
          onEnter: (els) =>
            gsap.from(els, {
              y: 28,
              autoAlpha: 0,
              duration: 0.6,
              stagger: 0.1,
              ease: "power2.out",
              ...done,
            }),
        });

        gsap.utils.toArray<HTMLElement>("[data-step]").forEach((step) => {
          gsap.from(step, {
            x: -20,
            autoAlpha: 0,
            duration: 0.6,
            ease: "power2.out",
            scrollTrigger: { trigger: step, start: "top 85%", once: true },
            ...done,
          });
          const line = step.querySelector("[data-step-line]");
          if (line) {
            gsap.from(line, {
              scaleY: 0,
              transformOrigin: "50% 0%",
              ease: "none",
              scrollTrigger: {
                trigger: step,
                start: "top 70%",
                end: "bottom 60%",
                scrub: true,
              },
            });
          }
        });

        const bubbles = gsap.utils.toArray<HTMLElement>("[data-bubble]");
        if (bubbles.length) {
          gsap.from(bubbles, {
            y: 14,
            scale: 0.92,
            autoAlpha: 0,
            duration: 0.45,
            stagger: 0.45,
            ease: "back.out(1.8)",
            scrollTrigger: {
              trigger: bubbles[0],
              start: "top 80%",
              once: true,
            },
            ...done,
          });
        }
      });
    },
    { scope: root },
  );

  return (
    <MotionConfig reducedMotion="user">
      <div ref={root} className="contents">
        {children}
      </div>
    </MotionConfig>
  );
}

const spring = { type: "spring", stiffness: 380, damping: 26 } as const;

/** Tarjeta que se levanta al pasar el cursor y se hunde al tocarla (Motion). */
export function LiftCard({ children, ...props }: ComponentProps<typeof motion.li>) {
  return (
    <motion.li {...props} whileHover={{ y: -6 }} whileTap={{ scale: 0.98 }} transition={spring}>
      {children}
    </motion.li>
  );
}

export function LogoHover({ children }: { children: ReactNode }) {
  return (
    <motion.li whileHover={{ scale: 1.08, rotate: -2 }} transition={spring}>
      {children}
    </motion.li>
  );
}
