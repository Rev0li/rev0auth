import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types.js';
import { findUserById, getAvatarFilename } from '$lib/server/users.js';
import { memberRequests } from '$lib/server/requests.js';
import { songsurfBaseUrl } from '$lib/server/songsurf.js';
import { consoleEntryUrl } from '$lib/server/console-host.js';

// Espace membre : annonce et demandes de films (AUTH-38) ; le compte est dans la barre (AUTH-36)
export const load: PageServerLoad = async ({ locals, request }) => {
    if (!locals.memberSession) throw redirect(302, '/');
    const userId = locals.memberSession.userId;

    const [user, avatarFilename, requests] = await Promise.all([findUserById(userId), getAvatarFilename(userId), memberRequests(userId)]);
    if (!user) throw redirect(302, '/');

    return {
        user: { pseudo: user.name, role: user.role, avatarFilename },
        requests,
        songsurfUrl: songsurfBaseUrl() || null,
        // Relatif sur le nom de la console (AUTH-29) : même site, transition
        consoleUrl:  consoleEntryUrl(request.headers.get('host')),
    };
};
