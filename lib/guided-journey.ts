import { isUsStateCode, type UsStateCode } from "@/lib/us-states";
import { developmentalConditionIds, type DevelopmentalConditionId } from "@/lib/developmental-conditions";

export const journeyNeeds = [
  "Evaluation and answers",
  "Health care and providers",
  "Funding and benefits",
  "School or early intervention",
  "Work and adult services",
  "Housing",
  "Legal help and advocacy",
  "Local daily-life support",
] as const;

export type JourneyNeed = (typeof journeyNeeds)[number];
export type JourneyAudience = "myself" | "someone-else";
export type JourneyAge = "under3" | "3to5" | "6to17" | "18plus" | "unsure";
export type JourneyDiagnosis = "diagnosed" | "exploring" | "unsure";

export type JourneyAnswers = {
  audience: JourneyAudience;
  age: JourneyAge;
  diagnosis: JourneyDiagnosis;
  state: UsStateCode;
  zip: string;
  needs: JourneyNeed[];
  areas: DevelopmentalConditionId[];
};

export const initialJourney: JourneyAnswers = {
  audience: "someone-else",
  age: "6to17",
  diagnosis: "exploring",
  state: "AZ",
  zip: "",
  needs: ["Evaluation and answers", "Funding and benefits", "Health care and providers"],
  areas: [],
};

/**
 * Jurisdiction-specific links are data, not page logic. The journey uses shared
 * federal directories as a fallback and state catalogs for local legal/housing
 * sources; adding a state catalog entry does not require rewriting this flow.
 */
export function normalizeJourney(input: unknown): JourneyAnswers {
  if (!input || typeof input !== "object") return initialJourney;
  const value = input as Partial<JourneyAnswers>;
  const needs = Array.isArray(value.needs)
    ? journeyNeeds.filter(need => value.needs?.includes(need))
    : initialJourney.needs;
  const areas = Array.isArray(value.areas)
    ? developmentalConditionIds.filter(id => value.areas?.includes(id))
    : initialJourney.areas;
  const age: JourneyAge = ["under3", "3to5", "6to17", "18plus", "unsure"].includes(value.age || "") ? value.age! : initialJourney.age;
  const diagnosis: JourneyDiagnosis = ["diagnosed", "exploring", "unsure"].includes(value.diagnosis || "") ? value.diagnosis! : initialJourney.diagnosis;
  return {
    audience: value.audience === "myself" ? "myself" : "someone-else",
    age,
    diagnosis,
    state: typeof value.state === "string" && isUsStateCode(value.state) ? value.state : initialJourney.state,
    zip: typeof value.zip === "string" ? value.zip.replace(/\D/g, "").slice(0, 5) : "",
    needs,
    areas,
  };
}
