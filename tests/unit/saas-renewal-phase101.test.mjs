import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { billingNotice, nextPaidPeriod } from "../../lib/saas-subscription.ts";
import { isBillingBlocked } from "../../lib/plan-reading.ts";

// Etapa 3: vencimento, aviso antes de vencer, tolerância e bloqueio dos períodos pagos.
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const now = new Date("2026-12-10T12:00:00Z");

test("aviso no painel: teste acabando, plano vencendo no Pix, pagamento pendente e cartão recusado", () => {
  assert.match(billingNotice({ status: "trialing", trial_ends_at: "2026-12-12T12:00:00Z" }, true, now)?.text, /teste grátis acaba em 2 dias/);
  assert.equal(billingNotice({ status: "trialing", trial_ends_at: "2026-12-20T12:00:00Z" }, true, now), null);
  assert.equal(billingNotice({ status: "trialing", trial_ends_at: "2026-12-12T12:00:00Z", metadata: { recurring_card_status: "authorized" } }, true, now), null);
  const pix = billingNotice({ status: "active", current_period_end: "2026-12-14T12:00:00Z" }, true, now);
  assert.equal(pix?.cta, "Renovar agora");
  assert.equal(billingNotice({ status: "active", current_period_end: "2026-12-14T12:00:00Z", metadata: { recurring_card_status: "authorized" } }, true, now), null);
  assert.equal(billingNotice({ status: "active", current_period_end: "2026-12-14T12:00:00Z", payment_failed_at: "2026-12-10T00:00:00Z", metadata: { recurring_card_status: "authorized" } }, true, now)?.tone, "danger");
  assert.match(billingNotice({ status: "past_due", grace_ends_at: "2026-12-12T12:00:00Z" }, true, now)?.text, /O painel fecha em 12\/12/);
  assert.equal(billingNotice({ status: "past_due" }, false, now), null); // Piloto
});

test("pagamento pendente não fecha o painel; vencido fecha", () => {
  assert.equal(isBillingBlocked({ status: "past_due" }, { is_public: true }, now), false);
  assert.equal(isBillingBlocked({ status: "expired" }, { is_public: true }, now), true);
});

test("pagou na tolerância: o novo período conta do vencimento", () => {
  const p = nextPaidPeriod({ now, cycle: "monthly", status: "past_due", currentPeriodEnd: "2026-12-08T12:00:00Z" });
  assert.equal(p.start.toISOString(), "2026-12-08T12:00:00.000Z");
  assert.equal(p.end.toISOString(), "2027-01-08T12:00:00.000Z");
});

test("banco: aviso 5 dias antes, tolerância de 3 dias, bloqueio e cron de hora em hora", () => {
  const sql = read("supabase/migrations/20261128150000_saas_paid_period_expiry.sql");
  assert.match(sql, /'renewal_due'/);
  assert.match(sql, /now\(\) \+ interval '5 days'/);
  assert.match(sql, /coalesce\(s\.metadata->>'recurring_card_status', ''\) <> 'authorized'/);
  assert.match(sql, /set status = 'past_due', grace_ends_at = coalesce\(s\.grace_ends_at, s\.current_period_end \+ interval '3 days'\)/);
  assert.match(sql, /s\.status = 'past_due'\s+and \(s\.grace_ends_at is null or s\.grace_ends_at <= now\(\)\)/);
  assert.match(sql, /s\.cancel_at_period_end/);
  assert.match(sql, /cron\.schedule\('masterapp-expire-paid-periods', '17 \* \* \* \*'/);
  assert.ok(sql.includes("p.is_public"));
});

test("painel mostra o aviso para o dono, com botão para pagar", () => {
  const shell = read("components/dashboard-shell.tsx");
  assert.match(shell, /const billing = role \? null : billingNotice\(/);
  assert.match(shell, /<Link href="\/painel\/escolher-plano">\{billing\.cta\}<\/Link>/);
  assert.match(read("app/painel/dashboard.css"), /\.billing-notice\.danger/);
});
