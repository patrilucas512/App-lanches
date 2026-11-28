-- Assinatura do MasterApp no fim do teste: cartão que renova sozinho (Mercado Pago /preapproval) ou
-- pagamento do período (Pix/débito pelo Checkout).
-- 1) saas_checkout_sessions.payment_method separa as duas formas (o aviso do Mercado Pago trata cada uma).
-- 2) Cartão autorizado durante o teste recebe grace_ends_at (fim do teste + 3 dias): o teste não expira
--    enquanto a 1ª cobrança, marcada para o fim do teste, não chega. lib/plan-reading.ts segue a mesma regra.

alter table public.saas_checkout_sessions
  add column if not exists payment_method text not null default 'one_time';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saas_checkout_sessions_payment_method_check') then
    alter table public.saas_checkout_sessions
      add constraint saas_checkout_sessions_payment_method_check check (payment_method in ('one_time','recurring_card'));
  end if;
end $$;

create or replace function private.expire_due_trials()
returns integer language plpgsql security definer set search_path = '' as $$
declare affected integer;
begin
  update public.subscriptions s set status = 'expired'
  from public.plans p
  where p.id = s.plan_id and p.is_public
    and s.status = 'trialing' and s.trial_ends_at is not null and s.trial_ends_at <= now()
    and (s.grace_ends_at is null or s.grace_ends_at <= now());
  get diagnostics affected = row_count;
  return affected;
end $$;

revoke all on function private.expire_due_trials() from public, anon, authenticated;
