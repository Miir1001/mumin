import type { Plan, PlanCode, PlanLimits } from "@/types/billing";

export type PlanFeature = { key: "photos" | "managers"; count: number }
  | { key: "listing" | "visibility" | "services" | "analytics" | "insights" | "offers" | "priority" }
  | { key: `placement_${PlanLimits["placements"][number]}` };

/** What a plan adds to the one before it, so each promise follows from the rules the API enforces. */
export function planFeatures(plan: PlanLimits, previous?: PlanLimits): PlanFeature[] {
  const added = (name: "advanced_analytics" | "insights" | "offers" | "priority_support") => plan[name] && !previous?.[name];
  const features: (PlanFeature | false)[] = [
    !previous && { key: "listing" },
    !previous && { key: "visibility" },
    !previous && { key: "services" },
    ...plan.placements.filter((p) => !previous?.placements.includes(p)).map((p) => ({ key: `placement_${p}` as const })),
    plan.max_photos !== previous?.max_photos && { key: "photos", count: plan.max_photos },
    added("advanced_analytics") && { key: "analytics" },
    added("insights") && { key: "insights" },
    added("offers") && { key: "offers" },
    plan.manager_accounts > (previous?.manager_accounts ?? 0) && { key: "managers", count: plan.manager_accounts },
    added("priority_support") && { key: "priority" },
  ];
  return features.filter((feature) => feature !== false);
}

/** Whole percent saved by paying for a year at once. */
export const yearlySaving = (plan: Pick<Plan, "monthly_price" | "yearly_price">) =>
  Math.max(0, Math.floor((1 - plan.yearly_price / (plan.monthly_price * 12)) * 100)) || 0;

/** Unknown when the plan is no longer on sale: then the API is left to decide. */
export const offersIn = (plans: Plan[] | null, code: PlanCode) => plans?.find((p) => p.code === code)?.offers ?? true;
