-- Nomes de venda dos planos públicos (os códigos continuam os mesmos: basico, profissional, profissional-senior).
update public.plans set name = 'Balcão', description = 'Para começar a vender pelo link, no balcão e no delivery.' where code = 'basico';
update public.plans set name = 'Delivery Pro', description = 'Para quem quer mais pedidos, com WhatsApp, maquininha e equipe.' where code = 'profissional';
update public.plans set name = 'Casa Cheia', description = 'Tudo liberado, com atendente de IA vendendo a qualquer hora.' where code = 'profissional-senior';
