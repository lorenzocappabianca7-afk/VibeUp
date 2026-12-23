"use client";

import {
  SettingsInfoCard,
  SettingsSection,
} from "@/components/profile/settings/settings-section";
import { SettingsShell } from "@/components/profile/settings/settings-shell";
import { SettingsToggle } from "@/components/profile/settings/settings-toggle";
import { PlatformButton } from "@/components/platform/button";
import { useAppState } from "@/context/app-state-context";
import { validateNewPassword } from "@/lib/auth/password";
import { normalizeUserSettings } from "@/types/user-settings";
import { useState } from "react";

interface PrivacySecuritySettingsPanelProps {
  onBack: () => void;
}

export function PrivacySecuritySettingsPanel({
  onBack,
}: PrivacySecuritySettingsPanelProps) {
  const { currentUser, isGuest, updateUserSettings, changePassword } =
    useAppState();
  const settings = normalizeUserSettings(currentUser.settings);
  const privacy = settings.privacy;
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState({
    current: "",
    next: "",
    confirm: "",
  });
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleChangePassword() {
    if (isGuest) {
      setPasswordError("Crea un account per gestire la password.");
      return;
    }
    const validation = validateNewPassword(
      passwordDraft.next,
      passwordDraft.confirm,
    );
    if (validation) {
      setPasswordError(validation);
      return;
    }
    if (!passwordDraft.current) {
      setPasswordError("Inserisci la password attuale.");
      return;
    }
    setSavingPassword(true);
    setPasswordError(null);
    const result = await changePassword(
      passwordDraft.current,
      passwordDraft.next,
    );
    setSavingPassword(false);
    if (!result.ok) {
      setPasswordError(result.error);
      return;
    }
    setPasswordMessage("Password aggiornata.");
    setPasswordDraft({ current: "", next: "", confirm: "" });
  }

  if (passwordOpen) {
    return (
      <SettingsShell
        title="Modifica password"
        subtitle="Scegli una password nuova per l’accesso"
        onBack={() => {
          setPasswordOpen(false);
          setPasswordError(null);
          setPasswordMessage(null);
        }}
      >
        <SettingsSection>
          <label className="block border-b border-platform-divider px-4 py-3">
            <span className="text-[12px] text-platform-text-secondary">
              Password attuale
            </span>
            <input
              type="password"
              autoComplete="current-password"
              value={passwordDraft.current}
              onChange={(event) =>
                setPasswordDraft((current) => ({
                  ...current,
                  current: event.target.value,
                }))
              }
              className="mt-1.5 w-full bg-transparent text-[15px] font-semibold text-platform-text outline-none"
            />
          </label>
          <label className="block border-b border-platform-divider px-4 py-3">
            <span className="text-[12px] text-platform-text-secondary">
              Nuova password
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={passwordDraft.next}
              onChange={(event) =>
                setPasswordDraft((current) => ({
                  ...current,
                  next: event.target.value,
                }))
              }
              className="mt-1.5 w-full bg-transparent text-[15px] font-semibold text-platform-text outline-none"
            />
          </label>
          <label className="block px-4 py-3">
            <span className="text-[12px] text-platform-text-secondary">
              Conferma nuova password
            </span>
            <input
              type="password"
              autoComplete="new-password"
              value={passwordDraft.confirm}
              onChange={(event) =>
                setPasswordDraft((current) => ({
                  ...current,
                  confirm: event.target.value,
                }))
              }
              className="mt-1.5 w-full bg-transparent text-[15px] font-semibold text-platform-text outline-none"
            />
          </label>
        </SettingsSection>
        {passwordError ? (
          <SettingsInfoCard tone="pink">{passwordError}</SettingsInfoCard>
        ) : null}
        {passwordMessage ? (
          <SettingsInfoCard tone="teal">{passwordMessage}</SettingsInfoCard>
        ) : null}
        <PlatformButton
          className="w-full"
          disabled={savingPassword}
          onClick={() => void handleChangePassword()}
        >
          {savingPassword ? "Aggiorno…" : "Aggiorna password"}
        </PlatformButton>
      </SettingsShell>
    );
  }

  return (
    <SettingsShell
      title="Privacy e sicurezza"
      subtitle="Visibilità, dati condivisi e accesso"
      onBack={onBack}
    >
      {isGuest ? (
        <SettingsInfoCard tone="pink">
          Crea un account per salvare privacy e sicurezza sul tuo profilo.
        </SettingsInfoCard>
      ) : null}

      <SettingsSection
        title="Visibilità feste"
        description="Cosa possono vedere le persone invitate."
      >
        <div className="divide-y divide-platform-divider">
          <SettingsToggle
            label="Dettagli evento per gli invitati"
            description="Data, orario e location visibili a chi ha ricevuto l’invito."
            checked={privacy.eventsVisibleToInvitedGuests}
            disabled={isGuest}
            onChange={(next) =>
              updateUserSettings({
                privacy: { eventsVisibleToInvitedGuests: next },
              })
            }
          />
          <SettingsToggle
            label="Lista invitati ai fornitori"
            description="I fornitori possono vedere quanti ospiti partecipano."
            checked={privacy.showGuestListToVendors}
            disabled={isGuest}
            onChange={(next) =>
              updateUserSettings({
                privacy: { showGuestListToVendors: next },
              })
            }
          />
        </div>
      </SettingsSection>

      <SettingsSection title="Dati condivisi">
        <div className="divide-y divide-platform-divider">
          <SettingsToggle
            label="Condividi telefono con i fornitori"
            description="Utile per coordinare consegne e setup il giorno della festa."
            checked={privacy.sharePhoneWithVendors}
            disabled={isGuest}
            onChange={(next) =>
              updateUserSettings({
                privacy: { sharePhoneWithVendors: next },
              })
            }
          />
          <SettingsToggle
            label="Consigli personalizzati"
            description="Usiamo le tue ricerche per proporti locali e servizi più adatti."
            checked={privacy.personalizedRecommendations}
            disabled={isGuest}
            onChange={(next) =>
              updateUserSettings({
                privacy: { personalizedRecommendations: next },
              })
            }
          />
        </div>
      </SettingsSection>

      <SettingsSection title="Accesso">
        <button
          type="button"
          disabled={isGuest}
          onClick={() => setPasswordOpen(true)}
          className="flex h-[54px] w-full items-center px-4 text-left text-[15px] text-platform-text disabled:opacity-55"
        >
          Modifica password
        </button>
      </SettingsSection>

      <SettingsInfoCard>
        Puoi chiedere l’esportazione o la cancellazione dei tuoi dati scrivendo a
        info@vibeupevents.com.
      </SettingsInfoCard>
    </SettingsShell>
  );
}
