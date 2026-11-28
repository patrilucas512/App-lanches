import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { SaasBillingPortal } from "@/components/saas-billing-portal";
import { getDashboardContext } from "@/lib/dashboard";
import { redirect } from "next/navigation";

export default async function BillingPage() {
  const { supabase, establishment, member, subscription } = await getDashboardContext();
  // Assinar (no teste: cartão cobra só no fim) ou renovar (Pix perto de vencer, pagamento pendente).
  // Assinatura no cartão em dia renova sozinha e não mostra o botão.
  const raw = (establishment as { subscriptions?: unknown }).subscriptions;
  const current = (Array.isArray(raw) ? raw[0] : raw) as { payment_failed_at?: string | null; metadata?: Record<string, unknown> | null } | null;
  const cardOk = subscription?.status === "active" && current?.metadata?.recurring_card_status === "authorized" && !current?.payment_failed_at;
  const trialing = subscription?.status === "trialing";
  const pilot = (establishment.basePlan as { is_public?: boolean | null } | null)?.is_public === false;
  const payLabel = trialing ? "Assinar agora" : subscription?.status === "past_due" ? "Pagar agora" : "Renovar ou ativar cartão";
  if (member.role !== "owner") redirect("/painel/garcom");
  const organizationId=establishment.organization_id;if(!organizationId)redirect("/onboarding");
  const [{data:snapshot,error},{data:plans}]=await Promise.all([supabase.rpc("get_saas_billing_portal",{requested_organization_id:organizationId}),supabase.from("plans").select("id,name,description,monthly_price_cents,annual_price_cents").eq("active",true).eq("is_public",true).order("sort_order")]);
  return <DashboardShell brand={establishment} active="billing" storeSlug={establishment.slug}><header className="dashboard-head"><div><small>PLANO E COBRANÇA</small><h1>Assinatura do MasterApp.</h1><p>Plano, consumo, faturas e alterações em um único lugar.</p></div>{!cardOk&&!pilot&&<Link className="button primary" href="/painel/escolher-plano">{payLabel}</Link>}</header>{error?<section className="panel"><h2>Não foi possível carregar</h2><p>{error.message}</p></section>:<SaasBillingPortal organizationId={organizationId} snapshot={(snapshot||{}) as never} plans={(plans||[]) as never[]}/>}</DashboardShell>;
}
