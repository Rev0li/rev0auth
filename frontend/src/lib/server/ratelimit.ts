// Limiteur d'échecs en mémoire, par clé (l'IP, ou `signup:<IP>`). Repart de
// zéro au redémarrage. 5 échecs en moins de 15 min → bloqué 15 min, puis le
// compteur repart de zéro.
const MAX_ATTEMPTS = 5;
const WINDOW_MS    = 15 * 60 * 1000;
const PURGE_ABOVE  = 1000; // entrées gardées avant de jeter les périmées

interface Entry { count: number; expiresAt: number; }
const store = new Map<string, Entry>();

function current(key: string): Entry | undefined {
    const entry = store.get(key);
    return entry && Date.now() < entry.expiresAt ? entry : undefined;
}

export function checkRateLimit(key: string): { blocked: boolean } {
    return { blocked: (current(key)?.count ?? 0) >= MAX_ATTEMPTS };
}

export function recordFailure(key: string): void {
    const now = Date.now();
    if (store.size > PURGE_ABOVE) {
        for (const [k, e] of store) if (now >= e.expiresAt) store.delete(k);
    }
    // Chaque échec relance les 15 min : le blocage part du dernier
    store.set(key, { count: (current(key)?.count ?? 0) + 1, expiresAt: now + WINDOW_MS });
}

export function clearAttempts(key: string): void {
    store.delete(key);
}

export function getIp(request: Request): string {
    return (
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
        request.headers.get('x-real-ip') ??
        'unknown'
    );
}
