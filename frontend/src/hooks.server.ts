import type { Handle } from '@sveltejs/kit';
import { auth } from '$lib/server/auth-v2.js';
import { migrateDb } from '$lib/server/db/index.js';
import { isSessionElevated } from '$lib/server/admin-passkey.js';
import { gateRequest, isConsoleHost, isConsolePath, isMemberSpacePath } from '$lib/server/console-host.js';
import { isService } from '$lib/server/forward-auth.js';
import { touch } from '$lib/server/presence.js';
import { isInteraction, recordActivity } from '$lib/server/activity.js';

await migrateDb();

// Où est le membre (présence, Activité › Journal) : service passé par la
// porte (Caddy appelle /auth/verify avant chaque requête), console, ou portail.
function placeOf(url: URL, host: string | null, referer: string | null): string {
    if (url.pathname === '/auth/verify') {
        const service = url.searchParams.get('service');
        return isService(service) ? service : 'service';
    }
    // Battement de présence : compte pour la page qui l'envoie (même site,
    // donc Referer complet). L'espace membre est aussi servi sous le nom de
    // la console (AUTH-29) : c'est le chemin qui tranche, pas le nom.
    let path = url.pathname;
    if (path === '/auth/ping' && referer) {
        try { path = new URL(referer).pathname; } catch { /* Referer illisible : on garde /auth/ping */ }
    }
    return isConsolePath(path) || (isConsoleHost(host) && !isMemberSpacePath(path))
        ? 'console' : 'portail';
}

export const handle: Handle = async ({ event, resolve }) => {
    // Console sous son propre nom (AUTH-11) : invisible depuis le portail public
    const gate = gateRequest(event.request.headers.get('host'), event.url.pathname, event.url.search);
    if (gate.kind === 'not-found') return new Response('Not Found', { status: 404 });
    if (gate.kind === 'redirect') return new Response(null, { status: 302, headers: { location: gate.location } });

    event.locals.adminSession  = null;
    event.locals.memberSession = null;

    // Membre : session BetterAuth (ba_sessions + ba_users, champs métier
    // compris). Identité = user.id ; pseudo affiché = user.name, fixé côté
    // serveur (aucune route ne permet au client de le modifier). Seul un
    // compte actif ouvre une session membre.
    // Console admin : rôle admin + clé de sécurité validée dans cette même
    // session BetterAuth (cf. admin-passkey.ts).
    // Le test sur le header évite une requête DB quand aucun cookie BetterAuth
    // n'est présent (couvre aussi le préfixe __Secure- en prod).
    const cookieHeader = event.request.headers.get('cookie') ?? '';
    if (cookieHeader.includes('better-auth.session_token')) {
        const baSession = await auth.api.getSession({ headers: event.request.headers });
        if (baSession?.user.active) {
            const { user, session } = baSession;
            event.locals.memberSession = {
                pseudo:    user.name,
                role:      user.role,
                userId:    user.id,
                sessionId: session.id,
            };
            if (user.role === 'admin' && await isSessionElevated(session.id)) {
                event.locals.adminSession = { pseudo: user.name };
            }
            touch(user.id, user.name, user.role, placeOf(event.url, event.request.headers.get('host'), event.request.headers.get('referer')));
            // Sans attendre : la page ne dépend pas de cette écriture
            if (isInteraction(event.request.method, event.url.pathname)) void recordActivity(user.id);
        }
    }

    return resolve(event);
};
