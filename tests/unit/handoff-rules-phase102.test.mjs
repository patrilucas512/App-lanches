import test from "node:test";
import assert from "node:assert/strict";
import { configuredHandoff } from "../../lib/ai-attendant/handoff-rules.ts";

const all = { customer_requests_human: true, complaint: true, refund: true, payment_problem: true, late_order: true, wrong_order: true, irritated: true };

test("regras de transferência pegam palavras com o radical seguido de letras", () => {
  for (const [rule, text] of [
    ["complaint", "o lanche estava péssimo"],
    ["complaint", "quero reclamar do pedido"],
    ["complaint", "horrível o atendimento"],
    ["late_order", "meu pedido atrasou demais"],
    ["late_order", "o pedido está demorando"],
    ["payment_problem", "o pagamento falhou"],
    ["irritated", "estou irritado com isso"],
    ["refund", "quero o estorno"],
    ["wrong_order", "meu pedido veio errado"],
    ["customer_requests_human", "quero falar com um atendente"],
  ]) assert.equal(configuredHandoff(text, { [rule]: true }), true, `${rule}: ${text}`);
});

test("regra desligada não transfere e conversa comum não dispara nada", () => {
  assert.equal(configuredHandoff("o lanche estava péssimo", { complaint: false }), false);
  assert.equal(configuredHandoff("quero dois x-bacon e uma coca", all), false);
  assert.equal(configuredHandoff("qual o horário de hoje?", all), false);
});
