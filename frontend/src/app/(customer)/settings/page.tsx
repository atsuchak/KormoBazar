"use client";

import { BackLink } from "@/components/customer/BackLink";
import { DeleteAccount } from "@/components/shared/DeleteAccount";
import { PushToggle } from "@/components/shared/PushToggle";
import { LanguageChoice, MenuLink, SoundToggle } from "@/components/shared/Settings";
import { customerContent } from "@/data/customerContent";
import { useLanguage } from "@/lib/language";

export default function CustomerSettingsPage() {
  const [lang] = useLanguage();
  const { more: copy } = customerContent[lang];
  return (
    <div className="mx-auto max-w-xl">
      <div className="lg:hidden">
        <BackLink href="/more" />
      </div>
      <h1 className="mb-6 text-[30px] font-semibold leading-[1.3]">{copy.settings}</h1>
      <LanguageChoice />
      <div className="mt-8 divide-y divide-ink/10 border-t border-ink/10">
        <SoundToggle label={copy.sound} />
        <PushToggle />
        <MenuLink href="/help" icon="help" label={copy.help} />
        <DeleteAccount />
      </div>
    </div>
  );
}
