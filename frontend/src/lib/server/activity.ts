import { eq, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { ba_users } from './db/auth-schema.js';

// Dernière activité d'un membre dans le portail (AUTH-35), gardée en base et
// montrée à l'admin (Console › Membres). Différent de presence.ts, qui dit en
// direct qui est en ligne, services compris, et repart de zéro au déploiement.
//
// Compte : ouvrir une page, faire une action. Ne compte pas ce que le
// navigateur envoie seul : battement d'un onglet ouvert, porte des services
// (SongSurf interroge son serveur en continu), avatars affichés par SongSurf,
// tableau partagé relu toutes les 3 s.
const AUTOMATIC = ['/auth/ping', '/auth/verify', '/status', '/members/avatar/', '/avatars/'];

export function isInteraction(method: string, path: string): boolean {
    if (path === '/members/pixels') return method !== 'GET'; // peindre, pas regarder
    return !AUTOMATIC.some((p) => path.startsWith(p));
}

// Une écriture par minute et par membre au plus
const WRITE_EVERY_MS = 60_000;
const written = new Map<string, number>();

export async function recordActivity(userId: string, at = new Date()): Promise<void> {
    if (at.getTime() - (written.get(userId) ?? 0) < WRITE_EVERY_MS) return;
    written.set(userId, at.getTime());
    try {
        // updated_at inchangé : le compte lui-même n'a pas été modifié
        await db.update(ba_users)
            .set({ lastActiveAt: at, updatedAt: sql`${ba_users.updatedAt}` })
            .where(eq(ba_users.id, userId));
    } catch (e) {
        written.delete(userId);
        console.error('[activity] update failed', e);
    }
}
