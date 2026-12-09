"use client";

import { cloneElement, isValidElement, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactElement, ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cities, genders, intentions, interestOptions } from "@/lib/sample";
import {
  emptyProfileForm,
  fieldOrder,
  parseProfile,
  profileToForm,
  type FieldErrors,
  type ProfileFormValues,
} from "@/lib/profile";
import { createClient as createSupabaseClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

async function compressPhoto(file: File): Promise<Blob> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onerror = () => reject(new Error("Invalid image"));
    image.onload = () => resolve(image);
    image.src = dataUrl;
  });
  const maxSide = 960;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process image");
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.78));
  if (blob) return blob;
  // fallback for browsers without webp toBlob
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/jpeg", 0.8));
}

const STEP_LABELS = [
  { title: "Essentials", sub: "Age & private name" },
  { title: "Who you seek", sub: "Gender & age range" },
  { title: "City & interests", sub: "Location & sparks" },
  { title: "Photos & preview", sub: "4+ veiled photos & bio" },
] as const;

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"] as const;

function daysInMonth(year: number, month: number) { return new Date(year, month + 1, 0).getDate(); }
function isoDate(y: number, m: number, d: number) { return `${y}-${String(m + 1).padStart(2,"0")}-${String(d).padStart(2,"0")}`; }
function parseIsoDate(v: string) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); if (!m) return null; return { y: +m[1], m: +m[2]-1, d: +m[3] }; }

function DatePicker({ id, value, onChange, error, "aria-describedby": describedBy }: { id?: string; value: string; onChange: (v: string) => void; error?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) {
  const parsed = parseIsoDate(value);
  const today = new Date();
  const maxYear = today.getFullYear() - 18;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"day" | "year">("day");
  const [viewYear, setViewYear] = useState(parsed?.y ?? 1998);
  const [viewMonth, setViewMonth] = useState(parsed?.m ?? 0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); } function onKey(e: KeyboardEvent){ if(e.key==="Escape") setOpen(false); } document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey); return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); }; }, [open]);
  useEffect(() => { if (parsed) { setViewYear(parsed.y); setViewMonth(parsed.m); } }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstDow = new Date(viewYear, viewMonth, 1).getDay();
  const dim = daysInMonth(viewYear, viewMonth);
  const cells: Array<number | null> = [...Array(firstDow).fill(null), ...Array.from({length: dim}, (_,i)=>i+1)];
  const label = parsed ? `${parsed.d} ${MONTHS[parsed.m]} ${parsed.y}` : "Select date of birth";
  const canNext = viewYear < maxYear || (viewYear === maxYear && viewMonth < today.getMonth());
  const years = Array.from({length: maxYear - 1900 + 1}, (_,i) => maxYear - i);
  return (
    <div className="datepick" ref={ref}>
      <button type="button" id={id} className={"datepick-trigger" + (error ? " is-error" : "")} aria-haspopup="dialog" aria-expanded={open} aria-describedby={describedBy} data-invalid={error ? "true" : undefined} onClick={() => { setOpen((o) => !o); setMode("day"); }}>
        <span className={parsed ? "" : "datepick-placeholder"}>{label}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M16 3v4M8 3v4M3 10h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
      </button>
      {open ? (
        <div className="datepick-pop" role="dialog" aria-label="Choose date">
          <div className="datepick-head">
            <button type="button" className="datepick-nav" aria-label="Previous month" onClick={() => { const nm = viewMonth === 0 ? 11 : viewMonth-1; const ny = viewMonth === 0 ? viewYear-1 : viewYear; if (ny >= 1900) { setViewMonth(nm); setViewYear(ny); } }}>‹</button>
            <button type="button" className="datepick-month-btn" onClick={() => setMode((m) => m === "year" ? "day" : "year")}>{MONTHS[viewMonth]} {viewYear}</button>
            <button type="button" className="datepick-nav" aria-label="Next month" disabled={!canNext} onClick={() => { if (!canNext) return; const nm = viewMonth === 11 ? 0 : viewMonth+1; const ny = viewMonth === 11 ? viewYear+1 : viewYear; setViewMonth(nm); setViewYear(ny); }}>›</button>
          </div>
          {mode === "year" ? (
            <div className="datepick-years">
              {years.map((y) => <button type="button" key={y} className={"datepick-year" + (y===viewYear?" is-selected":"")} onClick={() => { setViewYear(y); setMode("day"); }}>{y}</button>)}
            </div>
          ) : (
            <>
              <div className="datepick-grid datepick-dow">{["Su","Mo","Tu","We","Th","Fr","Sa"].map((d) => <span key={d}>{d}</span>)}</div>
              <div className="datepick-grid">
                {cells.map((day, i) => {
                  if (day === null) return <span key={`e-${i}`} />;
                  const disabled = viewYear > maxYear || (viewYear === maxYear && (viewMonth > today.getMonth() || (viewMonth === today.getMonth() && day > today.getDate()))) || viewYear < 1900;
                  const selected = parsed?.y === viewYear && parsed?.m === viewMonth && parsed?.d === day;
                  return <button type="button" key={day} className={"datepick-day" + (selected ? " is-selected" : "")} disabled={disabled} onClick={() => { onChange(isoDate(viewYear, viewMonth, day)); setOpen(false); }}>{day}</button>;
                })}
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function SelectField({ id, value, onChange, options, placeholder, error, "aria-describedby": describedBy }: { id?: string; value: string; onChange: (v: string) => void; options: readonly string[]; placeholder: string; error?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; function onDoc(e: MouseEvent) { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); } function onKey(e: KeyboardEvent) { if (e.key === "Escape") setOpen(false); } document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey); return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); }; }, [open]);
  const label = value || placeholder;
  return (
    <div className="selectfield" ref={ref}>
      <button type="button" id={id} className={"selectfield-trigger" + (error ? " is-error" : "")} aria-haspopup="listbox" aria-expanded={open} aria-describedby={describedBy} data-invalid={error ? "true" : undefined} onClick={() => setOpen((o) => !o)}>
        <span className={value ? "" : "selectfield-placeholder"}>{label}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      {open ? (
        <ul className="selectfield-list" role="listbox" aria-labelledby={id}>
          {options.map((opt) => (
            <li key={opt} role="option" aria-selected={opt === value}>
              <button type="button" className={"selectfield-option" + (opt === value ? " is-selected" : "")} onClick={() => { onChange(opt); setOpen(false); }}>{opt}</button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const BIO_STARTERS = [
  "Slow Sunday walks, old film songs, and filter coffee.",
  "Always up for late-night chai and unhurried conversations.",
  "Bookshops, street food experiments, and quiet evenings.",
] as const;

export function ProfileForm({
  initial,
  submitLabel,
  onSave,
  notice,
}: {
  initial: Profile | null;
  submitLabel: string;
  onSave: (profile: Profile) => void;
  notice?: string | null;
}) {
  const [values, setValues] = useState<ProfileFormValues>(() =>
    initial ? profileToForm(initial) : emptyProfileForm()
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  async function handlePhotoFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploadingPhotos(true);
    try {
      const remaining = Math.max(0, 6 - values.photos.length);
      const picked = Array.from(fileList).slice(0, remaining);
      const compressed = await Promise.all(picked.map((f) => compressPhoto(f)));
      const toDataUrl = (b: Blob) => new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(b); });
      const supabase = createSupabaseClient();
      let urls: string[];
      if (supabase) {
        const { data: auth } = await supabase.auth.getUser();
        const userId = auth.user?.id;
        if (userId) {
          urls = await Promise.all(
            compressed.map(async (blob) => {
              const ext = blob.type === "image/webp" ? "webp" : "jpg";
              const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
              const { error } = await supabase.storage.from("profile-photos").upload(path, blob, { contentType: blob.type, upsert: false });
              if (error) return toDataUrl(blob); // fallback: keep local preview
              return supabase.storage.from("profile-photos").getPublicUrl(path).data.publicUrl;
            })
          );
        } else {
          urls = await Promise.all(compressed.map(toDataUrl));
        }
      } else {
        urls = await Promise.all(compressed.map(toDataUrl));
      }
      update("photos", [...values.photos, ...urls].slice(0, 6));
    } finally {
      setUploadingPhotos(false);
    }
  }

  function update<K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function validateStep(targetStep: number): FieldErrors {
    const nextErrors: FieldErrors = {};
    if (targetStep === 0) {
      if (!values.email.includes("@")) nextErrors.email = "Enter a valid email.";
      if (!values.dateOfBirth) nextErrors.dateOfBirth = "Add your date of birth.";
      if (!values.name.trim()) nextErrors.name = "Add the name you want to reveal later.";
    } else if (targetStep === 1) {
      if (!values.gender) nextErrors.gender = "Choose an option.";
      if (values.seeking.length === 0) nextErrors.seeking = "Choose at least one.";
      if (!values.ageMin) nextErrors.ageMin = "Add a minimum age.";
      if (!values.ageMax) nextErrors.ageMax = "Add a maximum age.";
    } else if (targetStep === 2) {
      if (!values.intention) nextErrors.intention = "Choose an intention.";
      if (!values.city) nextErrors.city = "Choose a city.";
      if (values.interests.length < 2) nextErrors.interests = "Choose at least two interests.";
    }
    return nextErrors;
  }

  function goNext() {
    const nextErrors = validateStep(step);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      const firstKey = Object.keys(nextErrors)[0];
      document.getElementById(firstKey)?.focus();
      return;
    }
    setDirection(1);
    setStep((s) => Math.min(3, s + 1));
  }

  function goBack() {
    setErrors({});
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  }

  function jumpToStep(idx: number) {
    if (idx === step) return;
    if (idx < step) {
      setErrors({});
      setDirection(-1);
      setStep(idx);
      return;
    }
    const nextErrors = validateStep(step);
    if (Object.keys(nextErrors).length === 0) {
      setDirection(1);
      setStep(idx);
    } else {
      setErrors(nextErrors);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) {
      goNext();
      return;
    }
    const parsed = parseProfile(values);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      const first = fieldOrder.find((field) => parsed.errors[field]);
      if (first) {
        if (["email", "dateOfBirth", "name"].includes(first)) setStep(0);
        else if (["gender", "seeking", "ageMin", "ageMax"].includes(first)) setStep(1);
        else if (["intention", "city", "interests"].includes(first)) setStep(2);
        window.setTimeout(() => document.getElementById(first)?.focus(), 60);
      }
      return;
    }
    setErrors({});
    onSave(parsed.profile);
  }

  const progressPct = Math.round(((step + 1) / STEP_LABELS.length) * 100);
  const parsedAge = values.dateOfBirth
    ? (() => {
        const d = new Date(values.dateOfBirth);
        if (Number.isNaN(d.getTime())) return null;
        const now = new Date();
        let a = now.getFullYear() - d.getFullYear();
        const m = now.getMonth() - d.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a -= 1;
        return a;
      })()
    : null;
  const agePreview = parsedAge !== null && parsedAge >= 18 ? parsedAge : null;

  return (
    <form className="form-grid form-wrap onboarding-form panel" noValidate onSubmit={onSubmit}>
      {/* Stepper Header */}
      <div className="wizard-header">
        <div className="wizard-steps-track" role="tablist" aria-label="Profile creation steps">
          {STEP_LABELS.map((item, idx) => {
            const active = idx === step;
            const done = idx < step;
            return (
              <button
                key={item.title}
                type="button"
                role="tab"
                aria-selected={active}
                className={`wizard-step-pill ${active ? "is-active" : ""} ${done ? "is-done" : ""}`}
                onClick={() => jumpToStep(idx)}
              >
                <span className="wizard-step-num">{done ? "✓" : `0${idx + 1}`}</span>
                <span className="wizard-step-label">
                  <strong>{item.title}</strong>
                  <small>{item.sub}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="wizard-progress-bar" aria-hidden="true">
          <div className="wizard-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Animated Step Body */}
      <div className="wizard-stage">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={step}
            initial={{ opacity: 0, x: direction * 24, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: direction * -24, filter: "blur(4px)" }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="onboarding-step"
          >
            {step === 0 ? (
              <>
                <Field id="email" label="Email" hint="Private—never shown in rooms or matches." error={errors.email}>
                  <input
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={values.email}
                    onChange={(event) => update("email", event.target.value)}
                  />
                </Field>
                <Field
                  id="dateOfBirth"
                  label="Date of birth"
                  hint={
                    parsedAge !== null
                      ? parsedAge >= 18
                        ? `Verified age: ${parsedAge} ✓ (18+ required)`
                        : `Age ${parsedAge} — you must be 18 or older.`
                      : "You need to be 18 or older."
                  }
                  error={errors.dateOfBirth}
                >
                  <DatePicker
                    value={values.dateOfBirth}
                    onChange={(v) => update("dateOfBirth", v)}
                    error={errors.dateOfBirth}
                  />
                </Field>
                <Field id="name" label="First name" hint="Stays hidden behind the veil until you both say yes." error={errors.name}>
                  <input
                    autoComplete="name"
                    maxLength={60}
                    placeholder="The name revealed on mutual match"
                    value={values.name}
                    onChange={(event) => update("name", event.target.value)}
                  />
                </Field>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <fieldset className="field" id="gender" tabIndex={-1}>
                  <legend>I identify as</legend>
                  <div className="chips" role="radiogroup" aria-label="Gender">
                    {genders.map((gender) => {
                      const selected = values.gender === gender;
                      return (
                        <button
                          key={gender}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={selected ? "chip chip-on" : "chip"}
                          onClick={() => update("gender", gender)}
                        >
                          {gender}
                        </button>
                      );
                    })}
                  </div>
                  {errors.gender ? <p id="gender-error" className="error">{errors.gender}</p> : null}
                </fieldset>

                <fieldset className="field" id="seeking" tabIndex={-1}>
                  <legend>Open to meeting</legend>
                  <div className="chips" role="group" aria-label="Seeking">
                    {genders.map((gender) => {
                      const pressed = values.seeking.includes(gender);
                      return (
                        <button
                          key={gender}
                          type="button"
                          className="chip"
                          aria-pressed={pressed}
                          onClick={() => update("seeking", toggle(values.seeking, gender))}
                        >
                          {gender}
                        </button>
                      );
                    })}
                  </div>
                  {errors.seeking ? <p className="error">{errors.seeking}</p> : <p className="hint">Choose at least one.</p>}
                </fieldset>

                <div className="form-grid two field-row">
                  <Field id="ageMin" label="Minimum age" error={errors.ageMin}>
                    <input
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="21"
                      value={values.ageMin}
                      onChange={(event) => update("ageMin", event.target.value.replace(/[^\d]/g, "").slice(0, 2))}
                    />
                  </Field>
                  <Field id="ageMax" label="Maximum age" error={errors.ageMax}>
                    <input
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="32"
                      value={values.ageMax}
                      onChange={(event) => update("ageMax", event.target.value.replace(/[^\d]/g, "").slice(0, 2))}
                    />
                  </Field>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <fieldset className="field" id="intention" tabIndex={-1}>
                  <legend>What brings you here?</legend>
                  <div className="chips" role="radiogroup" aria-label="Intention">
                    {intentions.map((intention) => {
                      const selected = values.intention === intention;
                      return (
                        <button
                          key={intention}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={selected ? "chip chip-on" : "chip"}
                          onClick={() => update("intention", intention)}
                        >
                          {intention}
                        </button>
                      );
                    })}
                  </div>
                  {errors.intention ? <p id="intention-error" className="error">{errors.intention}</p> : null}
                </fieldset>

                <div className="field">
                  <label htmlFor="city">City</label>
                  <SelectField
                    id="city"
                    value={values.city}
                    onChange={(v) => update("city", v)}
                    options={cities}
                    placeholder="Choose a city"
                    error={errors.city}
                  />
                  {errors.city ? (
                    <p id="city-error" className="error">{errors.city}</p>
                  ) : (
                    <p id="city-hint" className="hint">City-level only. Precise location is never shared.</p>
                  )}
                </div>

                <fieldset className="field" id="interests" tabIndex={-1}>
                  <legend>Interests ({values.interests.length} selected)</legend>
                  <div className="chips" role="group" aria-label="Interests">
                    {interestOptions.map((interest) => {
                      const pressed = values.interests.includes(interest);
                      return (
                        <button
                          key={interest}
                          type="button"
                          className="chip"
                          aria-pressed={pressed}
                          onClick={() => update("interests", toggle(values.interests, interest))}
                        >
                          {interest}
                        </button>
                      );
                    })}
                  </div>
                  {errors.interests ? (
                    <p className="error">{errors.interests}</p>
                  ) : (
                    <p className="hint">Pick at least 2 topics to spark 9:00 PM rooms.</p>
                  )}
                </fieldset>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div className="wizard-photos-section">
                  <div className="wizard-preview-top">
                    <div>
                      <span className="meta">YOUR PHOTOS · {values.photos.length}/6</span>
                      <p className="hint">
                        Upload at least 4 photos (up to 6). They stay blurred behind the veil until a mutual Yes.
                      </p>
                    </div>
                    <span className="status-pill" data-tone={values.photos.length >= 4 ? "rose" : undefined}>
                      <span className="status-pill-dot" aria-hidden="true" />
                      {values.photos.length >= 4 ? "4+ ready" : `${Math.max(0, 4 - values.photos.length)} more recommended`}
                    </span>
                  </div>

                  <div className="wizard-photo-grid">
                    {Array.from({ length: 6 }, (_, idx) => {
                      const photo = values.photos[idx];
                      if (photo) {
                        return (
                          <div key={`photo-${idx}`} className="wizard-photo-slot is-filled">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={photo} alt={`Uploaded photo ${idx + 1}`} />
                            <div className="wizard-photo-actions">
                              {idx > 0 ? (
                                <button
                                  type="button"
                                  className="wizard-photo-btn"
                                  title="Make main photo"
                                  onClick={() => {
                                    const next = [...values.photos];
                                    const [moved] = next.splice(idx, 1);
                                    next.unshift(moved);
                                    update("photos", next);
                                  }}
                                >
                                  ★
                                </button>
                              ) : (
                                <span className="wizard-photo-main-tag">Main</span>
                              )}
                              <button
                                type="button"
                                className="wizard-photo-btn is-remove"
                                title="Remove photo"
                                onClick={() =>
                                  update(
                                    "photos",
                                    values.photos.filter((_, i) => i !== idx)
                                  )
                                }
                              >
                                ×
                              </button>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <label key={`slot-${idx}`} className="wizard-photo-slot is-empty">
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploadingPhotos}
                            onChange={(e) => {
                              void handlePhotoFiles(e.target.files);
                              e.target.value = "";
                            }}
                          />
                          <span>{uploadingPhotos ? "…" : "+"}</span>
                          <small>{idx < 4 ? `Photo ${idx + 1}` : "Optional"}</small>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <Field
                  id="bio"
                  label={`Short note (${values.bio.length}/400)`}
                  hint="Optional. Shown only after a mutual yes."
                  error={errors.bio}
                >
                  <textarea
                    maxLength={400}
                    placeholder="A line or two about your pace, music, or evenings…"
                    value={values.bio}
                    onChange={(event) => update("bio", event.target.value)}
                  />
                </Field>

                <div className="wizard-bio-starters">
                  <span className="meta">NEED A SPARK?</span>
                  <div className="chips">
                    {BIO_STARTERS.map((line) => (
                      <button
                        key={line}
                        type="button"
                        className="chip"
                        onClick={() => update("bio", line)}
                      >
                        {line}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wizard-reveal-preview" aria-label="Mutual reveal preview">
                  <div className="wizard-preview-top">
                    <span className="meta">MUTUAL REVEAL CARD PREVIEW</span>
                    <span className="status-pill" data-tone="rose">
                      <span className="status-pill-dot" aria-hidden="true" />
                      Locked until both say Yes
                    </span>
                  </div>
                  <h3>
                    {values.name.trim() || "Your name"}
                    {agePreview ? `, ${agePreview}` : ""}
                  </h3>
                  <p className="meta">
                    {values.city || "Your city"} · {values.intention || "Your intention"}
                  </p>
                  {values.bio.trim() ? <p className="quiet">{values.bio}</p> : null}
                  {values.interests.length > 0 ? (
                    <div className="chips">
                      {values.interests.slice(0, 5).map((item) => (
                        <span key={item} className="chip">{item}</span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="actions wizard-actions">
        {step > 0 ? (
          <button className="btn-ghost" type="button" onClick={goBack}>
            &larr; Back
          </button>
        ) : null}
        <button className="btn" type="submit">
          {step === 3 ? submitLabel : "Continue →"}
        </button>
        {notice ? <p className="quiet" role="status">{notice}</p> : null}
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })
    : children;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {control}
      {error ? (
        <p id={`${id}-error`} className="error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
