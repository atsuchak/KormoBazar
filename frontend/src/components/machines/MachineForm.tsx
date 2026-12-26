"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Field, FormError } from "@/components/auth/Field";
import { CHOICE, LEAVE, PRIMARY_BUTTON, SECONDARY_BUTTON, TEXT_LINK } from "@/components/auth/styles";
import { basePath, Screen, type RoleProps } from "@/components/machines/MachineParts";
import { Dropdown } from "@/components/shared/Dropdown";
import { LocationPickerMap } from "@/components/profile/LocationPickerMap";
import { Dock } from "@/components/worker/Dock";
import { Icon } from "@/components/worker/icons";
import { LoadState } from "@/components/worker/WorkerShell";
import { machineContent } from "@/data/machineContent";
import {
  ApiError,
  deleteMachine,
  fetchMyMachines,
  fetchUserProfile,
  MACHINE_CONDITIONS,
  machinePhoto,
  RENT_UNITS,
  saveMachine,
  type Machine,
  type UserProfileData,
  type WorkCategory,
} from "@/lib/api";
import { useGoBack } from "@/lib/back";
import { categoryName, formatNumber, toAsciiDigits } from "@/lib/format";
import { ALLOWED_IMAGE_TYPES, compressPhoto } from "@/lib/image";
import { useLanguage } from "@/lib/language";

const MAX_PHOTOS = 5;
/** Much larger than a profile photo may be, since phone cameras take big pictures. They are shrunk before upload. */
const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const INPUT =
  "w-full rounded-xl border border-ink/20 bg-white px-4 text-base text-ink outline-none transition-colors focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700";
const HEADING = "text-[22px] font-semibold leading-8";
/** One question of the form. */
const PART = "flex min-w-0 flex-col gap-5 border-t border-ink/10 pt-8";
/** Floats, since a legend would sit on the line above. */
const PART_TITLE = `${HEADING} float-left -mb-1 w-full outline-none`;
const isAmount = (value: string) => Number(value) >= 1 && Number(value) <= 999_999;

interface FormData {
  profile: UserProfileData;
  categories: WorkCategory[];
  blocked: boolean;
  machine?: Machine;
}

/** Posts a machine at machines/new and edits one at machines/{id}. */
export function MachineFormScreen({ worker }: RoleProps) {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new";
  const [lang] = useLanguage();
  const { form: copy, mine, notFound } = machineContent[lang];
  const [data, setData] = useState<FormData | null>(null);
  const [error, setError] = useState<"notFound" | "failed" | null>(null);
  const base = basePath(worker);

  const load = useCallback(() => {
    Promise.all([fetchUserProfile(), fetchMyMachines()])
      .then(([profile, { machines, categories, blocked }]) => {
        const machine = machines.find((item) => String(item.id) === id);
        setError(!isNew && !machine ? "notFound" : null);
        if (isNew || machine) setData({ profile, categories, blocked, machine });
      })
      .catch(() => setError("failed"));
  }, [id, isNew]);
  useEffect(() => {
    load();
    // Next.js keeps visited pages mounted, so the next visit must start with a fresh form.
    return () => setData(null);
  }, [load]);

  return (
    <Screen worker={worker} title={isNew ? copy.addTitle : copy.editTitle} back={`${base}/machines`}>
      {error === "notFound" ? (
        <p className="py-12 text-center text-lg">{notFound}</p>
      ) : !data ? (
        <LoadState failed={error !== null} onRetry={load} />
      ) : isNew && data.blocked ? (
        <FormError message={mine.blocked} />
      ) : isNew && !data.profile.phone ? (
        <>
          <p className="mb-4 text-lg leading-7">{copy.noPhone}</p>
          <Link href={`${base}/profile`} className={`${PRIMARY_BUTTON} ${worker ? "" : "sm:w-fit! sm:px-8!"}`}>
            {copy.addPhone}
          </Link>
        </>
      ) : (
        <MachineForm {...data} worker={worker} />
      )}
    </Screen>
  );
}

type Problem = "photos" | "category" | "name" | "rate" | "operatorFee" | "place";

function MachineForm({ profile, categories, machine, worker }: FormData & RoleProps) {
  const [lang] = useLanguage();
  const { form: copy, conditions, photo: photoLabel } = machineContent[lang];
  const goBack = useGoBack(`${basePath(worker)}/machines`);
  const saved = machine?.place ?? (profile.location && { ...profile.location, address: profile.address ?? "" });
  // Ids of saved photos and data URLs of new ones.
  const [photos, setPhotos] = useState<string[]>(machine?.photos ?? []);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [categoryId, setCategoryId] = useState(machine?.category.id);
  const [name, setName] = useState(machine?.name ?? "");
  const [condition, setCondition] = useState(machine?.condition ?? "GOOD");
  const [rentUnit, setRentUnit] = useState(machine?.rentUnit ?? "DAILY");
  const [rate, setRate] = useState(machine ? String(machine.rate) : "");
  const [withOperator, setWithOperator] = useState(machine ? machine.operatorFee !== null : false);
  const [operatorFee, setOperatorFee] = useState(machine?.operatorFee ? String(machine.operatorFee) : "");
  const [description, setDescription] = useState(machine?.description ?? "");
  const [point, setPoint] = useState(saved && { latitude: saved.latitude, longitude: saved.longitude });
  const [address, setAddress] = useState(saved?.address ?? "");
  // The saved place is usually right, so the map only opens when it is needed.
  const [choosing, setChoosing] = useState(!saved?.address);
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");

  // A category that is no longer offered stays possible for the machine that has it.
  const options =
    machine && !categories.some(({ id }) => id === machine.category.id) ? [machine.category, ...categories] : categories;
  const problems: Record<Problem, string | false> = {
    photos: photos.length === 0 && copy.errors.photos,
    category: !categoryId && copy.errors.category,
    name: !name.trim() && copy.errors.name,
    rate: !isAmount(rate) && copy.errors.money,
    operatorFee: withOperator && !isAmount(operatorFee) && copy.errors.money,
    place: (!point || !address.trim()) && copy.errors.place,
  };
  const problem = (field: Problem) => (tried && problems[field]) || undefined;

  const addPhotos = async (files: File[]) => {
    const fitting = files.filter((file) => ALLOWED_IMAGE_TYPES.has(file.type) && file.size <= MAX_PHOTO_BYTES);
    const added = (await Promise.all(fitting.map((file) => compressPhoto(file).catch(() => null)))).filter((url) => url !== null);
    setPhotoFailed(added.length < files.length);
    setPhotos((prev) => [...prev, ...added].slice(0, MAX_PHOTOS));
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    const wrong = (Object.keys(problems) as Problem[]).find((field) => problems[field]);
    if (wrong || !categoryId || !point) {
      document.getElementById(`machine-${wrong}`)?.focus();
      return;
    }
    setStatus("saving");
    try {
      await saveMachine(
        {
          categoryId,
          name: name.trim(),
          condition,
          rentUnit,
          rate: Number(rate),
          operatorFee: withOperator ? Number(operatorFee) : null,
          description: description.trim() || null,
          address: address.trim(),
          ...point,
          photos,
        },
        machine?.id
      );
      goBack();
    } catch {
      setStatus("failed");
    }
  };

  const choice = `${CHOICE} flex min-h-13 flex-1 items-center justify-center px-2 py-2 text-center text-base font-medium leading-6`;
  const submit = (
    <>
      <FormError message={status === "failed" ? copy.errors.failed : null} />
      <button type="submit" disabled={status === "saving"} className={`${PRIMARY_BUTTON} ${worker ? "rounded-[20px]!" : ""}`}>
        {status === "saving" ? copy.saving : machine ? copy.save : copy.post}
      </button>
    </>
  );
  return (
    <form onSubmit={save} noValidate className={`flex flex-col gap-8 ${worker ? "max-md:pb-16" : "max-w-2xl"}`}>
      <fieldset aria-describedby="machine-photos-note">
        <legend className={`mb-3 ${HEADING}`}>{copy.photos}</legend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {photos.map((photo, i) => (
            <div key={photo} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- new photos are data URLs */}
              <img
                src={photo.startsWith("data:") ? photo : machinePhoto(photo)}
                alt={photoLabel(formatNumber(i + 1, lang))}
                className="aspect-square w-full rounded-xl bg-ink/5 object-cover"
              />
              <button
                type="button"
                aria-label={copy.removePhoto(formatNumber(i + 1, lang))}
                onClick={() => setPhotos(photos.filter((other) => other !== photo))}
                className="absolute right-0 top-0 flex h-11 w-11 items-start justify-end p-1.5 focus-visible:outline-2 focus-visible:outline-emerald-700"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white">
                  <Icon name="close" className="h-4 w-4" />
                </span>
              </button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-ink/30 bg-white text-base font-medium text-emerald-800 transition-colors hover:border-emerald-700 has-focus-visible:outline-2 has-focus-visible:outline-emerald-700">
              <Icon name="camera" className="h-7 w-7" />
              {copy.addPhoto}
              <input
                id="machine-photos"
                type="file"
                accept={[...ALLOWED_IMAGE_TYPES].join(",")}
                multiple
                onChange={(e) => {
                  void addPhotos([...(e.target.files ?? [])]);
                  // The same file can be chosen again after it was removed.
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
          )}
        </div>
        <p id="machine-photos-note" className={`mt-2 text-sm ${photoFailed || problem("photos") ? "text-red-700" : "text-ink-soft"}`}>
          {photoFailed ? copy.errors.photo : (problem("photos") ?? copy.photosHint)}
        </p>
      </fieldset>

      <div className="flex flex-col gap-5">
        <div>
          <label id="machine-category-label" htmlFor="machine-category" className="mb-2 block text-base font-medium">
            {copy.category}
          </label>
          <Dropdown
            id="machine-category"
            labelledBy="machine-category-label machine-category"
            describedBy={problem("category") && "machine-category-error"}
            invalid={Boolean(problem("category"))}
            value={categoryId === undefined ? undefined : String(categoryId)}
            placeholder={copy.choose}
            onChange={(value) => setCategoryId(Number(value))}
            options={options.map((category) => ({ value: String(category.id), label: categoryName(category, lang) }))}
          />
          {problem("category") && (
            <p id="machine-category-error" className="mt-2 text-sm text-red-700">
              {problem("category")}
            </p>
          )}
        </div>
        <Field id="machine-name" label={copy.name} hint={copy.nameHint} error={problem("name")} value={name} onChange={setName} maxLength={150} />

        <fieldset>
          <legend className="mb-2 text-base font-medium">{copy.condition}</legend>
          <div className="flex gap-3">
            {MACHINE_CONDITIONS.map((value) => (
              <label key={value} className={choice}>
                <input type="radio" name="condition" checked={condition === value} onChange={() => setCondition(value)} className="sr-only" />
                {conditions[value]}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="machine-description" className="mb-2 block text-base font-medium">
            {copy.description}
          </label>
          <textarea
            id="machine-description"
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`${INPUT} py-3 leading-6`}
          />
        </div>
      </div>

      <fieldset className={PART}>
        <legend className={PART_TITLE}>{copy.unit}</legend>
        <div className="flex gap-3">
          {RENT_UNITS.map((unit) => (
            <label key={unit} className={choice}>
              <input type="radio" name="unit" checked={rentUnit === unit} onChange={() => setRentUnit(unit)} className="sr-only" />
              {copy.units[unit]}
            </label>
          ))}
        </div>
        <Field
          id="machine-rate"
          label={copy.rate[rentUnit]}
          error={problem("rate")}
          inputMode="decimal"
          value={rate}
          onChange={(value) => setRate(toAsciiDigits(value))}
          maxLength={9}
        />

        <div className="rounded-xl border border-ink/20 bg-white p-4">
          <label className="flex cursor-pointer items-center gap-3 text-base font-medium">
            <input
              type="checkbox"
              checked={withOperator}
              onChange={(e) => setWithOperator(e.target.checked)}
              className="h-6 w-6 shrink-0 accent-emerald-700"
            />
            {copy.operator}
          </label>
          <p className="mt-1 pl-9 text-sm leading-5 text-ink-soft">{copy.operatorNote}</p>
          {withOperator && (
            <div className="mt-4">
              <Field
                id="machine-operatorFee"
                label={copy.operatorFee[rentUnit]}
                error={problem("operatorFee")}
                inputMode="decimal"
                value={operatorFee}
                onChange={(value) => setOperatorFee(toAsciiDigits(value))}
                maxLength={9}
              />
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className={PART}>
        <legend id="machine-place" tabIndex={-1} className={PART_TITLE}>
          {copy.place}
        </legend>
        {choosing ? (
          <>
            <LocationPickerMap
              lang={lang}
              initialLocation={point ?? null}
              onSelectLocation={({ latitude, longitude, address: found }) => {
                setPoint({ latitude, longitude });
                if (found) setAddress(found);
              }}
            />
            <Field id="machine-address" label={copy.address} value={address} onChange={setAddress} maxLength={500} />
          </>
        ) : (
          <div className="rounded-xl border border-ink/20 bg-white p-4">
            <p className="flex gap-3 text-base leading-6 [overflow-wrap:anywhere]">
              <Icon name="map" className="h-6 w-6 text-emerald-800" />
              {address}
            </p>
            <button type="button" onClick={() => setChoosing(true)} className={`mt-1 h-11 pl-9 text-base ${TEXT_LINK}`}>
              {copy.changePlace}
            </button>
          </div>
        )}
        {problem("place") && <p className="text-sm text-red-700">{problem("place")}</p>}
        <p className="text-sm leading-5 text-ink-soft">{copy.placeNote}</p>
      </fieldset>

      {worker ? <Dock className="flex flex-col gap-2">{submit}</Dock> : submit}
      {machine && <RemoveMachine id={machine.id} onRemoved={goBack} />}
    </form>
  );
}

/** Asks once more, because a removed machine cannot come back. */
function RemoveMachine({ id, onRemoved }: { id: number; onRemoved: () => void }) {
  const [lang] = useLanguage();
  const copy = machineContent[lang].form;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteMachine(id);
      onRemoved();
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      // Already removed on another phone.
      if (status === 404) return onRemoved();
      setError(status === 409 ? copy.removeBooked : copy.removeFailed);
      setBusy(false);
    }
  };

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={`${LEAVE} gap-2`}
      >
        <Icon name="trash" className="h-5 w-5" />
        {copy.remove}
      </button>
    );
  }
  return (
    <section aria-labelledby="remove-title" className="rounded-2xl border border-red-700/30 bg-white p-5">
      <h2 id="remove-title" className="text-lg font-semibold leading-7">
        {copy.removeAsk}
      </h2>
      <p className="mb-4 mt-1 text-base leading-6 text-ink-soft">{copy.removeNote}</p>
      <FormError message={error} />
      <div className="mt-3 flex gap-3">
        <button type="button" autoFocus disabled={busy} onClick={() => setAsking(false)} className={`${SECONDARY_BUTTON} px-2! max-md:scroll-mb-48`}>
          {copy.removeNo}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void remove()}
          className={`${SECONDARY_BUTTON} border-red-700/40! px-2! text-red-800! disabled:opacity-60`}
        >
          {copy.removeYes}
        </button>
      </div>
    </section>
  );
}
