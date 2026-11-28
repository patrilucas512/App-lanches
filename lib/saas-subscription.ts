// Assinatura do MasterApp no fim do teste.
// - Cartão de crédito: assinatura recorrente no Mercado Pago (/preapproval). O cartão fica salvo e o Mercado
//   Pago cobra sozinho todo mês (ou o valor cheio todo ano). Se o dono assina durante o teste, a primeira
//   cobrança fica para o dia em que o teste acaba.
// - Pix ou débito: pagamento do período pelo Checkout do Mercado Pago (createSaasHostedCheckout). O Pix não
//   debita sozinho; a renovação gera uma cobrança nova a cada período.
import type { GatewayEnvironment } from "@/lib/order-payments/providers";

export type SaasCycle = "monthly" | "annual";
export type SaasPaymentMethod = "card" | "pix";

const DAY = 24 * 60 * 60 * 1000;
// Depois do fim do teste, quem já deixou o cartão autorizado não é bloqueado enquanto a 1ª cobrança não chega.
export const CARD_FIRST_CHARGE_GRACE_DAYS = 3;

function addCycle(date: Date, cycle: SaasCycle) {
  const next = new Date(date);
  if (cycle === "annual") next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

// Período pago: começa agora, ou depois do que ainda resta (teste ou período já pago), sem perder dias.
export function nextPaidPeriod(input: { now?: Date; cycle: SaasCycle; status?: string | null; trialEndsAt?: string | null; currentPeriodEnd?: string | null }) {
  const now = input.now ?? new Date();
  const candidates = [now.getTime()];
  if (input.status === "trialing" && input.trialEndsAt) candidates.push(new Date(input.trialEndsAt).getTime());
  if (input.status === "active" && input.currentPeriodEnd) candidates.push(new Date(input.currentPeriodEnd).getTime());
  const start = new Date(Math.max(...candidates.filter(Number.isFinite)));
  return { start, end: addCycle(start, input.cycle) };
}

// Primeira cobrança do cartão: no fim do teste, se ainda faltar pelo menos uma hora; senão, agora.
export function firstCardChargeDate(trialEndsAt: string | null | undefined, now = new Date()) {
  if (!trialEndsAt) return null;
  const end = new Date(trialEndsAt);
  return end.getTime() - now.getTime() > 60 * 60 * 1000 ? end : null;
}

export function cardGraceEnd(trialEndsAt: string | null | undefined, now = new Date()) {
  const base = trialEndsAt && new Date(trialEndsAt).getTime() > now.getTime() ? new Date(trialEndsAt) : now;
  return new Date(base.getTime() + CARD_FIRST_CHARGE_GRACE_DAYS * DAY);
}

async function mpJson(response: Response) {
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof body.message === "string" ? body.message : `Mercado Pago respondeu HTTP ${response.status}.`);
  return body;
}

export async function createSaasRecurringCardCheckout(input: {
  environment: GatewayEnvironment; credential: string; origin: string; accountId: string;
  checkout: { id: string; planName: string; billingCycle: SaasCycle; amountCents: number; customerEmail: string; startDate: Date | null };
}) {
  const { environment, credential, origin, accountId, checkout } = input;
  const runtime = process.env.MASTERAPP_ENVIRONMENT;
  if (runtime && runtime !== "production" && environment === "production") throw new Error("payment production mode is blocked outside production.");
  const cycleLabel = checkout.billingCycle === "annual" ? "anual" : "mensal";
  const body = await mpJson(await fetch("https://api.mercadopago.com/preapproval", {
    method: "POST",
    headers: { Authorization: `Bearer ${credential}`, "Content-Type": "application/json", "X-Idempotency-Key": `masterapp-saas-card-${checkout.id}` },
    body: JSON.stringify({
      reason: `MasterApp ${checkout.planName} - ${cycleLabel}`,
      external_reference: checkout.id,
      payer_email: checkout.customerEmail,
      auto_recurring: {
        frequency: checkout.billingCycle === "annual" ? 12 : 1,
        frequency_type: "months",
        transaction_amount: checkout.amountCents / 100,
        currency_id: "BRL",
        ...(checkout.startDate ? { start_date: checkout.startDate.toISOString() } : {}),
      },
      back_url: `${origin}/assinar/resultado?checkout=${checkout.id}`,
      notification_url: `${origin}/api/saas/webhook/mercado-pago?account=${accountId}`,
      status: "pending",
    }),
  }));
  const url = typeof body.init_point === "string" ? body.init_point.trim() : "";
  if (!body.id || !url) throw new Error("Mercado Pago não retornou o link da assinatura no cartão.");
  return { externalId: String(body.id), checkoutUrl: url };
}

export async function fetchMercadoPagoPreapproval(credential: string, id: string) {
  return mpJson(await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${credential}` }, cache: "no-store" }));
}

export async function fetchMercadoPagoAuthorizedPayment(credential: string, id: string) {
  return mpJson(await fetch(`https://api.mercadopago.com/authorized_payments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${credential}` }, cache: "no-store" }));
}
