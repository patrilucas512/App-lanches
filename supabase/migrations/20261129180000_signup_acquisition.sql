-- Origem do cadastro (anúncio do Meta, Google, indicação...).
-- A landing guarda as UTMs e o fbclid da visita (lib/ad-attribution.ts) e o cadastro manda em
-- auth.users.raw_user_meta_data.acquisition = { first_touch: {...}, last_touch: {...} }.
-- public.create_establishment passa a gravar isso, limpo, em organizations.acquisition_attribution
-- (mesmo formato do CRM de vendas e do revenue-ops). O resto da função não muda.

create or replace function public.clean_acquisition_touch(touch jsonb)
 returns jsonb
 language sql
 immutable
 set search_path to ''
as $function$
  select coalesce(jsonb_object_agg(key, left(value #>> '{}', 160)), '{}'::jsonb)
  from jsonb_each(case when jsonb_typeof(touch) = 'object' then touch else '{}'::jsonb end)
  where key in ('utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','landing','at')
    and jsonb_typeof(value) = 'string'
$function$;

revoke execute on function public.clean_acquisition_touch(jsonb) from public, anon, authenticated;

create or replace function public.create_establishment(establishment_name text, requested_slug text default null::text)
 returns uuid
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  current_user_id uuid := (select auth.uid());
  current_email text;
  requested_tier text;
  requested_cycle text;
  acquisition jsonb;
  first_touch jsonb;
  last_touch jsonb;
  new_id uuid;
  new_organization_id uuid;
  new_subscription_id uuid;
  base_slug text;
  final_slug text;
  organization_slug text;
  selected_plan uuid;
  selected_cycle text;
  paid_checkout public.saas_checkout_sessions%rowtype;
begin
  if current_user_id is null then raise exception 'authentication required'; end if;
  if exists (select 1 from public.establishment_members where user_id=current_user_id and role='owner') then raise exception 'an owner establishment already exists'; end if;
  if char_length(trim(establishment_name))<2 then raise exception 'invalid establishment name'; end if;
  select lower(email), lower(trim(raw_user_meta_data->>'requested_plan')), lower(trim(raw_user_meta_data->>'requested_cycle')), raw_user_meta_data->'acquisition'
    into current_email, requested_tier, requested_cycle, acquisition
  from auth.users where id=current_user_id;

  select * into paid_checkout from public.saas_checkout_sessions
  where status='approved' and establishment_id is null and lower(customer_email)=current_email
  order by approved_at desc nulls last,created_at desc limit 1 for update skip locked;

  if paid_checkout.id is not null then
    selected_plan:=paid_checkout.plan_id;
    selected_cycle:=coalesce(paid_checkout.billing_cycle,'monthly');
  else
    -- Plano pedido na landing, reconhecido pela ordem de preço entre os planos públicos (como lib/plan-tiers.ts).
    if requested_tier in ('basico','profissional','senior') then
      select id into selected_plan from (
        select id, row_number() over (order by monthly_price_cents, sort_order, created_at) as rk, count(*) over () as total
        from public.plans where active and is_public
      ) ranked
      where rk = case requested_tier when 'basico' then 1 when 'profissional' then least(2,total) else total end;
    end if;
    if selected_plan is null then
      select id into selected_plan from public.plans where active and is_public order by monthly_price_cents desc,sort_order,created_at limit 1;
    end if;
    selected_cycle:=case when requested_cycle='annual' then 'annual' else 'monthly' end;
  end if;
  if selected_plan is null then raise exception 'no active SaaS plan configured'; end if;

  base_slug:=public.normalize_menu_slug(coalesce(nullif(requested_slug,''),establishment_name));
  if base_slug='' then base_slug:='minha-loja'; end if;
  final_slug:=base_slug;
  while exists(select 1 from public.establishments where slug=final_slug) or exists(select 1 from public.establishment_slug_history where slug=final_slug) or final_slug = any(array['admin','api','app','ajuda','assinar','auth','blog','cadastro','caixa','cardapio','conta','cozinha','demo','garcom','help','home','login','loja','mail','masterapp','motoboy','onboarding','painel','planos','privacidade','status','superadmin','suporte','termos','www']) loop
    final_slug:=base_slug||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
  end loop;
  organization_slug:=final_slug;
  while exists(select 1 from public.organizations where slug=organization_slug) loop
    organization_slug:=final_slug||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,6);
  end loop;

  first_touch:=public.clean_acquisition_touch(acquisition->'first_touch');
  last_touch:=public.clean_acquisition_touch(acquisition->'last_touch');
  insert into public.organizations(name,slug,created_by,acquisition_attribution)
  values(trim(establishment_name),organization_slug,current_user_id,
    case when first_touch='{}'::jsonb and last_touch='{}'::jsonb then '{}'::jsonb
      else jsonb_build_object('first_touch',first_touch,'last_touch',last_touch) end)
  returning id into new_organization_id;
  insert into public.establishments(name,slug,email,organization_id) values(trim(establishment_name),final_slug,current_email,new_organization_id) returning id into new_id;
  update public.organizations set billing_establishment_id=new_id where id=new_organization_id;
  insert into public.organization_members(organization_id,user_id,role,all_stores,active) values(new_organization_id,current_user_id,'owner',true,true);
  insert into public.establishment_members(establishment_id,user_id,role) values(new_id,current_user_id,'owner');
  insert into public.establishment_settings(establishment_id) values(new_id);
  insert into public.subscriptions(establishment_id,organization_id,plan_id,status,billing_cycle,trial_ends_at,current_period_start,current_period_end)
  values(new_id,new_organization_id,selected_plan,case when paid_checkout.id is null then 'trialing'::public.subscription_status else 'active'::public.subscription_status end,
    selected_cycle,case when paid_checkout.id is null then now()+interval '15 days' end,
    case when paid_checkout.id is not null then now() end,
    case when paid_checkout.billing_cycle='annual' then now()+interval '1 year' when paid_checkout.id is not null then now()+interval '1 month' end)
  returning id into new_subscription_id;
  insert into public.business_hours(establishment_id,weekday,opens_at,closes_at,closed)
  select new_id,day,'18:00'::time,'23:00'::time,day=0 from generate_series(0,6) day;

  if paid_checkout.id is not null then
    update public.saas_checkout_sessions set establishment_id=new_id,subscription_id=new_subscription_id where id=paid_checkout.id;
    insert into public.subscription_invoices(establishment_id,stripe_invoice_id,status,amount_paid_cents,hosted_invoice_url,payment_provider,provider_invoice_id)
    values(new_id,null,'paid',paid_checkout.amount_cents,paid_checkout.checkout_url,paid_checkout.provider,paid_checkout.external_id);
  end if;
  return new_id;
end $function$;
