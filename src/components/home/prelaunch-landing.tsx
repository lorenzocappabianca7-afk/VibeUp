"use client";

import { PrelaunchCommunity } from "@/components/home/prelaunch-community";
import { PrelaunchCompare } from "@/components/home/prelaunch-compare";
import { prelaunchCriticalCss } from "@/components/home/prelaunch-critical-css";
import { PrelaunchDemoSection } from "@/components/home/prelaunch-demo-section";
import { PrelaunchFooter } from "@/components/home/prelaunch-footer";
import { PrelaunchHero } from "@/components/home/prelaunch-hero";
import { PrelaunchMarquee } from "@/components/home/prelaunch-marquee";
import { PrelaunchPreview } from "@/components/home/prelaunch-preview";
import { PrelaunchSuite } from "@/components/home/prelaunch-suite";
import { startLandingReveal } from "@/components/home/prelaunch-reveal";
import { useLandingCopy } from "@/lib/locale/use-localized";
import { isContestOver } from "@/config/contest";
import { readDemoSignupId, readVerifiedMember, rememberDemoSignupId, trustSignupVerified, type VerifiedMemberCard } from "@/lib/demo/signup-gate";
import { loadSignupDraft, rememberSignupReferral } from "@/lib/launch/draft";
import { isVibeUpCode, normalizeCode } from "@/lib/launch/fields";
import type { LandingCompareVenue } from "@/lib/landing/compare-table";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const SignupFlow = dynamic(
  () => import("@/components/home/signup-flow").then((mod) => mod.SignupFlow),
  {
    ssr: false,
    loading: () => <div className="fixed inset-0 z-[80] bg-[#0F1115]" aria-hidden />,
  },
);
import { useEffect, useLayoutEffect, useRef, useState } from "react";

function scrollToLanding(id: string) {
  const root = document.querySelector("[data-prelaunch-landing]");
  const node = document.getElementById(id);
  if (!(root instanceof HTMLElement) || !node) return;
  const top =
    node.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
  root.scrollTo({ top: Math.max(0, top - 12), behavior: "auto" });
}

export function PrelaunchLanding({
  startSignup = false,
  compare,
}: {
  startSignup?: boolean;
  compare: LandingCompareVenue[];
}) {
  const landingCopy = useLandingCopy();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [signupOpen, setSignupOpen] = useState(startSignup);
  const [launchNotice, setLaunchNotice] = useState(false);
  const [canEnterDemo, setCanEnterDemo] = useState(false);
  const [member, setMember] = useState<VerifiedMemberCard | null>(null);
  const contestOver = isContestOver();

  useLayoutEffect(() => {
    document.title = landingCopy.metaTitle;
    const params = new URLSearchParams(window.location.search);
    if (params.get("avviso") === "lancio") setLaunchNotice(true);
    const ref = normalizeCode(params.get("ref") ?? "");
    if (isVibeUpCode(ref)) rememberSignupReferral(ref);
    if (params.get("open") === "signup" || loadSignupDraft().step === 1) setSignupOpen(true);
    void fetch("/api/launch/pending", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { stage?: string }) => {
        if (data.stage === "code" || data.stage === "continue" || data.stage === "done") setSignupOpen(true);
      })
      .catch(() => undefined);
    const token = params.get("t")?.trim() ?? "";
    const openMember = (signupId: string) => {
      void readVerifiedMember(signupId).then((card) => {
        if (!card) return;
        setMember(card);
        setCanEnterDemo(true);
        if (window.location.hash === "#il-mio-codice") {
          requestAnimationFrame(() => scrollToLanding("il-mio-codice"));
        }
      });
    };
    if (token) {
      void fetch("/api/launch/demo-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      })
        .then((response) => response.json())
        .then((data: { ok?: boolean; signupId?: string }) => {
          if (data.ok !== true || typeof data.signupId !== "string" || !data.signupId) return;
          rememberDemoSignupId(data.signupId);
          trustSignupVerified(data.signupId);
          const hash = window.location.hash || "#il-mio-codice";
          window.history.replaceState(window.history.state, "", `/${hash}`);
          openMember(data.signupId);
        })
        .catch(() => undefined);
    }
    const signupId = readDemoSignupId();
    if (signupId) openMember(signupId);
    const hash = window.location.hash;
    if (hash === "#il-mio-codice") {
      scrollToLanding("il-mio-codice");
      return;
    }
    if (hash !== "#iscriviti" && hash !== "#demo") return;
    const id = hash.slice(1);
    scrollToLanding(id);
    const again = requestAnimationFrame(() => scrollToLanding(id));
    return () => cancelAnimationFrame(again);
  }, []);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return startLandingReveal(root);
  }, []);

  useEffect(() => {
    void import("@/components/home/signup-flow");
  }, []);

  useEffect(() => {
    if (!member || window.location.hash !== "#il-mio-codice") return;
    const frame = requestAnimationFrame(() => scrollToLanding("il-mio-codice"));
    return () => cancelAnimationFrame(frame);
  }, [member]);

  function openSignup() {
    const root = document.querySelector("[data-prelaunch-landing]");
    if (root instanceof HTMLElement && !root.hasAttribute("data-dialog-open")) {
      const gap = root.offsetWidth - root.clientWidth;
      root.style.setProperty("--vu-scrollbar", `${gap}px`);
    }
    setSignupOpen(true);
  }

  function closeSignup() {
    setSignupOpen(false);
    if (startSignup) router.push("/");
  }

  return (
    <>
      <style>{prelaunchCriticalCss}</style>
      <div
        ref={rootRef}
        data-prelaunch-landing
        className="bg-background font-sans text-primary-black"
        data-dialog-open={signupOpen ? "" : undefined}
      >
        <div className="vu-page mx-auto flex w-full max-w-[480px] flex-col">
          {launchNotice ? (
            <p
              role="status"
              className="mx-4 mt-4 rounded-2xl bg-paper px-4 py-3 text-center text-sm font-semibold text-ink-inverse"
            >
              La piattaforma apre il 1° gennaio
            </p>
          ) : null}
          <PrelaunchHero
            member={member}
            onSignup={openSignup}
            onDemo={() => scrollToLanding("demo")}
          />
          <PrelaunchMarquee />
          <PrelaunchSuite />
          <PrelaunchPreview />
          <PrelaunchCompare venues={compare} />
          <p className="vu-invite vu-reveal-item vu-brand font-[family-name:var(--font-brand)]" data-vu-reveal>
            {landingCopy.inviteBefore}
            <span className="vu-invite-prize">{landingCopy.invitePrize}</span>
          </p>
          <PrelaunchCommunity
            member={member}
            contestOver={contestOver}
            onSignup={openSignup}
          />
          <section className="vu-follow" data-vu-reveal>
            <div className="vu-follow-row vu-reveal-item">
              <p className="vu-follow-title vu-brand">{landingCopy.followSocial}</p>
              <div className="vu-follow-socials">
                <a
                  className="vu-btn vu-social border-surface-2 bg-surface text-primary-black"
                  href={landingCopy.tiktokHref}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={landingCopy.tiktokLabel}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
                    <path d="M14 3c.5 2.6 2.3 4.2 5 4.5" />
                  </svg>
                </a>
                <a
                  className="vu-btn vu-social border-surface-2 bg-surface text-primary-black"
                  href={landingCopy.instagramHref}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={landingCopy.instagramLabel}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
                  </svg>
                </a>
              </div>
            </div>
            <p className="vu-follow-note vu-reveal-item vu-reveal-d1 vu-brand">{landingCopy.followDemo}</p>
          </section>
          <PrelaunchDemoSection
            canEnterDemo={canEnterDemo}
            onNeedSignup={() => scrollToLanding("iscriviti")}
          />
          <PrelaunchFooter />
        </div>

        {signupOpen ? (
          <SignupFlow
            onClose={closeSignup}
            onVerified={({ id }) => {
              setCanEnterDemo(true);
              void readVerifiedMember(id).then((card) => {
                if (card) setMember(card);
              });
            }}
          />
        ) : null}
      </div>
    </>
  );
}
