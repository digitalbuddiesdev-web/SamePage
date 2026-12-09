"use client";

import { cloneElement, isValidElement, useState } from "react";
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
import type { Profile } from "@/lib/types";

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

const STEP_LABELS = [
  { title: "Essentials", sub: "Age & private name" },
  { title: "Who you seek", sub: "Gender & age range" },
  { title: "City & interests", sub: "Location & sparks" },
  { title: "Bio & preview", sub: "What reveal unlocks" },
] as const;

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
  const agePreview = values.dateOfBirth
    ? Math.max(18, new Date().getFullYear() - new Date(values.dateOfBirth).getFullYear())
    : null;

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
                <Field id="dateOfBirth" label="Date of birth" hint="You must be 18 or older." error={errors.dateOfBirth}>
                  <input
                    type="date"
                    autoComplete="bday"
                    min="1900-01-01"
                    max="9999-12-31"
                    value={values.dateOfBirth}
                    onChange={(event) => update("dateOfBirth", event.target.value)}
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
                  <select
                    id="city"
                    value={values.city}
                    aria-invalid={errors.city ? true : undefined}
                    aria-describedby={errors.city ? "city-error" : "city-hint"}
                    onChange={(event) => update("city", event.target.value)}
                  >
                    <option value="">Choose a city</option>
                    {cities.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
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
