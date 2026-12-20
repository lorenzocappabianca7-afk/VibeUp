import { DemoLanguageSwitch } from "@/components/demo/demo-language-switch";
import { SignupMemberCard } from "@/components/home/signup-share";
import { SignupReturnLink } from "@/components/home/signup-return";
import { useLandingCopy } from "@/lib/locale/use-localized";
import { ArrowIcon, Wordmark } from "@/components/home/prelaunch-wordmark";
import { brandTokens } from "@/lib/brand-tokens";

export function PrelaunchHero({
  onSignup,
  onDemo,
  member,
}: {
  onSignup: () => void;
  onDemo: () => void;
  member: { firstName: string; code: string; inviteCount: number } | null;
}) {
  const landingCopy = useLandingCopy();
  return (
    <>
      <header className="vu-in vu-head">
        <Wordmark size="header" />
        <div className="vu-head-lang">
          <DemoLanguageSwitch />
        </div>
      </header>

      <section className="vu-hero">
        <div className="vu-in vu-d1 vu-badge border-surface-2 bg-surface">
          <span className="vu-dot bg-brand-teal" />
          <span>{landingCopy.launchBadge}</span>
        </div>

        <h1 className="vu-in vu-d2 vu-h1 vu-brand font-[family-name:var(--font-brand)] text-[40px] font-extrabold leading-[1.02] tracking-[-1.4px]">
          {landingCopy.heroLine1}
          <br />
          {landingCopy.heroPlan}
          <span className="vu-cool text-brand-teal">
            {landingCopy.heroCool}
            <svg className="vu-underline" viewBox="0 0 118 14" aria-hidden>
              <path
                d="M3 9q14-9 28 0t28 0t28 0t28 0"
                stroke={brandTokens.teal}
                strokeWidth="3.5"
                fill="none"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <br />
          <span className="vu-parties text-brand-pink">{landingCopy.heroParties}</span>
        </h1>

        <p className="vu-in vu-d2 vu-hero-tagline vu-brand font-[family-name:var(--font-brand)]">
          <span>{landingCopy.heroTagline}</span>
        </p>

        <p className="vu-in vu-d3 vu-lead text-[17px]">
          <span className="vu-em text-primary-black">{landingCopy.heroBrand}</span>
          {landingCopy.heroSubtitleRest}
        </p>

        <div className="vu-in vu-d4 vu-actions">
          {member ? (
            <SignupMemberCard
              firstName={member.firstName}
              code={member.code}
              inviteCount={member.inviteCount}
              variant="compact"
            />
          ) : (
            <>
              <button type="button" className="vu-btn vu-cta bg-brand-pink font-[family-name:var(--font-brand)] text-[17px] text-ink-inverse" onClick={onSignup}>
                <span>{landingCopy.joinCta}</span>
                <ArrowIcon />
              </button>
              <SignupReturnLink />
            </>
          )}
          <a
            href="#demo"
            className="vu-btn vu-how"
            onClick={(event) => {
              event.preventDefault();
              onDemo();
            }}
          >
            <PlayIcon />
            <span>{landingCopy.howItWorks}</span>
          </a>
        </div>
      </section>
    </>
  );
}

function PlayIcon() {
  return (
    <svg className="vu-play" viewBox="0 0 24 24" aria-hidden>
      <path fill="currentColor" d="M8.5 6.8v10.4L18 12 8.5 6.8z" />
    </svg>
  );
}
