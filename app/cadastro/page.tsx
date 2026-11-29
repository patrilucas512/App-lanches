import { AuthForm } from "@/components/auth-form";
import Link from "next/link";
import { AuthBoard } from "@/components/landing/auth-board";
import { landingFontVars } from "@/components/landing/fonts";
import "../auth-landing.css";
import { parseSignupPlan } from "@/lib/signup-plan";
import { SiteTracking } from "@/components/site-tracking";

export const dynamic = "force-dynamic";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ plano?: string; ciclo?: string }> }) {
  const params = await searchParams;
  // Plano escolhido na landing: o teste de 15 dias começa nele (public.create_establishment).
  const plan = parseSignupPlan(params.plano, params.ciclo);
  return <main className={`auth-page auth-land ${landingFontVars}`}><aside className="auth-aside"><Link className="auth-logo" href="/">Master<b>App</b></Link><div className="auth-quote"><span className="kicker">15 DIAS GRÁTIS</span><h2>Seu cardápio merece uma experiência à altura.</h2><p>Sem cartão de crédito. Configure sua loja, convide sua equipe e comece a receber pedidos.</p></div><AuthBoard /></aside><section className="auth-main"><div className="auth-card"><h1>Crie sua conta.</h1><p>Leva menos de dois minutos para começar.</p>{plan && <div className="signup-plan-chosen" data-plan={plan.tier} data-cycle={plan.cycle}><b>Plano {plan.label} · {plan.cycleLabel}</b><span>Você testa 15 dias grátis neste plano. A cobrança só começa se você assinar no fim do teste.</span><Link href="/#planos">Trocar plano</Link></div>}<AuthForm mode="signup" plan={plan ? { tier: plan.tier, cycle: plan.cycle } : null} /></div></section><SiteTracking /></main>;
}
