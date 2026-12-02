// Regras de transferência para humano que a loja liga em Atendente IA (handoff_rules).
// Os radicais ("péssim", "atras", "demor", "falh", "irritad") não podem exigir fim de palavra logo depois,
// senão "péssimo", "atrasou", "demorando", "falhou" e "irritado" nunca disparam a regra.
const checks: Array<[string, RegExp]> = [
  ["customer_requests_human", /\b(atendente|humano|pessoa|gerente)\b/i],
  ["complaint", /\b(reclama|péssim|pessim|horrível|horrivel)/i],
  ["refund", /\b(reembolso|estorno|devolver.*dinheiro)/i],
  ["payment_problem", /\b(pagamento.*(erro|falh|problema)|cobrança.*indevida)/i],
  ["late_order", /\b(pedido.*(atras|demor)|não chegou|nao chegou)/i],
  ["wrong_order", /\b(pedido.*errado|veio errado|faltou item)/i],
  ["irritated", /\b(absurdo|raiva|irritad|processo vocês|procon)/i],
];

export function configuredHandoff(text: string, rules: Record<string, boolean>) {
  return checks.some(([key, pattern]) => rules[key] && pattern.test(text));
}
