import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseSignupPlan, signupPlanHref } from "../../lib/signup-plan.ts";

// O plano escolhido na landing vai até o painel: botões → /cadastro → user_metadata → create_establishment.
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("lê plano e ciclo do endereço do cadastro", () => {
  assert.deepEqual(parseSignupPlan("basico", "mensal"), { tier: "basico", cycle: "monthly", label: "Básico", cycleLabel: "mensal" });
  assert.equal(parseSignupPlan("Profissional", "anual")?.cycle, "annual");
  assert.equal(parseSignupPlan("profissional-sênior", "annual")?.tier, "senior");
  assert.equal(parseSignupPlan("s", undefined)?.cycle, "monthly");
  assert.equal(parseSignupPlan("", "anual"), null);
  assert.equal(parseSignupPlan("ouro", "mensal"), null);
  assert.equal(signupPlanHref("senior", "annual"), "/cadastro?plano=senior&ciclo=anual");
});

test("cadastro mostra o plano e manda no user_metadata", () => {
  const page = read("app/cadastro/page.tsx"), form = read("components/auth-form.tsx");
  assert.match(page, /parseSignupPlan\(params\.plano, params\.ciclo\)/);
  assert.match(page, /className="signup-plan-chosen"/);
  assert.match(form, /requested_plan: plan\.tier, requested_cycle: plan\.cycle/);
});

test("botões dos planos da landing levam plano e ciclo", () => {
  const markup = read("components/landing/apresentacao-markup.ts"), js = read("public/landing/apresentacao.js");
  for (const tier of ["basico", "profissional", "senior"]) assert.match(markup, new RegExp(`href="/cadastro\\?plano=${tier}&ciclo=mensal" data-plano="${tier}"`));
  assert.match(js, /a\[data-plano\]"\)\.forEach\(a=>a\.href="\/cadastro\?plano="\+a\.dataset\.plano\+"&ciclo="\+\(yearly\?"anual":"mensal"\)\)/);
  assert.match(js, /location\.href='\/cadastro\?plano='\+\(\{b:'basico',p:'profissional',s:'senior'\}\)\[s\.plan\]\+'&ciclo='\+\(sheetYear\?'anual':'mensal'\)/);
});

test("create_establishment começa o teste no plano pedido, com o ciclo pedido", () => {
  const sql = read("supabase/migrations/20261126210000_signup_requested_plan.sql");
  assert.match(sql, /raw_user_meta_data->>'requested_plan'/);
  assert.match(sql, /requested_tier in \('basico','profissional','senior'\)/);
  assert.match(sql, /selected_cycle:=case when requested_cycle='annual' then 'annual' else 'monthly' end;/);
  assert.match(sql, /now\(\)\+interval '15 days'/);
  // pagamento aprovado antes do cadastro continua tendo prioridade
  assert.ok(sql.indexOf("if paid_checkout.id is not null then") < sql.indexOf("requested_tier in"));
});
