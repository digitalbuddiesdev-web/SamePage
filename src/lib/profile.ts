import { z } from "zod";
import { cities, genders, intentions, interestOptions } from "./sample";
import { ageFromIso } from "./time";
import type { Gender, Intention, Profile } from "./types";

export type ProfileFormValues = {
  email: string;
  dateOfBirth: string;
  name: string;
  gender: string;
  seeking: string[];
  ageMin: string;
  ageMax: string;
  intention: string;
  city: string;
  interests: string[];
  bio: string;
  photos: string[];
};

export type FieldErrors = Partial<Record<keyof ProfileFormValues, string>>;

export const fieldOrder = [
  "email",
  "dateOfBirth",
  "name",
  "gender",
  "seeking",
  "ageMin",
  "ageMax",
  "intention",
  "city",
  "interests",
  "bio",
  "photos",
] as const;

export function emptyProfileForm(): ProfileFormValues {
  return {
    email: "",
    dateOfBirth: "",
    name: "",
    gender: "",
    seeking: [],
    ageMin: "",
    ageMax: "",
    intention: "",
    city: "",
    interests: [],
    bio: "",
    photos: [],
  };
}

export function profileToForm(profile: Profile): ProfileFormValues {
  return {
    email: profile.email,
    dateOfBirth: profile.dateOfBirth,
    name: profile.name,
    gender: profile.gender,
    seeking: [...profile.seeking],
    ageMin: String(profile.ageMin),
    ageMax: String(profile.ageMax),
    intention: profile.intention,
    city: profile.city,
    interests: [...profile.interests],
    bio: profile.bio,
    photos: [...(profile.photos ?? [])],
  };
}

function isOneOf<T extends string>(value: string, options: readonly T[]): value is T {
  return (options as readonly string[]).includes(value);
}

function realDate(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function readAge(value: string): number | null {
  if (!/^\d{1,2}$/.test(value.trim())) return null;
  const age = Number(value.trim());
  if (age < 18 || age > 99) return null;
  return age;
}

const formSchema = z
  .object({
    email: z.string(),
    dateOfBirth: z.string(),
    name: z.string(),
    gender: z.string(),
    seeking: z.array(z.string()),
    ageMin: z.string(),
    ageMax: z.string(),
    intention: z.string(),
    city: z.string(),
    interests: z.array(z.string()),
    bio: z.string(),
    photos: z.array(z.string()).optional().default([]),
  })
  .superRefine((value, ctx) => {
    const email = value.email.trim();
    if (!email) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["email"], message: "Enter an email address." });
    } else if (!z.string().email().safeParse(email).success || email.length > 254) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["email"], message: "Enter a valid email address." });
    }

    const dob = value.dateOfBirth.trim();
    if (!realDate(dob)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateOfBirth"], message: "Enter a valid date of birth." });
    } else {
      const age = ageFromIso(dob);
      if (age === null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateOfBirth"], message: "Enter a valid date of birth." });
      } else if (age < 18) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateOfBirth"], message: "You need to be 18 or older." });
      } else if (age > 120) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dateOfBirth"], message: "Check the date of birth." });
      }
    }

    const name = value.name.trim();
    if (!name) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["name"], message: "Enter your name." });
    } else if (name.length > 60) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["name"], message: "Use 60 characters or fewer." });
    }

    if (!isOneOf(value.gender, genders)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["gender"], message: "Choose a gender." });
    }

    if (value.seeking.length === 0 || value.seeking.some((item) => !isOneOf(item, genders))) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["seeking"], message: "Choose at least one." });
    }

    const ageMin = readAge(value.ageMin);
    const ageMax = readAge(value.ageMax);
    if (ageMin === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ageMin"], message: "Enter a minimum age from 18 to 99." });
    }
    if (ageMax === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["ageMax"], message: "Enter a maximum age from 18 to 99." });
    } else if (ageMin !== null && ageMin > ageMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ageMax"],
        message: "Maximum age must be at least the minimum.",
      });
    }

    if (!isOneOf(value.intention, intentions)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["intention"], message: "Choose an intention." });
    }
    if (!isOneOf(value.city, cities)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["city"], message: "Choose a city." });
    }

    if (value.interests.filter((item) => isOneOf(item, interestOptions)).length < 2) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["interests"], message: "Choose at least two interests." });
    }

    const bio = value.bio.trim();
    if (!bio) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["bio"], message: "Write a short bio." });
    } else if (bio.length > 400) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["bio"], message: "Use 400 characters or fewer." });
    }
  })
  .transform((value): Profile => {
    const ageMin = readAge(value.ageMin) ?? 18;
    const ageMax = readAge(value.ageMax) ?? ageMin;
    return {
      email: value.email.trim(),
      dateOfBirth: value.dateOfBirth.trim(),
      name: value.name.trim(),
      gender: value.gender as Gender,
      seeking: genders.filter((gender) => value.seeking.includes(gender)),
      ageMin,
      ageMax,
      intention: value.intention as Intention,
      city: value.city,
      interests: interestOptions.filter((interest) => value.interests.includes(interest)),
      bio: value.bio.trim(),
      photos: (value.photos ?? []).slice(0, 6),
    };
  });

export function parseProfile(
  input: ProfileFormValues,
): { ok: true; profile: Profile } | { ok: false; errors: FieldErrors } {
  const parsed = formSchema.safeParse(input);
  if (!parsed.success) {
    const errors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key !== "string") continue;
      if (!fieldOrder.some((field) => field === key)) continue;
      const field = key as keyof ProfileFormValues;
      if (!errors[field]) errors[field] = issue.message;
    }
    return { ok: false, errors };
  }
  return { ok: true, profile: parsed.data };
}
