"use client";

import {
  GuestCountStepper,
  type GuestCountStepperHandle,
} from "@/components/explore/guest-count-stepper";
import { Button } from "@/components/ui/button";
import { VibeUpCalendar } from "@/components/ui/vibeup-calendar";
import { useDemoLanguage } from "@/context/demo-language-context";
import { togglePartyDate } from "@/lib/calendar-date";
import { formatLongDate } from "@/lib/locale/format";
import { translate } from "@/lib/locale/translate";
import { useDemoMode } from "@/context/demo-mode-context";
import { usePartyCriteria } from "@/context/party-criteria-context";
import { useTabNavigation } from "@/context/tab-navigation-context";
import { useBodyScrollLock } from "@/lib/body-scroll-lock";
import { DEMO_PRIMARY_BUTTON, DEMO_SECONDARY_BUTTON } from "@/lib/demo/buttons";
import { partyServiceLabel } from "@/lib/included-party-services";
import { cn } from "@/lib/utils";
import {
  clampDrinksPerInvitee,
  DEFAULT_DRINKS_PER_INVITEE,
  MAX_DRINKS_PER_INVITEE,
  MIN_DRINKS_PER_INVITEE,
  type DrinkPackageMode,
} from "@/lib/drinks-quote";
import {
  emptyPartyCriteria,
  MAX_PARTY_DATES,
  PARTY_BUDGET_BANDS,
  PARTY_SERVICE_OPTIONS,
  partyBudgetBand,
  normalizePartyCriteria,
  syncPartyDateRange,
  type PartyCriteria,
  type PartyServicePick,
} from "@/types/party-criteria";
import {
  EXPLORE_GUEST_MAX,
  EXPLORE_GUEST_MIN,
} from "@/types/location";
import { Cake, Calendar, Camera, Check, ChevronDown, Disc3, Gift, Info, Minus, Plus, ShieldCheck, UtensilsCrossed, X } from "lucide-react";
import { useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";

const STEPS = [
  "date",
  "guests",
  "budget",
  "drinks",
  "services",
] as const;

const DEMO_STEPS = ["date", "guests", "services", "budget"] as const;

const STEP_QUESTIONS: Record<(typeof STEPS)[number], string> = {
  date: "Quando vuoi festeggiare?",
  guests: "Quanti siete?",
  budget: "Quanto vuoi spendere per la location?",
  drinks: "Bevande della serata",
  services: "Quali servizi vuoi già inclusi nel prezzo?",
};

const SERVICE_ICONS = {
  dj: Disc3,
  photographer: Camera,
  bakery: Cake,
  security: ShieldCheck,
  catering: UtensilsCrossed,
  decorations: Gift,
} as const;

function formatWizardDateLabel(dates: string[], locale: "it" | "en") {
  if (dates.length === 0) return translate(locale, "Scegli fino a 5 date");
  if (dates.length === 1) return formatLongDate(locale, dates[0]);
  return `${translate(locale, "{n} date").replaceAll("{n}", String(dates.length))}: ${dates
    .map((value) => formatLongDate(locale, value))
    .join(", ")}`;
}

interface PartyWizardProps {
  open: boolean;
  onClose: () => void;
  startStep?: "services" | null;
}

export function PartyWizard({ open, onClose, startStep = null }: PartyWizardProps) {
  const { t } = useDemoLanguage();
  const { isDemoMode } = useDemoMode();
  const { applyCriteria, criteria: savedCriteria } = usePartyCriteria();
  const { setTab } = useTabNavigation();
  const [stepIndex, setStepIndex] = useState(0);
  const [criteria, setCriteria] = useState<PartyCriteria>(emptyPartyCriteria);
  const [wasOpen, setWasOpen] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const guestsRef = useRef<GuestCountStepperHandle>(null);

  useBodyScrollLock(open);

  const demoPartyFlow = true;
  const steps = DEMO_STEPS;

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStepError(null);
      const opened = normalizePartyCriteria(savedCriteria);
      if (demoPartyFlow) {
        setCriteria(opened);
      } else {
        const band = partyBudgetBand(opened.budgetMin, opened.budgetMax);
        const hasBand =
          opened.budgetBands.length > 0 &&
          opened.budgetMin === band.min &&
          opened.budgetMax === band.max;
        setCriteria(
          hasBand
            ? opened
            : { ...opened, budgetBands: ["1000-2000"], budgetMin: 1000, budgetMax: 2000 },
        );
      }
      const servicesIndex = steps.indexOf("services");
      setStepIndex(
        startStep === "services" && servicesIndex >= 0 ? servicesIndex : 0,
      );
    }
  }

  const safeIndex = Math.min(stepIndex, steps.length - 1);
  const step = steps[safeIndex];
  const isLast = safeIndex === steps.length - 1;
  if (!open || typeof document === "undefined") return null;

  function patch(partial: Partial<PartyCriteria>) {
    setStepError(null);
    setCriteria((prev) => normalizePartyCriteria({ ...prev, ...partial }));
  }

  function next() {
    if (step === "date" && criteria.dates.length === 0) {
      setStepError("Scegli almeno una data per continuare.");
      return;
    }

    let nextGuests = criteria.guestCount;
    if (step === "guests") {
      const committed = guestsRef.current?.commit();
      nextGuests = committed === undefined ? criteria.guestCount : committed;
      if (
        demoPartyFlow &&
        (nextGuests == null ||
          nextGuests < EXPLORE_GUEST_MIN ||
          nextGuests > EXPLORE_GUEST_MAX)
      ) {
        setStepError("Inserisci un numero tra 10 e 300.");
        return;
      }
    }

    if (step === "budget" && demoPartyFlow && criteria.budgetBands.length === 0) {
      setStepError("Scegli almeno una fascia.");
      return;
    }

    if (isLast) {
      if (criteria.dates.length === 0) {
        setStepError("Scegli almeno una data per continuare.");
        return;
      }
      if (
        demoPartyFlow &&
        (criteria.guestCount == null ||
          criteria.guestCount < EXPLORE_GUEST_MIN ||
          criteria.guestCount > EXPLORE_GUEST_MAX)
      ) {
        setStepError("Inserisci un numero tra 10 e 300.");
        return;
      }
      const finalized = normalizePartyCriteria({
        ...criteria,
        guestCount: criteria.guestCount ?? EXPLORE_GUEST_MIN,
        ...(demoPartyFlow
          ? { drinkMode: "none" as const, freeText: "" }
          : criteria.budgetBands.length === 0
            ? { budgetBands: ["1000-2000"], budgetMin: 1000, budgetMax: 2000 }
            : {}),
      });
      applyCriteria(finalized);
      onClose();
      setTab(isDemoMode ? "explore" : "home");
      setStepIndex(0);
      setStepError(null);
      return;
    }

    setStepError(null);
    setStepIndex((i) => i + 1);
  }

  function back() {
    if (step === "guests") guestsRef.current?.commit();
    if (stepIndex === 0) {
      onClose();
      return;
    }
    setStepIndex((i) => i - 1);
  }

  function handleClose() {
    onClose();
    setStepIndex(0);
    setStepError(null);
  }

  return createPortal(
    <div
      className="vibe-overlay-enter fixed inset-0 z-[85] flex items-end justify-center lg:items-center"
      data-overlay-open="true"
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label={t("Chiudi")}
        onClick={handleClose}
      />
      <div
        className="vibe-sheet-enter relative flex max-h-[min(92dvh,calc(100dvh-0.5rem))] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-background shadow-xl lg:max-w-lg lg:rounded-3xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="party-wizard-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="shrink-0 px-5 pt-4">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-primary-black/15" />
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-primary-black/45">
                {t("Crea la tua festa")} · {t("{current} di {total}").replaceAll("{current}", String(safeIndex + 1)).replaceAll("{total}", String(steps.length))}
              </p>
              <h2
                id="party-wizard-title"
                className={cn(
                  "mt-1 break-words leading-tight text-primary-black",
                  step === "services" && demoPartyFlow
                    ? "font-[family-name:var(--font-brand)] text-[25px] font-extrabold leading-snug"
                    : "text-[1.45rem] font-bold leading-snug sm:text-[1.65rem]",
                )}
              >
                {step === "services" && demoPartyFlow
                  ? t("Cosa vuoi già incluso nel prezzo?")
                  : step === "budget" && demoPartyFlow
                    ? t("Quanto vuoi spendere per la location?")
                    : t(STEP_QUESTIONS[step as keyof typeof STEP_QUESTIONS])}
              </h2>
              {step === "budget" ? (
                <p className="mt-1 break-words text-sm leading-snug text-primary-black/55">
                  {isDemoMode
                    ? t("Sala, drink e i servizi inclusi dal locale. Puoi scegliere più fasce.")
                    : t("Sala e drink inclusi. Puoi scegliere più fasce.")}
                </p>
              ) : null}
              {step === "services" && demoPartyFlow ? (
                <p className="mt-1 text-[14px] leading-snug text-[#A1A3AB]">
                  {t("Ti mostriamo prima le location che lo comprendono. Quello che manca lo aggiungi a parte con VibeUp.")}
                </p>
              ) : step === "services" ? (
                <p className="mt-1 text-sm text-primary-black/55">
                  {t("Ti mostriamo solo le location che li hanno già compresi.")}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-ink-inverse/70"
              aria-label={t("Chiudi")}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <div className="mb-4 flex gap-1.5" aria-hidden>
            {steps.map((id, i) => (
              <div
                key={id}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i <= safeIndex ? "bg-brand-teal" : "bg-primary-black/10",
                )}
              />
            ))}
          </div>
        </div>

        <div className="smooth-scroll min-h-0 min-w-0 flex-1 overflow-x-clip overflow-y-auto px-5">
          <div className="space-y-6 pb-8">
            {step === "date" ? (
              <DateStep criteria={criteria} onChange={patch} />
            ) : null}
            {step === "guests" ? (
              <GuestsStep
                criteria={criteria}
                onChange={patch}
                stepperRef={guestsRef}
                demo={demoPartyFlow}
                error={demoPartyFlow ? stepError : null}
              />
            ) : null}
            {step === "budget" ? (
              <BudgetStep
                criteria={criteria}
                onChange={patch}
                demo={demoPartyFlow}
                error={demoPartyFlow ? stepError : null}
              />
            ) : null}
            {step === "services" ? (
              <ServicesStep criteria={criteria} onChange={patch} demo={demoPartyFlow} />
            ) : null}
          </div>
        </div>

        <div
          className="shrink-0 border-t border-primary-black/8 bg-background px-5 pt-3"
          style={{
            paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom, 0px))",
          }}
        >
          {stepError &&
          !(
            demoPartyFlow &&
            (step === "guests" || step === "budget")
          ) ? (
            <p className="mb-2 text-xs font-semibold text-brand-pink">
              {t(stepError)}
            </p>
          ) : null}
          <div className="flex gap-3">
            {demoPartyFlow ? (
              <button
                type="button"
                onClick={back}
                className={cn(
                  DEMO_SECONDARY_BUTTON,
                  isLast
                    ? "h-[50px] w-[110px] shrink-0 px-0 text-[15px]"
                    : "h-[52px] flex-1 text-base",
                )}
              >
                {t("Indietro")}
              </button>
            ) : (
            <Button
              variant="outline"
              className={cn(
                "rounded-2xl",
                step === "services"
                    ? "h-[50px] shrink-0 px-4"
                    : "h-[52px] flex-1",
              )}
              onClick={back}
            >
              {t("Indietro")}
            </Button>
            )}
            {demoPartyFlow && isLast ? (
              <button
                type="button"
                onClick={next}
                className={`${DEMO_PRIMARY_BUTTON} ml-auto h-auto min-h-[50px] min-w-0 flex-1 whitespace-normal px-4 text-center text-[15px] leading-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
              >
                {t("Vedi le location →")}
              </button>
            ) : !demoPartyFlow && step === "services" && criteria.partyServices.length === 0 ? (
              <button
                type="button"
                onClick={next}
                className="h-[50px] min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-2xl border border-[#2A2C33] bg-transparent px-3 text-[15px] font-bold text-[#F5F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                <span className="min-[430px]:hidden">
                  {t("Aggiungili dopo")}
                </span>
                <span className="hidden min-[430px]:inline">
                  {t("Aggiungi in seguito separatamente")}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={next}
                className={cn(
                  demoPartyFlow
                    ? DEMO_PRIMARY_BUTTON
                    : "rounded-2xl bg-brand-pink font-bold text-[#0F1115] disabled:opacity-40",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  step === "services"
                    ? "h-[50px] min-w-0 flex-1 text-[15px]"
                    : "h-[52px] flex-[1.7] text-base",
                )}
              >
                {demoPartyFlow
                  ? t("Avanti")
                  : step === "services"
                    ? t("Continua")
                    : isLast
                      ? t("Cerca location")
                      : t("Avanti")}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function DateStep({
  criteria,
  onChange,
}: {
  criteria: PartyCriteria;
  onChange: (partial: Partial<PartyCriteria>) => void;
}) {
  const { lang, t } = useDemoLanguage();
  const [datePickerOpen, setDatePickerOpen] = useState(true);
  const [dateError, setDateError] = useState<string | null>(null);
  const dates = criteria.dates;
  const atMax = dates.length >= MAX_PARTY_DATES;

  function selectEventDate(value: string) {
    const next = togglePartyDate(dates, value, new Date(), MAX_PARTY_DATES);
    if (next.error === "past") {
      setDateError("Scegli una data da oggi in poi.");
      return;
    }
    if (next.error === "far") {
      setDateError("Puoi scegliere una data entro i prossimi 5 anni.");
      return;
    }
    if (next.error === "max") {
      setDateError(null);
      return;
    }
    if (next.error === "invalid") {
      setDateError("Inserisci una data valida.");
      return;
    }
    setDateError(null);
    onChange(syncPartyDateRange(next.dates));
  }

  return (
    <fieldset>
      <button
        type="button"
        onClick={() => setDatePickerOpen((current) => !current)}
        className="flex w-full min-w-0 items-start justify-between gap-3 rounded-2xl border border-primary-black/10 bg-paper px-4 py-3 text-left transition-colors duration-150 hover:bg-brand-teal/8"
      >
        <span className="flex min-w-0 flex-1 items-start gap-2">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-teal/10 text-brand-teal">
            <Calendar className="h-4 w-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-ink-inverse/50">
              {t("Date preferite")}
            </span>
            <span className="block whitespace-normal break-words text-sm font-black leading-snug text-ink-inverse">
              {formatWizardDateLabel(dates, lang)}
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-brand-teal transition-transform duration-150",
            datePickerOpen && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {datePickerOpen ? (
        <>
          <VibeUpCalendar
            selectedDates={dates}
            maxSelected={MAX_PARTY_DATES}
            onSelectDate={selectEventDate}
            className="mt-3"
          />
          {atMax ? (
            <p className="mt-2 text-xs font-semibold leading-relaxed text-brand-pink">
              {t("Puoi scegliere al massimo 5 date. Tocca una data già scelta per toglierla.")}
            </p>
          ) : null}
          {dateError ? (
            <p className="mt-2 text-xs font-semibold leading-relaxed text-brand-pink">
              {t(dateError)}
            </p>
          ) : null}
        </>
      ) : null}
      {dates.length > 1 ? (
        <p className="mt-2 text-xs font-semibold leading-relaxed text-primary-black/60">
          {t("Per la richiesta useremo la prima data.")}
        </p>
      ) : null}
      {dates.length > 0 && (
        <button
          type="button"
          onClick={() => {
            onChange(syncPartyDateRange([]));
            setDateError(null);
            setDatePickerOpen(false);
          }}
          className="mt-3 text-xs font-semibold text-primary-black/45"
        >
          {translate(lang, "Cancella date")}
        </button>
      )}
    </fieldset>
  );
}

function GuestsStep({
  criteria,
  onChange,
  stepperRef,
  demo = false,
  error = null,
}: {
  criteria: PartyCriteria;
  onChange: (partial: Partial<PartyCriteria>) => void;
  stepperRef: Ref<GuestCountStepperHandle>;
  demo?: boolean;
  error?: string | null;
}) {
  const { t } = useDemoLanguage();
  const guestCount = demo
    ? criteria.guestCount
    : (criteria.guestCount ?? EXPLORE_GUEST_MIN);

  return (
    <fieldset>
      <GuestCountStepper
        ref={stepperRef}
        showHeading={false}
        allowEmpty={demo}
        placeholder={demo ? t("Es. 80") : undefined}
        value={guestCount}
        onChange={(next) => onChange({ guestCount: next })}
      />
      {error ? (
        <p className="mt-2 text-xs font-semibold leading-relaxed text-brand-pink">
          {t(error)}
        </p>
      ) : null}
    </fieldset>
  );
}

function DrinksStep({
  criteria,
  onChange,
}: {
  criteria: PartyCriteria;
  onChange: (partial: Partial<PartyCriteria>) => void;
}) {
  const { t } = useDemoLanguage();
  function setDrinkMode(drinkMode: DrinkPackageMode) {
    onChange({
      drinkMode,
      drinksPerInvitee:
        drinkMode === "per_invitee" &&
        criteria.drinksPerInvitee < MIN_DRINKS_PER_INVITEE
          ? DEFAULT_DRINKS_PER_INVITEE
          : criteria.drinksPerInvitee,
    });
  }

  return (
    <fieldset>
      <p className="mb-3 text-xs leading-relaxed text-primary-black/50">
        {t("I drink li fornisce il locale. Il costo entra nel prezzo della location, insieme alla sala.")}
      </p>
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-paper p-1 ring-1 ring-primary-black/8">
        {(
          [
            { id: "none", label: "Nessuno" },
            { id: "per_invitee", label: "Drink" },
            { id: "open_bar", label: "Open bar" },
          ] as const
        ).map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setDrinkMode(option.id)}
            aria-pressed={criteria.drinkMode === option.id}
            className={cn(
              "rounded-xl px-2 py-2.5 text-center text-[11px] font-bold transition-colors sm:text-xs",
              criteria.drinkMode === option.id
                ? "bg-brand-teal text-ink-inverse shadow-sm"
                : "bg-transparent text-ink-inverse/55 hover:bg-white/40 hover:text-ink-inverse",
            )}
          >
            {t(option.label)}
          </button>
        ))}
      </div>

      {criteria.drinkMode === "per_invitee" ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-primary-black/10 bg-paper px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink-inverse">
              Drink per ospite
            </p>
            <p className="text-[11px] text-ink-inverse/50">
              Da {MIN_DRINKS_PER_INVITEE} a {MAX_DRINKS_PER_INVITEE}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onChange({
                  drinksPerInvitee: clampDrinksPerInvitee(
                    criteria.drinksPerInvitee - 1,
                  ),
                })
              }
              disabled={criteria.drinksPerInvitee <= MIN_DRINKS_PER_INVITEE}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal/15 text-brand-teal disabled:opacity-35"
              aria-label={t("Riduci drink per persona")}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden />
            </button>
            <span className="min-w-[2rem] text-center text-lg font-black tabular-nums text-ink-inverse">
              {criteria.drinksPerInvitee}
            </span>
            <button
              type="button"
              onClick={() =>
                onChange({
                  drinksPerInvitee: clampDrinksPerInvitee(
                    criteria.drinksPerInvitee + 1,
                  ),
                })
              }
              disabled={criteria.drinksPerInvitee >= MAX_DRINKS_PER_INVITEE}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-teal text-ink-inverse disabled:opacity-35"
              aria-label={t("Aumenta drink per persona")}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        </div>
      ) : null}

      {criteria.drinkMode === "open_bar" ? (
        <p className="mt-3 rounded-xl border border-primary-black/10 bg-paper px-3 py-2 text-xs font-semibold text-ink-inverse/70">
          {t("Open bar per tutta la serata, a partecipante. Lo fornisce il locale ed è incluso nel prezzo.")}
        </p>
      ) : null}
    </fieldset>
  );
}

function BudgetStep({
  criteria,
  onChange,
  demo = false,
  error = null,
}: {
  criteria: PartyCriteria;
  onChange: (partial: Partial<PartyCriteria>) => void;
  demo?: boolean;
  error?: string | null;
}) {
  const { t } = useDemoLanguage();
  const selected = new Set(criteria.budgetBands);

  function choose(id: string) {
    if (!demo) {
      onChange({ budgetBands: [id] });
      return;
    }
    onChange({
      budgetBands: selected.has(id)
        ? criteria.budgetBands.filter((item) => item !== id)
        : [...criteria.budgetBands, id],
    });
  }

  return (
    <fieldset>
      <div className="grid grid-cols-2 gap-2">
        {PARTY_BUDGET_BANDS.map((band) => {
          const active = selected.has(band.id);
          return (
            <button
              key={band.id}
              type="button"
              aria-pressed={active}
              onClick={() => choose(band.id)}
              className={cn(
                "flex min-h-[72px] min-w-0 items-center justify-between gap-2 rounded-2xl border-2 px-3 py-3 text-left text-sm font-bold",
                active
                  ? "border-brand-teal bg-brand-teal/15 text-primary-black"
                  : "border-white/10 bg-surface text-primary-black/80",
              )}
            >
              <span className="min-w-0 break-words leading-snug">{t(band.label)}</span>
              {active ? <Check className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden /> : null}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-primary-black/50">
        {t("Il prezzo cambia tra feriale e weekend.")}
      </p>
      {error ? (
        <p className="mt-2 text-xs font-semibold leading-relaxed text-brand-pink">
          {t(error)}
        </p>
      ) : null}
    </fieldset>
  );
}

function ServicesStep({
  criteria,
  onChange,
  demo = false,
}: {
  criteria: PartyCriteria;
  onChange: (partial: Partial<PartyCriteria>) => void;
  demo?: boolean;
}) {
  const { lang, t } = useDemoLanguage();

  function toggle(id: PartyServicePick) {
    const current = criteria.partyServices;
    onChange({
      partyServices: current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    });
  }

  if (demo) {
    const note = t(
      "I servizi non inclusi li prenoti {brand}, con uno sconto riservato.",
    );
    const [noteBefore, noteAfter] = note.split("{brand}");
    return (
      <fieldset>
        <div className="grid grid-cols-2 gap-[10px]">
          {PARTY_SERVICE_OPTIONS.map((option) => {
            const active = criteria.partyServices.includes(option.id);
            const Icon = SERVICE_ICONS[option.id];
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(option.id)}
                className={cn(
                  "relative flex h-[84px] flex-col items-center justify-center gap-1.5 rounded-[18px]",
                  active
                    ? "border-2 border-[#F091B2] bg-[#22191D]"
                    : "border border-[#2A2C33] bg-[#1A1C21]",
                )}
              >
                {active ? (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F091B2]">
                    <Check className="h-3 w-3 text-[#0F1115]" strokeWidth={3} aria-hidden />
                  </span>
                ) : null}
                <Icon
                  className={cn("h-5 w-5", active ? "text-[#F091B2]" : "text-[#A1A3AB]")}
                  aria-hidden
                />
                <span className="font-[family-name:var(--font-brand)] text-[15px] font-extrabold leading-none text-[#F5F5F7]">
                  {partyServiceLabel(option.id, lang)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-[10px] flex items-start gap-3 rounded-[16px] border border-[#1F4A4A] bg-[#12262A] px-3.5 py-3">
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-[#3ECFCF]" aria-hidden />
          <p className="text-[13px] leading-snug text-[#A1A3AB]">
            {noteBefore}
            <span className="font-bold text-white">{t("a parte con VibeUp")}</span>
            {noteAfter}
          </p>
        </div>
      </fieldset>
    );
  }

  return (
    <fieldset>
      <div className="flex flex-wrap gap-2">
        {PARTY_SERVICE_OPTIONS.map((option) => {
          const active = criteria.partyServices.includes(option.id);
          const Icon = SERVICE_ICONS[option.id];
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => toggle(option.id)}
              className={cn(
                "relative flex min-h-[4.5rem] flex-1 basis-[calc(50%-0.25rem)] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-3 py-2 text-center",
                active
                  ? "border-brand-teal bg-brand-teal text-[#0F1115]"
                  : "border-white/10 bg-surface text-primary-black/80",
              )}
            >
              {active ? (
                <Check className="absolute right-2 top-2 h-3.5 w-3.5" aria-hidden />
              ) : null}
              <Icon className="h-4 w-4" aria-hidden />
              <span className="text-sm font-bold leading-tight">
                {partyServiceLabel(option.id, lang)}
              </span>
              <span
                className={cn(
                  "text-[11px] font-semibold leading-none",
                  active ? "visible" : "invisible",
                )}
                aria-hidden={!active}
              >
                {t("Incluso")}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex items-start gap-2 text-[13px] leading-snug text-primary-black/50">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>
          {t("Quelli che non selezioni potrai aggiungerli dopo alla tua festa.")}
        </span>
      </p>
      <label className="mt-4 block text-xs font-semibold text-primary-black/55">
        {t("Altri dettagli (facoltativo)")}
        <textarea
          value={criteria.freeText}
          onChange={(event) => onChange({ freeText: event.target.value })}
          rows={2}
          placeholder={t("Es. area esterna, cena, stile")}
          className="mt-1 w-full resize-none rounded-2xl border border-primary-black/10 bg-paper px-3 py-2 text-base text-ink-inverse placeholder:text-ink-inverse/40 focus:border-brand-teal focus:outline-none"
        />
      </label>
    </fieldset>
  );
}
