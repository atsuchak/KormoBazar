"use client";

import { DeleteAccount } from "@/components/shared/DeleteAccount";
import { PushToggle } from "@/components/shared/PushToggle";
import { LanguageChoice, MenuLink, SoundToggle } from "@/components/shared/Settings";
import { PageTitle } from "@/components/worker/WorkerShell";
import { workerContent } from "@/data/workerContent";
import { useLanguage } from "@/lib/language";

export default function WorkerSettingsPage() {
  const [lang] = useLanguage();
  const { more: copy } = workerContent[lang];
  return (
    <>
      <PageTitle back="/worker/more">{copy.settings}</PageTitle>
      <div className="px-5 pb-6">
        <LanguageChoice />
        <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
          <SoundToggle label={copy.sound} />
          <PushToggle />
          <MenuLink href="/help" icon="help" label={copy.help} />
          <DeleteAccount />
        </div>
      </div>
    </>
  );
}
