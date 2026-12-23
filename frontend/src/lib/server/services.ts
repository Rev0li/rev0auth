import { and, desc, eq, gt } from 'drizzle-orm';
import { db } from './db/index.js';
import { songsurfEvents } from './db/schema.js';
import { songsurfBaseUrl } from './songsurf.js';
import { JELLYFIN_URL, PORTFOLIO_URL } from '$lib/links.js';

// Accueil de la console (AUTH-40) : est-ce que mes projets tournent, quand
// ont-ils servi, qu'est-ce qui a échoué. Vérifié à l'ouverture de la page, à
// leur adresse publique : c'est ce que voient les membres.

export type Failure = { service: string; what: string; why: string; who: string; at: number };
export type Usage = { what: string; who: string; at: number };
export type Service = { name: string; url: string; up: boolean; usage?: Usage | null };

const TIMEOUT_MS = 5000;
const DAY = 86400;
const FAILURES_SINCE = 7 * DAY;

const now = () => Math.floor(Date.now() / 1000);
const get = (url: string, headers?: HeadersInit) => fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });

async function answers(url: string): Promise<boolean> {
    try {
        const r = await get(url);
        await r.body?.cancel();
        return r.ok;
    } catch { return false; }
}

// ── SongSurf ── évènements poussés par le NAS, gardés dans la base du portail
type Event = { eventType: string; eventTs: number; pseudo: string; artist: string; title: string; detail: string };

const label = (e: Event) => [e.title, e.artist].filter(Boolean).join(', ') || 'Titre inconnu';

function reason(detail: string): string {
    try { return String(JSON.parse(detail)?.error ?? ''); } catch { return ''; }
}

// Un titre réussi ensuite (« Réessayer ») n'est plus un échec ; un titre qui
// échoue plusieurs fois ne compte qu'une fois. `events` : du plus récent au plus ancien.
export function openFailures(events: Event[]): Failure[] {
    const settled = new Set<string>();
    const failures: Failure[] = [];
    for (const e of events) {
        const key = JSON.stringify([e.pseudo, e.artist, e.title]);
        if (settled.has(key)) continue;
        settled.add(key);
        if (e.eventType === 'download_failed') {
            failures.push({ service: 'SongSurf', what: label(e), why: reason(e.detail), who: e.pseudo, at: e.eventTs });
        }
    }
    return failures;
}

async function songsurfHistory(): Promise<{ usage: Usage | null; failures: Failure[] }> {
    const fields = {
        eventType: songsurfEvents.eventType, eventTs: songsurfEvents.eventTs, pseudo: songsurfEvents.pseudo,
        artist: songsurfEvents.artist, title: songsurfEvents.title, detail: songsurfEvents.detail,
    };
    const [[last], recent] = await Promise.all([
        db.select(fields).from(songsurfEvents).where(eq(songsurfEvents.eventType, 'download_success'))
            .orderBy(desc(songsurfEvents.eventTs), desc(songsurfEvents.id)).limit(1),
        db.select(fields).from(songsurfEvents).where(gt(songsurfEvents.eventTs, now() - FAILURES_SINCE))
            .orderBy(desc(songsurfEvents.eventTs), desc(songsurfEvents.id)),
    ]);
    return {
        usage: last ? { what: label(last), who: last.pseudo, at: last.eventTs } : null,
        failures: openFailures(recent.filter((e) => e.eventType.startsWith('download_'))),
    };
}

// ── Jellyfin ── usage et erreurs seulement avec une clé d'API (JELLYFIN_API_KEY,
// créée dans Jellyfin). Elle ne quitte jamais le serveur.
export async function jellyfinHistory(key = (process.env.JELLYFIN_API_KEY ?? '').trim()): Promise<{ usage?: Usage | null; failures: Failure[] }> {
    if (!key) return { failures: [] };
    const read = async (path: string) => {
        const r = await get(new URL(path, JELLYFIN_URL).href, { Authorization: `MediaBrowser Token="${key}"` });
        if (!r.ok) throw new Error(`${path.split('?')[0]} : ${r.status}`);
        return r.json();
    };
    const epoch = (iso: string) => Math.floor(Date.parse(iso) / 1000);
    try {
        const since = new Date((now() - FAILURES_SINCE) * 1000).toISOString();
        const [users, log] = await Promise.all([
            read('Users') as Promise<{ Name: string; LastActivityDate?: string }[]>,
            read(`System/ActivityLog/Entries?limit=500&minDate=${since}`) as Promise<{ Items: { Name: string; ShortOverview?: string; Date: string; Severity: string }[] }>,
        ]);
        const last = users.filter((u) => u.LastActivityDate)
            .map((u) => ({ what: '', who: u.Name, at: epoch(u.LastActivityDate!) }))
            .sort((a, b) => b.at - a.at)[0];
        return {
            usage: last ?? null,
            failures: log.Items.filter((i) => i.Severity === 'Error' || i.Severity === 'Critical')
                .map((i) => ({ service: 'Jellyfin', what: i.Name, why: i.ShortOverview ?? '', who: '', at: epoch(i.Date) })),
        };
    } catch (e) {
        console.error('[services] jellyfin', e instanceof Error ? e.message : e);
        return { failures: [] };
    }
}

export async function checkServices(): Promise<{ services: Service[]; failures: Failure[]; at: number }> {
    const songsurf = songsurfBaseUrl();
    const [songsurfUp, jellyfinUp, portfolioUp, songs, films] = await Promise.all([
        // Seul fichier servi par SongSurf sans passer par la porte (AUTH-31)
        songsurf ? answers(`${songsurf}/manifest.json`) : false,
        answers(new URL('health', JELLYFIN_URL).href),
        answers(PORTFOLIO_URL),
        songsurfHistory().catch((e) => { console.error('[services] songsurf', e); return { usage: undefined, failures: [] }; }),
        jellyfinHistory(),
    ]);
    return {
        services: [
            { name: 'SongSurf', url: songsurf, up: songsurfUp, usage: songs.usage },
            { name: 'Jellyfin', url: JELLYFIN_URL, up: jellyfinUp, usage: films.usage },
            { name: 'Portfolio', url: PORTFOLIO_URL, up: portfolioUp },
        ],
        failures: [...songs.failures, ...films.failures].sort((a, b) => b.at - a.at),
        at: now(),
    };
}
