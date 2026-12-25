"use client";

import {
  SettingsInfoCard,
  SettingsSection,
} from "@/components/profile/settings/settings-section";
import { SettingsShell } from "@/components/profile/settings/settings-shell";
import { SettingsToggle } from "@/components/profile/settings/settings-toggle";
import { useAppState } from "@/context/app-state-context";
import { normalizeUserSettings } from "@/types/user-settings";

interface PrivacySecuritySettingsPanelProps {
  onBack: () => void;
}

export function PrivacySecuritySettingsPanel({
  onBack,
}: PrivacySecuritySettingsPanelProps) {
  const { currentUser, isGuest, updateUserSettings } = useAppState();
  const settings = normalizeUserSettings(currentUser.settings);
  const privacy = settings.privacy;

  return (
    <SettingsShell
      title="Privacy e sicurezza"
      subtitle="Scegli cosa condividere e come proteggere l’account"
      onBack={onBack}
    >
      <SettingsSection title="Privacy">
        <div className="divide-y divide-platform-divider">
          <SettingsToggle
            label="Mostra lista invitati ai fornitori"
            description="I fornitori vedono i nomi solo se serve per l’evento."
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

      <SettingsInfoCard>
        Puoi chiedere l’esportazione o la cancellazione dei tuoi dati scrivendo a
        info@vibeupevents.com.
      </SettingsInfoCard>
    </SettingsShell>
  );
}
