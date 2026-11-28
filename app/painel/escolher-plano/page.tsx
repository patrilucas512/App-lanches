import Link from "next/link";
import { redirect } from "next/navigation";
import { SubscribePlanChooser } from "@/components/subscribe-plan-chooser";
import { Brand } from "@/components/ui";
import { getDashboardContext } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

type PublicPlan = {
  id: string; code: string; name: string; description: string | null; monthly_price_cents: number; annual_price_cents: number;
  max_products: number | null; max_team_members: number | null; max_monthly_orders: number | null; max_establishments: number | null;
};

const limit = (value: number | null, one: string, many: string, unlimited: string) => value && value > 0 ? `Até ${value.toLocaleString("pt-BR")} ${value === 1 ? one : many}` : unlimited;

// Assinatura do MasterApp: aparece quando o teste grátis termina (painel fechado) e também durante o teste,
// para o dono assinar antes. Cartão renova sozinho; Pix/débito paga o período (app/api/saas/subscribe).
export default async function ChoosePlanPage() {
  const { supabase, member, billingBlocked, subscription, establishment } = await getDashboardContext({ allowBlocked: true });
  const trialing = subscription?.status === "trialing" && !billingBlocked;
  if (!billingBlocked && !trialing) redirect("/painel/assinatura");
  const owner = member.role === "owner";
  const currentCode = (establishment.basePlan as { code?: string } | null)?.code ?? null;
  const { data: plans } = await supabase.from("plans").select("id,code,name,description,monthly_price_cents,annual_price_cents,max_products,max_team_members,max_monthly_orders,max_establishments").eq("active", true).eq("is_public", true).order("monthly_price_cents");
  const list = ((plans || []) as PublicPlan[]).map(plan => ({
    code: plan.code, name: plan.name, description: plan.description, monthly_price_cents: plan.monthly_price_cents, annual_price_cents: plan.annual_price_cents,
    features: [
      limit(plan.max_products, "produto", "produtos", "Produtos ilimitados"),
      limit(plan.max_team_members, "pessoa na equipe", "pessoas na equipe", "Equipe sem limite"),
      limit(plan.max_monthly_orders, "pedido por mês", "pedidos por mês", "Pedidos ilimitados"),
      ...(plan.max_establishments ? [limit(plan.max_establishments, "loja", "lojas", "")] : []),
    ],
  }));

  return <main className="choose-plan-page">
    <header className="choose-plan-top"><Brand /><Link href={trialing ? "/painel" : "/"}>{trialing ? "Voltar ao painel" : "Voltar ao site"}</Link></header>
    <section className="pricing-hero">
      <span className="kicker">{trialing ? "ASSINE QUANDO QUISER" : "SEU TESTE GRÁTIS TERMINOU"}</span>
      <h1>Escolha o plano que vai<br />tocar o seu negócio.</h1>
      <p>{trialing ? "Você continua no teste grátis até o fim dos 15 dias. Assinando no cartão agora, a primeira cobrança só acontece quando o teste acabar." : "Seu cardápio, seus pedidos e seus clientes continuam guardados: escolha um plano e continue de onde parou."}</p>
    </section>
    {owner
      ? <SubscribePlanChooser plans={list} currentCode={currentCode} initialCycle={subscription?.billing_cycle === "annual" ? "annual" : "monthly"} trialing={trialing} />
      : <p className="choose-plan-note">{trialing ? "Só o responsável pela loja pode assinar o plano." : "O teste grátis desta loja terminou. Peça ao responsável pela loja para escolher um plano e liberar o painel de novo."}</p>}
  </main>;
}
