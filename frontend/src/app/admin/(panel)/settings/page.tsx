"use client";

import { useState } from "react";
import { DataState } from "@/components/admin/DataState";
import { useAdminData } from "@/components/admin/hooks";
import { ReasonDialog } from "@/components/admin/ReasonDialog";
import { Section } from "@/components/admin/Section";
import { INPUT, PRIMARY, SECONDARY } from "@/components/admin/styles";
import { postAdmin, type AdminSetting } from "@/lib/api";

const GROUPS: { title: string; settings: Record<string, { label: string; unit: string; note: string }> }[] = [
  {
    title: "Search for workers",
    settings: {
      RESPONSE_WINDOW_SECONDS: { label: "Time to answer", unit: "seconds", note: "How long a worker can answer a live request" },
      SEARCH_MINUTES: { label: "Search time", unit: "minutes", note: "How long a live request looks for a worker" },
      RADIUS_START_KM: { label: "First search radius", unit: "km", note: "Workers this close are asked first" },
      RADIUS_STEP_KM: { label: "Radius step", unit: "km", note: "Added when nobody is found" },
      RADIUS_MAX_KM: { label: "Last search radius", unit: "km", note: "Also how far the maps of customers and workers reach" },
    },
  },
  {
    title: "Booking and advance",
    settings: {
      HOLD_MINUTES: { label: "Slot hold", unit: "minutes", note: "How long the customer can confirm or pay after a worker accepted" },
      ADVANCE_AMOUNT: { label: "Advance", unit: "BDT", note: "Confirms a booking for a later day" },
      CANCEL_CUSTOMER_SHARE: { label: "Back to the customer", unit: "BDT", note: "When the customer cancels" },
      CANCEL_WORKER_SHARE: { label: "For the worker", unit: "BDT", note: "When the customer cancels. KormoBazar keeps the rest." },
    },
  },
];
const LABELS = Object.assign({}, ...GROUPS.map(({ settings }) => settings)) as (typeof GROUPS)[number]["settings"];

export default function AdminSettingsPage() {
  const list = useAdminData<AdminSetting[]>("settings");
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  if (!list.data) return <DataState {...list} />;

  const text = ({ name, value }: AdminSetting) => typed[name] ?? String(value);
  const changed = list.data.filter((setting) => text(setting) !== String(setting.value));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (changed.length > 0) setSaving(true);
      }}
      className="flex max-w-4xl flex-col gap-4"
    >
      <h1 className="sr-only">Settings</h1>
      <p className="leading-5 text-ink-soft">
        A change counts at once for everything new. Bookings and payments that exist keep the amounts they were made with.
      </p>
      {GROUPS.map(({ title, settings }) => (
        <Section key={title} title={title}>
          <div className="divide-y divide-ink/6 border-t border-ink/10">
            {list.data!
              .filter(({ name }) => name in settings)
              .map((setting) => (
                <div key={setting.name} className="flex items-center gap-4 px-4 py-3">
                  <label htmlFor={setting.name} className="min-w-0 flex-1">
                    <span className="block font-medium">{settings[setting.name].label}</span>
                    <span className="block text-[13px] leading-5 text-ink-soft">{settings[setting.name].note}</span>
                  </label>
                  <p id={`${setting.name}-range`} className="text-right text-[13px] leading-5 tabular-nums text-ink-soft">
                    {setting.min} to {setting.max}, default {setting.defaultValue}
                  </p>
                  <input
                    id={setting.name}
                    type="number"
                    required
                    step={1}
                    min={setting.min}
                    max={setting.max}
                    value={text(setting)}
                    onChange={(e) => setTyped({ ...typed, [setting.name]: e.target.value })}
                    aria-describedby={`${setting.name}-range`}
                    className={`h-9 w-24 text-right tabular-nums ${INPUT}`}
                  />
                  <span className="w-14 text-ink-soft">{settings[setting.name].unit}</span>
                </div>
              ))}
          </div>
        </Section>
      ))}
      <div className="flex justify-end gap-2">
        <button type="button" disabled={changed.length === 0} onClick={() => setTyped({})} className={SECONDARY}>
          Undo
        </button>
        <button type="submit" disabled={changed.length === 0} className={PRIMARY}>
          Save changes
        </button>
      </div>
      {saving && (
        <ReasonDialog
          title="Change settings"
          text={`${changed.map((s) => `${LABELS[s.name].label}: ${s.value} to ${Number(text(s))} ${LABELS[s.name].unit}`).join(". ")}.`}
          reasonLabel="Reason, only admins see it"
          confirm="Save"
          onConfirm={async (reason) => {
            await postAdmin("settings", { values: Object.fromEntries(changed.map((s) => [s.name, Number(text(s))])), reason });
          }}
          onClose={(saved) => {
            setSaving(false);
            if (saved) {
              setTyped({});
              list.reload();
            }
          }}
        />
      )}
    </form>
  );
}
