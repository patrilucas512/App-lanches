import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cardGraceEnd, firstCardChargeDate, nextPaidPeriod } from "../../lib/saas-subscription.ts";
import { isBillingBlocked } from "../../lib/plan-reading.ts";

// Assinatura no fim do teste: cartão renova sozinho (Mercado Pago /preapproval), Pix/débito paga o período.
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const now = new Date("2026-12-01T12:00:00Z");
const iso = d => d.toISOString();

test("período pago começa depois do que resta do teste ou do período já pago", () => {
  assert.equal(iso(nextPaidPeriod({ now, cycle: "monthly", status: "expired" }).start), "2026-12-01T12:00:00.000Z");
  assert.equal(iso(nextPaidPeriod({ now, cycle: "monthly", status: "expired" }).end), "2027-01-01T12:00:00.000Z");
  const trial = nextPaidPeriod({ now, cycle: "annual", status: "trialing", trialEndsAt: "2026-12-05T12:00:00Z" });
  assert.equal(iso(trial.start), "2026-12-05T12:00:00.000Z");
  assert.equal(iso(trial.end), "2027-12-05T12:00:00.000Z");
  const renewal = nextPaidPeriod({ now, cycle: "monthly", status: "active", currentPeriodEnd: "2026-12-03T00:00:00Z" });
  assert.equal(iso(renewal.start), "2026-12-03T00:00:00.000Z");
  // período já vencido não volta no tempo
  assert.equal(iso(nextPaidPeriod({ now, cycle: "monthly", status: "active", currentPeriodEnd: "2026-11-20T00:00:00Z" }).start), iso(now));
});

test("cartão assinado no teste: 1ª cobrança no fim do teste e tolerância de 3 dias", () => {
  assert.equal(iso(firstCardChargeDate("2026-12-05T12:00:00Z", now)), "2026-12-05T12:00:00.000Z");
  assert.equal(firstCardChargeDate("2026-12-01T12:30:00Z", now), null);
  assert.equal(firstCardChargeDate(null, now), null);
  assert.equal(iso(cardGraceEnd("2026-12-05T12:00:00Z", now)), "2026-12-08T12:00:00.000Z");
  assert.equal(iso(cardGraceEnd(null, now)), "2026-12-04T12:00:00.000Z");
});

test("painel não fecha enquanto o cartão autorizado espera a 1ª cobrança", () => {
  const plan = { is_public: true };
  const ended = { status: "trialing", trial_ends_at: "2026-11-30T12:00:00Z" };
  assert.equal(isBillingBlocked(ended, plan, now), true);
  assert.equal(isBillingBlocked({ ...ended, grace_ends_at: "2026-12-03T12:00:00Z" }, plan, now), false);
  assert.equal(isBillingBlocked({ ...ended, grace_ends_at: "2026-11-30T13:00:00Z" }, plan, now), true);
  assert.equal(isBillingBlocked({ status: "expired" }, plan, now), true);
  assert.equal(isBillingBlocked({ status: "trialing", trial_ends_at: "2026-12-10T00:00:00Z" }, plan, now), false);
});

test("assinatura pelo painel: dono escolhe cartão ou Pix, plano e ciclo", () => {
  const route = read("app/api/saas/subscribe/route.ts"), lib = read("lib/saas-subscription.ts"), chooser = read("components/subscribe-plan-chooser.tsx");
  assert.match(route, /\.eq\("role", "owner"\)/);
  assert.match(route, /payment_method: method === "card" \? "recurring_card" : "one_time"/);
  assert.match(route, /establishment_id: store\.id/);
  assert.match(lib, /https:\/\/api\.mercadopago\.com\/preapproval/);
  assert.match(lib, /frequency: checkout\.billingCycle === "annual" \? 12 : 1/);
  assert.match(lib, /start_date: checkout\.startDate\.toISOString\(\)/);
  assert.match(chooser, /Assinar no cartão de crédito/);
  assert.match(chooser, /Pagar com Pix ou débito/);
  assert.match(read("app/painel/escolher-plano/page.tsx"), /if \(cardOk\) redirect\("\/painel\/assinatura"\)/);
  assert.match(route, /subscription\?\.status === "active" \? firstCardChargeDate\(subscription\.current_period_end\)/);
});

test("aviso do Mercado Pago trata pagamento avulso, cartão autorizado e cada cobrança", () => {
  const hook = read("app/api/saas/webhook/mercado-pago/route.ts"), pay = read("lib/saas-payments.ts");
  assert.match(hook, /type === "subscription_preapproval"/);
  assert.match(hook, /type === "subscription_authorized_payment"/);
  assert.match(hook, /verifyMercadoPagoSignature/);
  assert.match(hook, /providerReference: `mp-recorrente:\$\{dataId\}`/);
  assert.match(hook, /session\?\.payment_method === "recurring_card"\) return processed/);
  // mesma cobrança avisada duas vezes não estende o período duas vezes
  assert.ok(pay.indexOf("alreadyApplied") < pay.indexOf("nextPaidPeriod({"));
  const sql = read("supabase/migrations/20261128120000_saas_card_subscription.sql");
  assert.match(sql, /and \(s\.grace_ends_at is null or s\.grace_ends_at <= now\(\)\)/);
  assert.match(sql, /payment_method in \('one_time','recurring_card'\)/);
});
