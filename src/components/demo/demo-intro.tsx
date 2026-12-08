"use client";

import {
  markDemoIntroPlayed,
  shouldPlayDemoIntro,
} from "@/lib/demo/session";
import { SPLASH_LOGO_FILE } from "@/lib/splash";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/** Square stage. The logo file is square; the reference cone was 150×142. */
const STAGE = 150;
/**
 * Mouth of `/vibeup-splash-logo-inline.png` (256px), measured on the artwork.
 * Reference SVG mouth was 49% × 48.2% of a 100×94.4 viewBox.
 */
const MOUTH_X = STAGE * 0.5115;
const MOUTH_Y = STAGE * 0.47;

const POP_AT = 430;
const LEAVE_AT = 2300;
const LEAVE_MS = 400;
const SKIP_MS = 160;
const REDUCED_LEAVE_AT = 900;

const WORDS = [
  { text: "Cool", tone: "teal", delay: "0.65s" },
  { text: "people", tone: "", delay: "0.72s" },
  { text: "plan", tone: "", delay: "0.79s" },
  { text: "cool", tone: "pink", delay: "0.86s" },
  { text: "parties.", tone: "", delay: "0.93s" },
] as const;

const CONFETTI_COLORS = ["#E884AD", "#59A8AB", "#FFFFFF", "#E884AD", "#59A8AB"];

const INTRO_CSS = `
.vu-demo-intro{
  position:fixed;
  inset:0;
  z-index:10050;
  display:flex;
  flex-direction:column;
  align-items:center;
  justify-content:center;
  gap:28px;
  overflow:hidden;
  background:#0F1115;
  transition:opacity .4s ease,transform .4s ease;
}
.vu-demo-intro.is-leaving{
  opacity:0;
  transform:scale(1.03);
  pointer-events:none;
}
.vu-demo-intro.is-skip{transition-duration:.16s}
.vu-demo-intro-stage{position:relative;width:${STAGE}px;height:${STAGE}px}
.vu-demo-intro-cone{
  position:absolute;
  inset:0;
  transform-origin:24% 80%;
  opacity:0;
  mix-blend-mode:lighten;
  pointer-events:none;
  background-image:url("${SPLASH_LOGO_FILE}");
  background-repeat:no-repeat;
  background-position:center;
  background-size:contain;
  animation:vu-demo-cone-in .48s cubic-bezier(.34,1.56,.64,1) forwards, vu-demo-cone-kick .32s ease-out .43s;
}
@keyframes vu-demo-cone-in{
  from{opacity:0;transform:scale(.4) rotate(-24deg)}
  to{opacity:1;transform:scale(1) rotate(0)}
}
@keyframes vu-demo-cone-kick{
  0%{transform:translate(0,0) rotate(0)}
  35%{transform:translate(-4px,5px) rotate(-5deg)}
  100%{transform:translate(0,0) rotate(0)}
}
.vu-demo-intro-bit{
  position:absolute;
  left:0;
  top:0;
  pointer-events:none;
  will-change:transform,opacity;
}
.vu-demo-intro-line{
  margin:0;
  max-width:100%;
  padding:0 16px;
  box-sizing:border-box;
  font-family:var(--font-brand),Montserrat,system-ui,sans-serif;
  font-weight:800;
  font-size:min(30px,calc((100vw - 36px) / 18));
  line-height:1.15;
  letter-spacing:-.4px;
  white-space:nowrap;
  text-align:center;
  color:#F5F5F7;
}
.vu-demo-intro-word{
  display:inline-block;
  opacity:0;
  transform:translateY(14px);
  animation:vu-demo-word .45s cubic-bezier(.22,1,.36,1) forwards;
}
.vu-demo-intro-word.teal{color:#3ECFCF}
.vu-demo-intro-word.pink{color:#F091B2}
@keyframes vu-demo-word{to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){
  .vu-demo-intro-cone,.vu-demo-intro-word{
    animation:vu-demo-fade .3s ease forwards!important;
    transform:none!important;
  }
  @keyframes vu-demo-fade{from{opacity:0}to{opacity:1}}
}
`;

function burstConfetti(stage: HTMLElement) {
  for (let i = 0; i < 44; i += 1) {
    const el = document.createElement("span");
    el.className = "vu-demo-intro-bit";
    const shape = i % 3;
    const size = 5 + Math.random() * 5;
    el.style.width = `${shape === 2 ? size * 0.5 : size}px`;
    el.style.height = `${shape === 2 ? size * 1.8 : size}px`;
    el.style.borderRadius = shape === 1 ? "50%" : "1.5px";
    el.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    stage.appendChild(el);

    const ang = ((-45 + (Math.random() * 110 - 55)) * Math.PI) / 180;
    const dist = 90 + Math.random() * 150;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist;
    const fall = 140 + Math.random() * 160;
    const rot = (Math.random() * 2 - 1) * 540;
    const dur = 1200 + Math.random() * 500;

    el.animate(
      [
        { transform: `translate(${MOUTH_X}px,${MOUTH_Y}px) rotate(0deg) scale(.4)`, opacity: 1 },
        {
          transform: `translate(${MOUTH_X + dx}px,${MOUTH_Y + dy}px) rotate(${rot * 0.5}deg) scale(1)`,
          opacity: 1,
          offset: 0.35,
          easing: "cubic-bezier(.3,0,.7,1)",
        },
        {
          transform: `translate(${MOUTH_X + dx * 1.15}px,${MOUTH_Y + dy + fall}px) rotate(${rot}deg) scale(.9)`,
          opacity: 0,
        },
      ],
      { duration: dur, easing: "cubic-bezier(.15,.7,.3,1)", fill: "forwards" },
    ).onfinish = () => el.remove();
  }
}

/** One entrance per demo visit. A tap fades it out; when it ends, nothing is left to block taps. */
export function DemoIntro() {
  const play = useSyncExternalStore(
    () => () => {},
    shouldPlayDemoIntro,
    () => true,
  );
  if (!play) return null;
  return <DemoIntroPlay />;
}

function DemoIntroPlay() {
  const stageRef = useRef<HTMLDivElement>(null);
  const leaveRef = useRef<((ms: number) => void) | null>(null);
  const [phase, setPhase] = useState<"play" | "leaving" | "gone">("play");
  const [skipping, setSkipping] = useState(false);

  useLayoutEffect(() => {
    if (!shouldPlayDemoIntro()) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let left = false;
    const timers: number[] = [];

    const finish = (ms: number) => {
      if (left) return;
      left = true;
      setSkipping(ms < LEAVE_MS);
      setPhase("leaving");
      timers.push(
        window.setTimeout(() => {
          markDemoIntroPlayed();
          setPhase("gone");
        }, ms),
      );
    };
    leaveRef.current = finish;

    if (!reduce) {
      timers.push(
        window.setTimeout(() => {
          const stage = stageRef.current;
          if (stage) burstConfetti(stage);
        }, POP_AT),
      );
    }
    timers.push(window.setTimeout(() => finish(LEAVE_MS), reduce ? REDUCED_LEAVE_AT : LEAVE_AT));

    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      leaveRef.current = null;
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      className={
        phase === "leaving"
          ? skipping
            ? "vu-demo-intro is-leaving is-skip"
            : "vu-demo-intro is-leaving"
          : "vu-demo-intro"
      }
      role="presentation"
      aria-hidden
      onPointerDown={() => leaveRef.current?.(SKIP_MS)}
    >
      <style>{INTRO_CSS}</style>
      <div className="vu-demo-intro-stage" ref={stageRef}>
        <div className="vu-demo-intro-cone" />
      </div>
      <p className="vu-demo-intro-line">
        {WORDS.map((word, index) => (
          <span key={word.delay}>
            {index > 0 ? " " : null}
            <span
              className={
                word.tone
                  ? `vu-demo-intro-word ${word.tone}`
                  : "vu-demo-intro-word"
              }
              style={{ animationDelay: word.delay }}
            >
              {word.text}
            </span>
          </span>
        ))}
      </p>
    </div>
  );
}
