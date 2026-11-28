import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createSaasHostedCheckout, type GatewayEnvironment } from "@/lib/order-payments/providers";
import { createSaasRecurringCardCheckout, firstCardChargeDate, type SaasCycle } from "@/lib/saas-subscription";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Dono da loja assina o MasterApp pelo painel (fim do teste ou antes dele):
// cartão = assinatura que renova sozinha no Mercado Pago; pix = pagamento do período (Pix ou débito).
export async function POST(request: Request) {
  try {
    const body = await request.json() as { plan?: string; cycle?: string; method?: string };
    const cycle: SaasCycle = body.cycle === "annual" ? "annual" : "monthly";
    const method = body.method === "card" ? "card" : body.method === "pix" ? "pix" : null;
    if (!body.plan || !method) return NextResponse.json({ error: "Escolha o plano e a forma de pagamento." }, { status: 400 });

    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = claims?.claims?.sub;
    if (!userId) return NextResponse.json({ error: "Faça login novamente." }, { status: 401 });
    const { data: membership } = await supabase.from("establishment_members").select("establishment_id").eq("user_id", userId).eq("role", "owner").eq("status", "active").order("created_at").limit(1).maybeSingle();
    if (!membership) return NextResponse.json({ error: "Só o responsável pela loja pode assinar." }, { status: 403 });

    const admin = createAdminClient();
    const [{ data: store }, { data: subscription }, { data: plan }, { data: account }, { data: user }] = await Promise.all([
      admin.from("establishments").select("id,name,email").eq("id", membership.establishment_id).single(),
      admin.from("subscriptions").select("id,status,trial_ends_at,current_period_end").eq("establishment_id", membership.establishment_id).maybeSingle(),
      admin.from("plans").select("id,code,name,monthly_price_cents,annual_price_cents").eq("code", String(body.plan)).eq("active", true).eq("is_public", true).maybeSingle(),
      admin.from("platform_payment_accounts").select("id,environment").eq("provider", "mercado_pago").eq("active", true).maybeSingle(),
      admin.auth.admin.getUserById(userId),
    ]);
    if (!store) return NextResponse.json({ error: "Loja não encontrada." }, { status: 404 });
    if (!plan) return NextResponse.json({ error: "Plano indisponível." }, { status: 404 });
    if (!account) return NextResponse.json({ error: "Pagamento em configuração. Tente de novo em instantes." }, { status: 409 });
    const email = String(user.user?.email || store.email || "").toLowerCase();
    const name = String(user.user?.user_metadata?.full_name || store.name);
    const amountCents = cycle === "annual" ? plan.annual_price_cents : plan.monthly_price_cents;

    const id = randomUUID();
    const { error: reserveError } = await admin.from("saas_checkout_sessions").insert({
      id, plan_id: plan.id, provider: "mercado_pago", billing_cycle: cycle, amount_cents: amountCents, payment_method: method === "card" ? "recurring_card" : "one_time",
      customer_name: name, customer_email: email, establishment_name: store.name, establishment_id: store.id, subscription_id: subscription?.id ?? null,
      idempotency_key: `mercado_pago:${id}`,
    });
    if (reserveError) throw reserveError;

    const { data: secrets, error: secretError } = await admin.rpc("get_platform_payment_gateway_secret", { requested_account_id: account.id });
    if (secretError || !secrets?.credential) throw new Error("A credencial do Mercado Pago ainda não foi configurada.");
    const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const environment = account.environment as GatewayEnvironment;
    const checkoutData = { id, planName: plan.name.trim(), billingCycle: cycle, amountCents, customerName: name, customerEmail: email, establishmentName: store.name };
    const checkout = method === "card"
      ? await createSaasRecurringCardCheckout({ environment, credential: String(secrets.credential), origin, accountId: account.id, checkout: { ...checkoutData, startDate: subscription?.status === "trialing" ? firstCardChargeDate(subscription.trial_ends_at) : subscription?.status === "active" ? firstCardChargeDate(subscription.current_period_end) : null } })
      : await createSaasHostedCheckout({ provider: "mercado_pago", environment, credential: String(secrets.credential), origin, accountId: account.id, checkout: checkoutData });
    await admin.from("saas_checkout_sessions").update({ external_id: checkout.externalId, checkout_url: checkout.checkoutUrl }).eq("id", id);
    return NextResponse.json({ url: checkout.checkoutUrl });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível iniciar a assinatura." }, { status: 500 });
  }
}
