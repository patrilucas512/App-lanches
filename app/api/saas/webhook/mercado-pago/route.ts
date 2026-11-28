import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchMercadoPagoPayment, normalizePaymentStatus, verifyMercadoPagoSignature } from "@/lib/order-payments/providers";
import { reconcileSaasCheckout } from "@/lib/saas-payments";
import { cardGraceEnd, fetchMercadoPagoAuthorizedPayment, fetchMercadoPagoPreapproval } from "@/lib/saas-subscription";

// Avisos do Mercado Pago para a assinatura do MasterApp:
// - payment: pagamento avulso do período (Pix, débito ou cartão pelo Checkout);
// - subscription_preapproval: assinatura no cartão autorizada, pausada ou cancelada;
// - subscription_authorized_payment: cada cobrança mensal/anual da assinatura no cartão.
export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const accountId = url.searchParams.get("account");
    const event = await request.json() as { type?: string; topic?: string; data?: { id?: string | number } };
    const type = String(event.type || event.topic || url.searchParams.get("type") || url.searchParams.get("topic") || "payment");
    const dataId = String(event.data?.id || url.searchParams.get("data.id") || "");
    if (!accountId || !dataId) return NextResponse.json({ error: "Evento incompleto." }, { status: 400 });
    const admin = createAdminClient();
    const eventId = `${type}:${dataId}:${request.headers.get("x-request-id") || "event"}`;
    const { data: prior } = await admin.from("saas_gateway_events").select("status").eq("provider", "mercado_pago").eq("provider_event_id", eventId).maybeSingle();
    if (prior?.status === "processed") return NextResponse.json({ received: true, duplicate: true });
    await admin.from("saas_gateway_events").upsert({ provider: "mercado_pago", provider_event_id: eventId, event_type: type, payload_hash: dataId, status: "received", attempts: 1 }, { onConflict: "provider,provider_event_id" });
    const { data: account } = await admin.from("platform_payment_accounts").select("id").eq("id", accountId).eq("provider", "mercado_pago").maybeSingle();
    if (!account) return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
    const { data: secrets } = await admin.rpc("get_platform_payment_gateway_secret", { requested_account_id: account.id });
    if (!secrets?.credential) throw new Error("Credencial ausente.");
    if (!verifyMercadoPagoSignature({ signature: request.headers.get("x-signature"), requestId: request.headers.get("x-request-id"), dataId, secret: secrets.webhook_secret }))
      return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 });
    const credential = String(secrets.credential);

    if (type === "subscription_preapproval") {
      const preapproval = await fetchMercadoPagoPreapproval(credential, dataId);
      const session = await recurringSession(admin, String(preapproval.external_reference || ""), Math.round(Number((preapproval.auto_recurring as { transaction_amount?: number } | undefined)?.transaction_amount || 0) * 100));
      const status = String(preapproval.status || "pending");
      await admin.from("saas_checkout_sessions").update({ external_id: dataId, raw_status: status, ...(status === "cancelled" ? { status: "canceled" } : {}) }).eq("id", session.id);
      if (session.establishment_id) {
        const { data: current } = await admin.from("subscriptions").select("status,trial_ends_at,metadata").eq("establishment_id", session.establishment_id).maybeSingle();
        const metadata = { ...((current?.metadata as Record<string, unknown>) || {}), recurring_card_status: status, recurring_card_session: session.id };
        const update: Record<string, unknown> = { provider: "mercado_pago", provider_subscription_id: dataId, metadata };
        // Cartão autorizado durante o teste: a 1ª cobrança é no fim do teste; não bloqueia o painel enquanto ela não chega.
        if (status === "authorized" && current?.status === "trialing") update.grace_ends_at = cardGraceEnd(current.trial_ends_at).toISOString();
        if (status === "cancelled") Object.assign(update, { cancel_at_period_end: true, canceled_at: new Date().toISOString(), grace_ends_at: null });
        await admin.from("subscriptions").update(update).eq("establishment_id", session.establishment_id);
      }
    } else if (type === "subscription_authorized_payment") {
      const charge = await fetchMercadoPagoAuthorizedPayment(credential, dataId);
      const preapprovalId = String(charge.preapproval_id || "");
      const preapproval = await fetchMercadoPagoPreapproval(credential, preapprovalId);
      const session = await recurringSession(admin, String(preapproval.external_reference || ""), Math.round(Number(charge.transaction_amount || 0) * 100));
      const payment = (charge.payment || {}) as { id?: string | number; status?: string };
      const status = normalizePaymentStatus(payment.status || charge.status);
      if (status === "approved") {
        await reconcileSaasCheckout(admin, { sessionId: session.id, status, rawStatus: String(payment.status || charge.status || ""), providerReference: `mp-recorrente:${dataId}`, providerSubscriptionId: preapprovalId });
      } else if (status === "declined" && session.establishment_id) {
        // Cobrança recusada: o dono é avisado e tem 3 dias para trocar o cartão ou pagar no Pix.
        await admin.from("subscriptions").update({ payment_failed_at: new Date().toISOString(), grace_ends_at: cardGraceEnd(null).toISOString() }).eq("establishment_id", session.establishment_id);
      }
    } else {
      const payment = await fetchMercadoPagoPayment(credential, dataId);
      const sessionId = String(payment.external_reference || "");
      const status = normalizePaymentStatus(payment.status);
      const amountCents = Math.round(Number(payment.transaction_amount || 0) * 100);
      const { data: session } = await admin.from("saas_checkout_sessions").select("id,amount_cents,payment_method").eq("id", sessionId).eq("provider", "mercado_pago").maybeSingle();
      // Cobranças da assinatura no cartão chegam também como "payment"; quem trata é o aviso subscription_authorized_payment.
      if (session?.payment_method === "recurring_card") return processed(admin, eventId);
      if (!session || session.amount_cents !== amountCents) throw new Error("Cobrança não corresponde ao checkout registrado.");
      await admin.from("saas_checkout_sessions").update({ external_id: String(payment.preference_id || dataId) }).eq("id", session.id);
      await reconcileSaasCheckout(admin, { sessionId: session.id, status, rawStatus: String(payment.status || ""), providerReference: dataId });
    }
    return processed(admin, eventId);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook inválido." }, { status: 400 });
  }
}

async function recurringSession(admin: ReturnType<typeof createAdminClient>, sessionId: string, amountCents: number) {
  const { data: session } = await admin.from("saas_checkout_sessions").select("id,amount_cents,establishment_id,payment_method").eq("id", sessionId).eq("provider", "mercado_pago").maybeSingle();
  if (!session || session.payment_method !== "recurring_card" || session.amount_cents !== amountCents) throw new Error("Assinatura não corresponde ao checkout registrado.");
  return session;
}

async function processed(admin: ReturnType<typeof createAdminClient>, eventId: string) {
  await admin.from("saas_gateway_events").update({ status: "processed", processed_at: new Date().toISOString() }).eq("provider", "mercado_pago").eq("provider_event_id", eventId);
  return NextResponse.json({ received: true });
}
