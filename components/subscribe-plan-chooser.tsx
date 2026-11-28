"use client";

import { useState } from "react";

type Plan = { code: string; name: string; description: string | null; monthly_price_cents: number; annual_price_cents: number; features: string[] };
type Cycle = "monthly" | "annual";

const reais = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format((Number(cents) || 0) / 100);

// Escolha do plano no fim do teste: mensal ou anual, cartão (renova sozinho) ou Pix/débito (paga o período).
export function SubscribePlanChooser({ plans, currentCode, initialCycle, trialing }: { plans: Plan[]; currentCode: string | null; initialCycle: Cycle; trialing: boolean }) {
  const [cycle, setCycle] = useState<Cycle>(initialCycle);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  async function subscribe(plan: string, method: "card" | "pix") {
    setBusy(`${plan}:${method}`); setMessage("");
    try {
      const response = await fetch("/api/saas/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan, cycle, method }) });
      const result = await response.json() as { url?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || "Não foi possível abrir o pagamento.");
      window.location.assign(result.url);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível abrir o pagamento."); setBusy(""); }
  }

  return <>
    <div className="subscribe-cycle" role="group" aria-label="Forma de cobrança">
      <button type="button" aria-pressed={cycle === "monthly"} onClick={() => setCycle("monthly")}>Mensal</button>
      <button type="button" aria-pressed={cycle === "annual"} onClick={() => setCycle("annual")}>Anual <small>paga o ano de uma vez e economiza</small></button>
    </div>
    <section className="pricing-grid">
      {plans.map(plan => {
        const featured = plan.code === currentCode;
        const price = cycle === "annual" ? plan.annual_price_cents : plan.monthly_price_cents;
        const saving = plan.monthly_price_cents * 12 - plan.annual_price_cents;
        return <article className={`plan-card ${featured ? "featured" : ""}`} key={plan.code} data-plan={plan.code}>
          {featured && <span className="tag">{trialing ? "SEU PLANO NO TESTE" : "O QUE VOCÊ USOU NO TESTE"}</span>}
          <h2>{plan.name.trim()}</h2>
          <p>{plan.description}</p>
          <div className="price"><strong>{reais(price)}</strong><small>/ {cycle === "annual" ? "ano" : "mês"}</small></div>
          {cycle === "annual" && saving > 0 && <p className="subscribe-saving">Você economiza {reais(saving)} no ano</p>}
          <div className="subscribe-actions">
            <button type="button" className={`button wide ${featured ? "primary" : "outline"}`} disabled={Boolean(busy)} onClick={() => subscribe(plan.code, "card")}>{busy === `${plan.code}:card` ? "Abrindo..." : "Assinar no cartão de crédito"}</button>
            <small>Cobra sozinho todo {cycle === "annual" ? "ano" : "mês"}.{trialing ? " A primeira cobrança é no fim do teste." : ""}</small>
            <button type="button" className="button wide outline" disabled={Boolean(busy)} onClick={() => subscribe(plan.code, "pix")}>{busy === `${plan.code}:pix` ? "Abrindo..." : "Pagar com Pix ou débito"}</button>
            <small>Paga {cycle === "annual" ? "o ano" : "o mês"} agora; avisamos antes de vencer.</small>
          </div>
          <ul>{plan.features.map(item => <li key={item}>{item}</li>)}</ul>
        </article>;
      })}
    </section>
    {message && <p className="choose-plan-note subscribe-error" role="alert">{message}</p>}
  </>;
}
