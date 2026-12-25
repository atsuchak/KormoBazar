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
      <h1 className="mb-4 text-[28px] font-semibold leading-10">{copy.settings}</h1>
      <LanguageChoice />
      <div className="mt-6 divide-y divide-ink/8 rounded-2xl border border-ink/10 bg-white px-5">
        <SoundToggle label={copy.sound} />
        <PushToggle />
        <MenuLink href="/help" icon="help" label={copy.help} />
        <DeleteAccount />
      </div>
    </div>
  );
}
