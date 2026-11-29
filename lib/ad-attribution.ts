// De onde veio quem se cadastra (anúncio do Meta, Google, indicação...).
// A visita guarda as UTMs e o fbclid no navegador; o cadastro manda isso em user_metadata.acquisition
// e public.create_establishment grava em organizations.acquisition_attribution.

export const ATTRIBUTION_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;
type AttributionKey = (typeof ATTRIBUTION_KEYS)[number];
export type Touch = Partial<Record<AttributionKey, string>> & { landing?: string; at?: string };
export type Attribution = { first_touch: Touch; last_touch: Touch };

const STORAGE_KEY = "masterapp_attribution";
const MAX_AGE_DAYS = 90;

// Só cria um "toque" quando a URL traz alguma UTM ou fbclid; visita direta não apaga a origem anterior.
export function touchFromSearch(search: string, path = "", now = new Date()): Touch | null {
  const params = new URLSearchParams(search);
  const touch: Touch = {};
  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key)?.trim();
    if (value) touch[key] = value.slice(0, 160);
  }
  if (!Object.keys(touch).length) return null;
  if (path) touch.landing = path.slice(0, 160);
  touch.at = now.toISOString();
  return touch;
}

function fresh(touch: Touch | undefined, now: Date) {
  if (!touch?.at) return false;
  return now.getTime() - Date.parse(touch.at) < MAX_AGE_DAYS * 86_400_000;
}

// Primeiro toque fica (enquanto tiver menos de 90 dias); o último é sempre o mais recente.
export function mergeAttribution(stored: Attribution | null, incoming: Touch | null, now = new Date()): Attribution | null {
  const first = fresh(stored?.first_touch, now) ? stored!.first_touch : null;
  const last = fresh(stored?.last_touch, now) ? stored!.last_touch : null;
  if (!incoming) return first ? { first_touch: first, last_touch: last ?? first } : null;
  return { first_touch: first ?? incoming, last_touch: incoming };
}

export function readAttribution(): Attribution | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    return mergeAttribution(parsed, null);
  } catch {
    return null;
  }
}

export function rememberVisit() {
  try {
    const incoming = touchFromSearch(window.location.search, window.location.pathname);
    const merged = mergeAttribution(readAttribution(), incoming);
    if (merged) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Navegador sem localStorage (modo privado antigo): segue sem origem.
  }
}
