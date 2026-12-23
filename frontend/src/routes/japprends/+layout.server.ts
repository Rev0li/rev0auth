import type { LayoutServerLoad } from './$types.js';
import { portalUrl } from '$lib/server/console-host.js';
import { songsurfBaseUrl } from '$lib/server/songsurf.js';
import { countOpenRequests } from '$lib/server/requests.js';
import { getAvatarFilename } from '$lib/server/users.js';

// Cadre de la console (barre + onglets), seulement une fois la clé validée :
// la page d'entrée (/japprends/login) reste nue. Chaque page garde son propre
// contrôle d'accès ; ce layout ne fait que l'habillage.
export const load: LayoutServerLoad = async ({ locals }) => ({
    shell: locals.adminSession
        ? {
            pseudo: locals.adminSession.pseudo,
            songsurfUrl: songsurfBaseUrl() || null,
            openRequests: await countOpenRequests(),
            avatarFilename: locals.memberSession ? await getAvatarFilename(locals.memberSession.userId) : null,
            avatarUrl: portalUrl(`/members/avatar/${encodeURIComponent(locals.adminSession.pseudo)}`),
        }
        : null,
});
