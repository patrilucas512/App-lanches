-- Vencimento dos períodos pagos do MasterApp (etapa 3 da contratação pela landing).
-- De hora em hora:
-- 1) Aviso de renovação 5 dias antes do fim do período, para quem paga com Pix/débito (o cartão renova sozinho).
-- 2) Período vencido sem pagamento: 'active' vira 'past_due' com 3 dias de tolerância (painel segue aberto,
--    com aviso). Quem cancelou a assinatura no cartão vence direto, sem tolerância.
-- 3) Tolerância acabou sem pagamento: 'past_due' vira 'expired' e o painel fecha até pagar
--    (lib/plan-reading.ts isBillingBlocked). Qualquer pagamento aprovado volta para 'active'.
-- O Piloto (plano não público) fica de fora, como no teste grátis.

create or replace function private.expire_due_paid_periods()
returns integer language plpgsql security definer set search_path = '' as $$
declare affected integer := 0; changed integer;
begin
  insert into public.saas_billing_notifications(organization_id, event_type, channel, status, payload, sent_at)
  select s.organization_id, 'renewal_due', 'in_app', 'sent',
    jsonb_build_object('subscription_id', s.id, 'period_end', s.current_period_end, 'billing_cycle', s.billing_cycle), now()
  from public.subscriptions s join public.plans p on p.id = s.plan_id
  where p.is_public and s.status = 'active' and s.organization_id is not null
    and s.current_period_end between now() and now() + interval '5 days'
    and coalesce(s.metadata->>'recurring_card_status', '') <> 'authorized'
    and not exists (select 1 from public.saas_billing_notifications n
      where n.organization_id = s.organization_id and n.event_type = 'renewal_due'
        and n.payload->>'subscription_id' = s.id::text and n.payload->>'period_end' = to_jsonb(s.current_period_end)#>>'{}');

  update public.subscriptions s set status = 'expired', grace_ends_at = null
  from public.plans p
  where p.id = s.plan_id and p.is_public and s.status = 'active' and s.cancel_at_period_end
    and s.current_period_end is not null and s.current_period_end <= now();
  get diagnostics changed = row_count; affected := affected + changed;

  update public.subscriptions s set status = 'past_due', grace_ends_at = coalesce(s.grace_ends_at, s.current_period_end + interval '3 days')
  from public.plans p
  where p.id = s.plan_id and p.is_public and s.status = 'active'
    and s.current_period_end is not null and s.current_period_end <= now();
  get diagnostics changed = row_count; affected := affected + changed;

  update public.subscriptions s set status = 'expired'
  from public.plans p
  where p.id = s.plan_id and p.is_public and s.status = 'past_due'
    and (s.grace_ends_at is null or s.grace_ends_at <= now());
  get diagnostics changed = row_count; affected := affected + changed;
  return affected;
end $$;

revoke all on function private.expire_due_paid_periods() from public, anon, authenticated;

do $$
declare existing_job bigint;
begin
  select jobid into existing_job from cron.job where jobname = 'masterapp-expire-paid-periods';
  if existing_job is not null then perform cron.unschedule(existing_job); end if;
  perform cron.schedule('masterapp-expire-paid-periods', '17 * * * *', 'select private.expire_due_paid_periods()');
end $$;
