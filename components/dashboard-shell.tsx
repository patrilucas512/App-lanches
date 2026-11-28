import { isMenuItemEntitled, moduleOffReason, type MenuPlan } from "@/lib/menu-entitlements";
import { ModuleUnavailable } from "@/components/module-unavailable";
import Link from "next/link";
import type { Department } from "@/lib/menu-departments";
import { NavDepartments } from "@/components/nav-departments";
import { Brand } from "@/components/ui";
import { DashboardMobileNav } from "@/components/dashboard-mobile-nav";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { operationTheme, brandName, brandLogo, type EstablishmentBrand } from "@/lib/operation-theme";
import { StoreScopeSwitcher } from "@/components/store-scope-switcher";
import { SystemTour } from "@/components/system-tour";
import { SecuritySessionBeacon } from "@/components/security-session-beacon";
import { billingNotice, type BillingSubscription } from "@/lib/saas-subscription";
import { GlobalCommandPalette } from "@/components/global-command-palette";
import { NotificationBell } from "@/components/notification-bell";
import { ContextualKnowledgeHelp } from "@/components/contextual-knowledge-help";
import { ReportProblemButton } from "@/components/report-problem-button";
// Fase 99F: regras usadas só no painel e no superadmin (fora do globals.css, que vai para todas as rotas)
import "@/app/painel/dashboard.css";
import "@/app/global-search.css";
import "@/app/painel/notificacoes/notifications.css";

export type DashboardLink = {
  key: string;
  href: string;
  label: string;
  icon: string;
  group: Department;
};

type PlanEntitlements = { network_governance_enabled?:boolean; franchise_management_enabled?:boolean; central_catalog_enabled?:boolean; network_pricing_enabled?:boolean; network_benchmarking_enabled?:boolean; hardware_hub_enabled?:boolean; local_hardware_agent_enabled?:boolean; advanced_printing_enabled?:boolean; payment_terminal_integration_enabled?:boolean; scale_integration_enabled?:boolean; cashier_enabled?: boolean; inventory_enabled?: boolean; financial_management_enabled?:boolean; workforce_management_enabled?:boolean; fiscal_module_enabled?:boolean; staff_management_enabled?: boolean; drivers_enabled?: boolean; waiter_mode_enabled?: boolean; kitchen_enabled?: boolean; advanced_kds_enabled?:boolean; kitchen_orchestration_enabled?:boolean; advanced_dining_room_enabled?:boolean; table_tabs_enabled?:boolean; waiter_orchestration_enabled?:boolean; split_bill_enabled?:boolean; table_qr_ordering_enabled?:boolean; self_service_enabled?:boolean; kiosk_payments_enabled?:boolean; pickup_display_enabled?:boolean; kiosk_loyalty_enabled?:boolean; kiosk_analytics_enabled?:boolean; offline_operations_enabled?:boolean; voice_ai_enabled?:boolean; subscriptions_enabled?:boolean; reservations_enabled?:boolean; marketplace_integrations_enabled?:boolean; app_marketplace_enabled?:boolean;partner_platform_enabled?:boolean;mfa_enabled?:boolean; demand_forecasting_enabled?:boolean; menu_engineering_enabled?:boolean; marketing_intelligence_enabled?:boolean; procurement_intelligence_enabled?:boolean; advanced_delivery_enabled?:boolean };
type FoodQualityEntitlements = { food_quality_enabled?:boolean; lot_tracking_enabled?:boolean; temperature_tracking_enabled?:boolean; traceability_enabled?:boolean; internal_recall_enabled?:boolean; asset_management_enabled?:boolean; preventive_maintenance_enabled?:boolean; work_orders_enabled?:boolean; maintenance_analytics_enabled?:boolean; asset_qr_enabled?:boolean; document_compliance_enabled?:boolean; contract_management_enabled?:boolean; license_tracking_enabled?:boolean; renewal_workflows_enabled?:boolean; document_ai_assistant_enabled?:boolean; automation_center_enabled?:boolean; workflow_builder_enabled?:boolean; workflow_simulation_enabled?:boolean; workflow_ai_builder_enabled?:boolean; network_workflows_enabled?:boolean; global_search_enabled?:boolean; command_palette_enabled?:boolean; quick_actions_enabled?:boolean; saved_searches_enabled?:boolean; search_analytics_enabled?:boolean; network_search_enabled?:boolean; notification_center_enabled?:boolean; team_inbox_enabled?:boolean; notification_escalation_enabled?:boolean; notification_digests_enabled?:boolean; notification_ai_summary_enabled?:boolean; workspace_enabled?:boolean; personalized_home_enabled?:boolean; workspace_customization_enabled?:boolean; workspace_templates_enabled?:boolean; display_mode_enabled?:boolean; advanced_reporting_enabled?:boolean; report_builder_enabled?:boolean; scheduled_reports_enabled?:boolean; report_exports_enabled?:boolean; report_ai_builder_enabled?:boolean; performance_management_enabled?:boolean; goals_enabled?:boolean; okr_enabled?:boolean; budget_management_enabled?:boolean; scorecards_enabled?:boolean; learning_center_enabled?:boolean; learning_paths_enabled?:boolean; assessments_enabled?:boolean; internal_certifications_enabled?:boolean; learning_ai_assistant_enabled?:boolean };
type WorkforcePlanningEntitlements = { advanced_workforce_planning_enabled?:boolean; staffing_forecast_enabled?:boolean; schedule_builder_enabled?:boolean; open_shifts_enabled?:boolean; labor_planning_enabled?:boolean };
type IncidentEntitlements = { privacy_operations_enabled?:boolean; internal_communications_enabled?:boolean; incident_management_enabled?:boolean; incident_war_room_enabled?:boolean; incident_detection_enabled?:boolean; incident_postmortems_enabled?:boolean; network_incidents_enabled?:boolean };
type Customer360Entitlements = { customer_experience_enabled?:boolean; customer_360_enabled?:boolean; customer_health_enabled?:boolean; customer_next_best_action_enabled?:boolean; customer_identity_resolution_enabled?:boolean; customer_ai_summary_enabled?:boolean };
type JourneyEntitlements = { customer_journeys_enabled?:boolean; journey_experiments_enabled?:boolean; journey_ai_assistant_enabled?:boolean; next_best_journey_enabled?:boolean; journey_network_scope_enabled?:boolean };
type CatalogEntitlements = { central_catalog_enabled?:boolean; catalog_governance_enabled?:boolean; catalog_changesets_enabled?:boolean; catalog_scheduled_publish_enabled?:boolean; catalog_ai_assistant_enabled?:boolean };
type CapacityEntitlements = { capacity_management_enabled?:boolean; capacity_slots_enabled?:boolean; dynamic_order_promises_enabled?:boolean; capacity_throttling_enabled?:boolean; capacity_simulation_enabled?:boolean };
type FranchiseFinanceEntitlements = { franchise_finance_enabled?:boolean; franchise_royalties_enabled?:boolean; marketing_fund_enabled?:boolean; franchise_settlements_enabled?:boolean; franchise_finance_forecast_enabled?:boolean };
type StoreOpeningEntitlements = { store_opening_enabled?:boolean; expansion_pipeline_enabled?:boolean; opening_readiness_enabled?:boolean; go_live_orchestration_enabled?:boolean; opening_ai_assistant_enabled?:boolean };
type GeoEntitlements = { geo_management_enabled?:boolean; territory_management_enabled?:boolean; geo_analytics_enabled?:boolean; expansion_geo_analysis_enabled?:boolean; franchise_territories_enabled?:boolean };
type AuditEntitlements = { operational_audits_enabled?:boolean; audit_offline_enabled?:boolean; audit_scoring_enabled?:boolean; audit_followups_enabled?:boolean; audit_ai_assistant_enabled?:boolean };
type KnowledgeEntitlements = { knowledge_base_enabled?:boolean; knowledge_semantic_search_enabled?:boolean; knowledge_ai_assistant_enabled?:boolean; knowledge_offline_enabled?:boolean; knowledge_customer_safe_content_enabled?:boolean; central_production_enabled?:boolean; internal_requisitions_enabled?:boolean; interstore_transfers_enabled?:boolean; production_batch_traceability_enabled?:boolean; production_planning_enabled?:boolean; supply_chain_planning_enabled?:boolean; multi_echelon_inventory_enabled?:boolean; redistribution_recommendations_enabled?:boolean; supply_scenarios_enabled?:boolean; dynamic_safety_stock_enabled?:boolean; wms_enabled?:boolean; wms_directed_putaway_enabled?:boolean; wms_wave_picking_enabled?:boolean; wms_handling_units_enabled?:boolean; wms_offline_enabled?:boolean; wms_slotting_enabled?:boolean };
type TransportEntitlements = { transport_management_enabled?:boolean; ibp_enabled?:boolean; digital_twin_enabled?:boolean; revenue_management_enabled?:boolean; commercial_recommendations_enabled?:boolean; network_operations_center_enabled?:boolean; noc_network_view_enabled?:boolean; service_reliability_enabled?:boolean; reliability_release_guardrails_enabled?:boolean; reliability_network_view_enabled?:boolean; reliability_backtesting_enabled?:boolean; business_continuity_enabled?:boolean; continuity_advanced_failover_enabled?:boolean; continuity_exercises_enabled?:boolean; enterprise_risk_management_enabled?:boolean; third_party_risk_enabled?:boolean; risk_kri_monitoring_enabled?:boolean; risk_concentration_analysis_enabled?:boolean; enterprise_change_management_enabled?:boolean; change_advisory_enabled?:boolean; change_conflict_detection_enabled?:boolean; post_change_validation_enabled?:boolean; data_catalog_enabled?:boolean; data_contracts_enabled?:boolean; data_lineage_enabled?:boolean; data_observability_enabled?:boolean; process_intelligence_enabled?:boolean; enterprise_architecture_enabled?:boolean; enterprise_portfolio_management_enabled?:boolean; vendor_management_enabled?:boolean; vendor_due_diligence_enabled?:boolean; vendor_renewal_management_enabled?:boolean; vendor_exit_planning_enabled?:boolean; vendor_sla_management_enabled?:boolean; security_operations_center_enabled?:boolean; identity_governance_enabled?:boolean; security_detection_engine_enabled?:boolean; security_investigation_workbench_enabled?:boolean; security_response_orchestration_enabled?:boolean; security_threat_hunting_enabled?:boolean; security_ai_assistance_enabled?:boolean };
// Flags that exist only per store; lib/dashboard.ts merges them into the plan.
type StoreOnlyEntitlements = { delivery_enabled?:boolean; whatsapp_enabled?:boolean; ai_enabled?:boolean; mdm_enabled?:boolean; drivers_enabled?:boolean };

const allLinks: DashboardLink[] = [
  { key: "overview", href: "/home", label: "Minha Home", icon: "⌂", group: "inicio" },
  { key: "notifications", href: "/painel/notificacoes", label: "Central de Notificações", icon: "🔔", group: "inicio" },
  { key: "onboarding", href: "/onboarding", label: "Primeiros passos", icon: "✓", group: "inicio" },
  { key: "orders", href: "/painel/pedidos", label: "Pedidos", icon: "≡", group: "pedidos" },
  { key: "deliveries", href: "/painel/pedidos#despacho-entregas", label: "Entregas", icon: "🚚", group: "pedidos" },
  { key: "logistics", href: "/painel/logistica", label: "Central de Despacho", icon: "⌖", group: "pedidos" },
  { key: "cashier", href: "/painel/caixa", label: "Caixa", icon: "$", group: "pedidos" },
  { key: "kitchen", href: "/cozinha", label: "Cozinha", icon: "◆", group: "pedidos" },
  { key: "kitchen-orchestration", href: "/painel/cozinha", label: "Cozinha Avançada", icon: "◈", group: "pedidos" },
  { key: "dining", href: "/painel/salao", label: "Salão", icon: "▦", group: "pedidos" },
  { key: "self-service", href: "/painel/autoatendimento", label: "Autoatendimento", icon: "▣", group: "pedidos" },
  { key: "capacity", href: "/painel/capacidade", label: "Capacidade", icon: "◴", group: "pedidos" },
  { key: "attendance", href: "/painel/atendimento", label: "Atendimento", icon: "◌", group: "atendimento" },
  { key: "inbox", href: "/painel/caixa-de-entrada", label: "Caixa de Entrada", icon: "◎", group: "atendimento" },
  { key: "voice", href: "/painel/voz", label: "Voz", icon: "☎", group: "atendimento" },
  { key: "whatsapp-supervision", href: "/painel/whatsapp/supervisao", label: "Supervisão", icon: "◫", group: "atendimento" },
  { key: "ai-attendant", href: "/painel/atendente-ia", label: "Atendente IA", icon: "✦", group: "atendimento" },
  { key: "calls", href: "/painel/chamados", label: "Chamados", icon: "!", group: "atendimento" },
  { key: "crm", href: "/painel/crm", label: "Relacionamento com Clientes", icon: "◇", group: "atendimento" },
  { key: "customer360", href: "/painel/clientes-360", label: "Clientes · Perfil Completo", icon: "◎", group: "atendimento" },
  { key: "customer-experience", href: "/painel/clientes/experiencia", label: "Clientes · Experiência & Reputação", icon: "★", group: "atendimento" },
  { key: "journeys", href: "/painel/jornadas", label: "Jornadas de clientes", icon: "↝", group: "atendimento" },
  { key: "subscriptions", href: "/painel/assinaturas", label: "Assinaturas", icon: "◉", group: "atendimento" },
  { key: "catalog", href: "/painel/cardapio", label: "Cardápio", icon: "▦", group: "loja" },
  { key: "central-catalog", href: "/painel/catalogo-central", label: "Catálogo central", icon: "◫", group: "loja" },
  { key: "customize", href: "/painel/personalizacao", label: "Personalizar site", icon: "✦", group: "loja" },
  { key: "menu-engineering", href: "/painel/engenharia-cardapio", label: "Engenharia de Cardápio", icon: "◫", group: "loja" },
  { key: "marketplace-integrations", href: "/painel/integracoes/marketplaces", label: "Canais de delivery", icon: "⇄", group: "loja" },
  { key: "marketing-intelligence", href: "/painel/marketing-inteligencia", label: "Marketing · Inteligência", icon: "◎", group: "loja" },
  { key: "team", href: "/painel/equipe", label: "Equipe", icon: "◎", group: "equipe" },
  { key: "workforce", href: "/painel/equipe/gestao", label: "Gestão de Pessoas", icon: "◷", group: "equipe" },
  { key: "workforce-planning", href: "/painel/escalas", label: "Escalas e Cobertura", icon: "▦", group: "equipe" },
  { key: "learning-admin", href: "/painel/treinamentos", label: "Centro de Aprendizado", icon: "▤", group: "equipe" },
  { key: "my-learning", href: "/painel/aprendizado", label: "Meu aprendizado", icon: "◫", group: "equipe" },
  { key: "internal-communications", href: "/painel/operacoes/comunicacao-interna", label: "Comunicação Interna", icon: "✉", group: "equipe" },
  { key: "my-announcements", href: "/painel/comunicados", label: "Comunicados", icon: "✉", group: "equipe" },
  { key: "knowledge", href: "/painel/conhecimento", label: "Conhecimento", icon: "▧", group: "equipe" },
  { key: "inventory", href: "/painel/estoque", label: "Estoque", icon: "▤", group: "estoque" },
  { key: "procurement", href: "/painel/compras", label: "Compras", icon: "◧", group: "estoque" },
  { key: "supply-chain", href: "/painel/supply-chain", label: "Abastecimento", icon: "⌁", group: "estoque" },
  { key: "warehouse", href: "/painel/armazem", label: "Armazém", icon: "▦", group: "estoque" },
  { key: "transport", href: "/painel/transporte", label: "Transporte", icon: "⇄", group: "estoque" },
  { key: "central-production", href: "/painel/producao-central", label: "Produção Central", icon: "◆", group: "estoque" },
  { key: "assets", href: "/painel/ativos", label: "Ativos e Manutenção", icon: "◇", group: "estoque" },
  { key: "finance", href: "/painel/financeiro", label: "Financeiro", icon: "R$", group: "financeiro" },
  { key: "billing", href: "/painel/assinatura", label: "Plano e cobrança", icon: "◇", group: "financeiro" },
  { key: "fiscal", href: "/painel/fiscal", label: "Fiscal", icon: "▧", group: "financeiro" },
  { key: "franchise-finance", href: "/painel/franquias-financeiro", label: "Franquias · Financeiro", icon: "%", group: "financeiro" },
  { key: "revenue-management", href: "/painel/comercial/revenue-management", label: "Gestão de Receita", icon: "↗", group: "financeiro" },
  { key: "intelligence", href: "/painel/inteligencia", label: "Inteligência", icon: "✦", group: "inteligencia" },
  { key: "forecast", href: "/painel/previsao", label: "Previsão", icon: "⌁", group: "inteligencia" },
  { key: "analytics", href: "/painel/analytics", label: "Análise de Dados", icon: "⌁", group: "inteligencia" },
  { key: "process-intelligence", href: "/painel/analytics/processos", label: "Análise de Processos", icon: "⇢", group: "inteligencia" },
  { key: "reports", href: "/painel/relatorios", label: "Relatórios", icon: "▥", group: "inteligencia" },
  { key: "performance-management", href: "/painel/metas", label: "Metas e Desempenho", icon: "◎", group: "inteligencia" },
  { key: "enterprise-portfolio", href: "/painel/estrategia/portfolio", label: "Portfólio Estratégico", icon: "◫", group: "inteligencia" },
  { key: "ibp", href: "/painel/planejamento/ibp", label: "Planejamento Integrado", icon: "◎", group: "inteligencia" },
  { key: "digital-twin", href: "/painel/planejamento/digital-twin", label: "Simulador da Operação", icon: "◇", group: "inteligencia" },
  { key: "units", href: "/painel/unidades", label: "Unidades", icon: "▣", group: "rede" },
  { key: "network", href: "/painel/rede", label: "Rede", icon: "◉", group: "rede" },
  { key: "geo-map", href: "/painel/rede/mapa", label: "Rede · Mapa", icon: "⌖", group: "rede" },
  { key: "store-opening", href: "/painel/novas-unidades", label: "Expansão · Novas Unidades", icon: "↗", group: "rede" },
  { key: "network-operations", href: "/painel/operacoes/central-da-rede", label: "Central da Rede", icon: "◉", group: "rede" },
  { key: "audits", href: "/painel/auditorias", label: "Auditorias", icon: "✓", group: "rede" },
  { key: "quality", href: "/painel/qualidade", label: "Qualidade", icon: "✓", group: "rede" },
  { key: "integrations", href: "/painel/integracoes", label: "Integrações", icon: "↔", group: "governanca" },
  { key: "integration-orchestration", href: "/painel/integracoes/orquestracao", label: "Automação de Integrações", icon: "⌘", group: "governanca" },
  { key: "marketplace", href: "/painel/marketplace", label: "Loja de Aplicativos", icon: "▦", group: "governanca" },
  { key: "developers", href: "/painel/desenvolvedores", label: "Desenvolvedores", icon: "</>", group: "governanca" },
  { key: "master-data", href: "/painel/dados-mestres", label: "Dados Mestres", icon: "◈", group: "governanca" },
  { key: "data-governance", href: "/painel/governanca-dados", label: "Governança de Dados", icon: "⌘", group: "governanca" },
  { key: "enterprise-risk", href: "/painel/governanca/riscos", label: "Riscos Empresariais", icon: "△", group: "governanca" },
  { key: "change-management", href: "/painel/governanca/mudancas", label: "Mudanças", icon: "⇄", group: "governanca" },
  { key: "enterprise-architecture", href: "/painel/governanca/arquitetura", label: "Arquitetura Empresarial", icon: "⌬", group: "governanca" },
  { key: "vendor-management", href: "/painel/governanca/terceiros", label: "Terceiros & Fornecedores", icon: "◇", group: "governanca" },
  { key: "security-operations", href: "/painel/seguranca/soc", label: "Central de Segurança", icon: "◆", group: "governanca" },
  { key: "identity-governance", href: "/painel/seguranca/acessos", label: "Governança de Acessos", icon: "◆", group: "governanca" },
  { key: "privacy-operations", href: "/painel/seguranca/privacidade", label: "Privacidade & LGPD", icon: "◆", group: "governanca" },
  { key: "automation", href: "/painel/automacao", label: "Automação", icon: "⌁", group: "governanca" },
  { key: "documents", href: "/painel/documentos", label: "Documentos e Obrigações", icon: "▧", group: "governanca" },
  { key: "hardware", href: "/painel/hardware", label: "Equipamentos", icon: "⌘", group: "governanca" },
  { key: "service-reliability", href: "/painel/operacoes/confiabilidade", label: "Confiabilidade", icon: "◌", group: "governanca" },
  { key: "business-continuity", href: "/painel/operacoes/continuidade-negocio", label: "Continuidade de Negócios", icon: "↻", group: "governanca" },
  { key: "continuity", href: "/painel/continuidade", label: "Continuidade", icon: "↻", group: "governanca" },
  { key: "incidents", href: "/painel/incidentes", label: "Incidentes", icon: "!", group: "governanca" },
  { key: "settings", href: "/painel/configuracoes", label: "Configurações", icon: "⚙", group: "conta" },
  { key: "security", href: "/painel/seguranca", label: "Segurança", icon: "◈", group: "conta" },
  { key: "help", href: "/painel/ajuda", label: "Ajuda", icon: "?", group: "conta" },
  { key: "saas-support", href: "/painel/suporte", label: "Suporte MasterApp", icon: "◉", group: "conta" },
];

const attendantLinks: DashboardLink[] = [
  { key: "my-announcements", href: "/painel/comunicados", label: "Comunicados", icon: "✉", group: "equipe" },
  { key: "inbox", href: "/painel/caixa-de-entrada", label: "Caixa de Entrada", icon: "◎", group: "atendimento" },
  { key: "voice", href: "/painel/voz", label: "Voz", icon: "☎", group: "atendimento" },
  { key: "whatsapp-supervision", href: "/painel/whatsapp/supervisao", label: "Supervisão", icon: "◫", group: "atendimento" },
  { key: "waiter", href: "/painel/garcom", label: "Pedidos", icon: "≡", group: "pedidos" },
  { key: "calls", href: "/painel/chamados", label: "Chamados", icon: "!", group: "atendimento" },
];


function roleLabel(role?: string) {
  if (role === "owner") return "Proprietário";
  if (role === "manager") return "Gerente";
  if (role === "catalog_editor") return "Editor de catálogo";
  if (role === "attendant") return "Atendimento";
  if (role === "kitchen") return "Cozinha";
  return "Administrador";
}

export function DashboardShell({ children, active = "overview", storeSlug, role, operationColors, brand }: { children: React.ReactNode; active?: string; storeSlug?: string; role?: string; operationColors?: React.CSSProperties; brand?: EstablishmentBrand }) {
  const colors = brand ? operationTheme(brand) : operationColors;
  const name = brand ? brandName(brand) : "MasterApp";
  const logo = brand ? brandLogo(brand) : "";
  const plan = (brand as EstablishmentBrand & { plan?: (PlanEntitlements & FoodQualityEntitlements & WorkforcePlanningEntitlements & IncidentEntitlements & Customer360Entitlements & JourneyEntitlements & CatalogEntitlements & CapacityEntitlements & FranchiseFinanceEntitlements & StoreOpeningEntitlements & GeoEntitlements & AuditEntitlements & KnowledgeEntitlements & TransportEntitlements & StoreOnlyEntitlements) | null } | undefined)?.plan;
  const isEntitled = (link: DashboardLink) => isMenuItemEntitled(link.key, plan as MenuPlan | null);
  // Fase 98C: a tela de um módulo desligado mostra o aviso padrão em vez do conteúdo.
  const basePlan = (brand as { basePlan?: MenuPlan | null } | undefined)?.basePlan ?? null;
  const moduleOff = Boolean(plan) && !isMenuItemEntitled(active, plan as MenuPlan | null);
  // Aviso do teste e da assinatura (vence em breve, pagamento pendente). Só no painel do dono/gestor, não nas telas da equipe.
  const rawSubscription = (brand as { subscriptions?: unknown } | undefined)?.subscriptions;
  const billingSubscription = (Array.isArray(rawSubscription) ? rawSubscription[0] : rawSubscription) as BillingSubscription | null | undefined;
  const billing = role ? null : billingNotice(billingSubscription, (basePlan as { is_public?: boolean | null } | null)?.is_public !== false);
  const entitledLinks = allLinks.filter(isEntitled);
  const links = role === "attendant" ? attendantLinks.filter(isEntitled)
    : role === "kitchen" ? entitledLinks.filter(link => link.key === "kitchen" || link.key === "my-announcements")
    : role === "catalog_editor" ? entitledLinks.filter(link => link.key === "catalog" || link.key === "central-catalog" || link.key === "my-announcements") : entitledLinks;
  const dateLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long", day: "2-digit", month: "long" }).format(new Date());
  const currentLabel = links.find(link => link.key === active)?.label ?? "Painel";
  const scope = brand as EstablishmentBrand & { organization?: { id: string; name: string } | null; availableStores?: { id: string; name: string; unit_status: string }[] } | undefined;

  return <main className={`dashboard admin-theme ${colors ? "operation-dashboard establishment-theme" : ""}`} style={colors}>
    <SecuritySessionBeacon organizationId={scope?.organization?.id} />
    <aside className="sidebar admin-sidebar">
      <div className="admin-sidebar-brand"><Brand href="/painel" name={name} logo={logo} /></div>
      <nav aria-label="Navegação principal">
        <NavDepartments links={links} active={active} storeSlug={storeSlug} variant="sidebar" />
      </nav>
      <div className="sidebar-bottom">
        <div className="admin-sidebar-user"><span>MA</span><div><b>Administrador</b><small>{roleLabel(role)}</small></div></div>
        <Link className="admin-exit-link" href="/">Sair do painel</Link>
      </div>
    </aside>
    <section className="dashboard-main">
      <DashboardTopbar links={links} currentLabel={currentLabel} dateLabel={dateLabel} roleLabel={roleLabel(role)} storeSlug={storeSlug} />
      <DashboardMobileNav links={links} active={active} storeSlug={storeSlug} currentLabel={currentLabel} roleLabel={roleLabel(role)} brandName={name} brandLogo={logo} />
      {scope?.availableStores && scope.availableStores.length > 0 && <StoreScopeSwitcher activeStoreId={brand?.id ?? ""} organizationName={scope.organization?.name ?? name} stores={scope.availableStores} />}
      <div className="dashboard-content">{billing && active !== "billing" && <div className={`billing-notice ${billing.tone}`} role="status"><span>{billing.text}</span><Link href="/painel/escolher-plano">{billing.cta}</Link></div>}{moduleOff ? <ModuleUnavailable moduleKey={active} reason={moduleOffReason(active, plan as MenuPlan, basePlan)} role={role} /> : children}</div>
      {brand?.id && plan?.global_search_enabled !== false && plan?.command_palette_enabled !== false && <GlobalCommandPalette storeId={brand.id} />}
      {brand?.id && plan?.notification_center_enabled !== false && <NotificationBell storeId={brand.id} organizationId={scope?.organization?.id ?? undefined} />}
      {brand?.id && plan?.knowledge_base_enabled !== false && <ContextualKnowledgeHelp storeId={brand.id} />}
      {brand?.id && <ReportProblemButton storeId={brand.id} />}
      {(role === "owner" || role === "manager" || !role) && <SystemTour />}
    </section>
  </main>;
}
