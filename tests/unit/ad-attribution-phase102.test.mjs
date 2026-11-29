import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mergeAttribution, touchFromSearch } from "../../lib/ad-attribution.ts";

// Origem do cadastro: UTM/fbclid da visita → user_metadata.acquisition → organizations.acquisition_attribution.
const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const now = new Date("2026-11-29T12:00:00Z");

test("lê UTM e fbclid da URL e ignora visita sem origem", () => {
  const touch = touchFromSearch("?utm_source=meta&utm_medium=paid&utm_content=B-sem-taxa&fbclid=IwAR1&x=1", "/", now);
  assert.deepEqual(touch, { utm_source: "meta", utm_medium: "paid", utm_content: "B-sem-taxa", fbclid: "IwAR1", landing: "/", at: now.toISOString() });
  assert.equal(touchFromSearch("?plano=basico", "/cadastro", now), null);
  assert.equal(touchFromSearch(`?utm_source=${"a".repeat(400)}`, "/", now)?.utm_source.length, 160);
});

test("primeiro toque fica, último é o mais recente, e tudo expira em 90 dias", () => {
  const first = touchFromSearch("?utm_source=meta&utm_content=A", "/", new Date("2026-11-20T00:00:00Z"));
  const second = touchFromSearch("?utm_source=google", "/", now);
  const once = mergeAttribution(null, first, now);
  assert.deepEqual(once, { first_touch: first, last_touch: first });
  const twice = mergeAttribution(once, second, now);
  assert.equal(twice.first_touch.utm_source, "meta");
  assert.equal(twice.last_touch.utm_source, "google");
  // Visita direta depois não apaga a origem.
  assert.deepEqual(mergeAttribution(twice, null, now), twice);
  // Mais de 90 dias depois, a origem antiga some.
  assert.equal(mergeAttribution(twice, null, new Date("2027-06-01T00:00:00Z")), null);
});

test("cadastro manda a origem, Pixel só nas páginas de venda e banco grava limpo", () => {
  const form = read("components/auth-form.tsx");
  assert.match(form, /acquisition/);
  assert.match(form, /trackMeta\("CompleteRegistration"\)/);
  assert.match(read("components/onboarding-form.tsx"), /trackMeta\("StartTrial"/);
  for (const page of ["app/page.tsx", "app/cadastro/page.tsx", "app/onboarding/page.tsx"]) assert.match(read(page), /<SiteTracking \/>/);
  // O cardápio das lojas e o painel não carregam o Pixel do MasterApp.
  assert.doesNotMatch(read("app/layout.tsx"), /SiteTracking|fbevents/);
  const tracking = read("components/site-tracking.tsx");
  assert.match(tracking, /NEXT_PUBLIC_META_PIXEL_ID/);
  assert.match(tracking, /if \(!PIXEL_ID\) return null/);
  const sql = read("supabase/migrations/20261129180000_signup_acquisition.sql");
  assert.match(sql, /clean_acquisition_touch/);
  assert.match(sql, /acquisition_attribution/);
  assert.match(sql, /revoke execute on function public\.clean_acquisition_touch/);
});
