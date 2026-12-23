export const developmentalConditions = [
  { id: "autism", label: "Autism" },
  { id: "intellectual-disability", label: "Intellectual disability" },
  { id: "cerebral-palsy", label: "Cerebral palsy" },
  { id: "epilepsy", label: "Epilepsy or seizure disorder" },
  { id: "down-syndrome", label: "Down syndrome" },
  { id: "global-developmental-delay", label: "Global developmental delay" },
  { id: "adhd", label: "ADHD" },
  { id: "learning-disability", label: "Specific learning disability" },
  { id: "speech-language-disorder", label: "Speech or language disorder" },
  { id: "hearing-loss", label: "Hearing loss" },
] as const;

// Surface the five focus areas discussed for GPS Autism first. The remaining
// supported areas stay available to families and are not eligibility rules.
export const focusConditionIds = [
  "autism",
  "intellectual-disability",
  "cerebral-palsy",
  "epilepsy",
  "down-syndrome",
] as const;

export type DevelopmentalConditionId = (typeof developmentalConditions)[number]["id"];

export const developmentalConditionIds = developmentalConditions.map(({ id }) => id) as [DevelopmentalConditionId, ...DevelopmentalConditionId[]];

export function isDevelopmentalCondition(value: unknown): value is DevelopmentalConditionId {
  return typeof value === "string" && developmentalConditionIds.includes(value as DevelopmentalConditionId);
}

export function normalizeDiagnoses(value: unknown): DevelopmentalConditionId[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isDevelopmentalCondition))];
}
