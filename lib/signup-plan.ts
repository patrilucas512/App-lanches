// Plano e ciclo escolhidos na landing (/cadastro?plano=...&ciclo=...). Vão no cadastro como user_metadata
// (requested_plan, requested_cycle) e public.create_establishment começa o teste de 15 dias nesse plano.
// Os planos são reconhecidos pela ordem de preço (como em lib/plan-tiers.ts), não pelo código no banco.

export type SignupPlanTier = "basico" | "profissional" | "senior";
export type SignupCycle = "monthly" | "annual";
export type SignupPlan = { tier: SignupPlanTier; cycle: SignupCycle; label: string; cycleLabel: string };

const TIERS: Record<SignupPlanTier, string> = { basico: "Básico", profissional: "Profissional", senior: "Profissional Sênior" };

const TIER_ALIASES: Record<string, SignupPlanTier> = {
  basico: "basico", b: "basico",
  profissional: "profissional", p: "profissional",
  senior: "senior", "profissional-senior": "senior", s: "senior",
};

function plain(value: unknown) {
  return String(value ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

export function parseSignupPlan(plano: unknown, ciclo: unknown): SignupPlan | null {
  const tier = TIER_ALIASES[plain(plano)];
  if (!tier) return null;
  const cycle: SignupCycle = ["anual", "annual", "ano", "yearly"].includes(plain(ciclo)) ? "annual" : "monthly";
  return { tier, cycle, label: TIERS[tier], cycleLabel: cycle === "annual" ? "anual" : "mensal" };
}

// Endereço que a landing usa nos botões de plano.
export function signupPlanHref(tier: SignupPlanTier, cycle: SignupCycle) {
  return `/cadastro?plano=${tier}&ciclo=${cycle === "annual" ? "anual" : "mensal"}`;
}
