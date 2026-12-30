import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { deleteUser } from '$lib/server/users.js';

// Suppression de son propre compte : sessions, mot de passe et avatar
// partent en cascade avec ba_users. Refusé à un admin, comme dans la console :
// il reste ainsi toujours un admin. Un autre admin peut le faire, ou lui retirer
// son rôle d'abord.
export const DELETE: RequestHandler = async ({ locals }) => {
    if (!locals.memberSession) throw error(401, 'Non autorisé.');
    if (locals.memberSession.role === 'admin') {
        return json({ ok: false, message: 'Un compte admin ne peut pas se supprimer lui-même.' }, { status: 409 });
    }
    await deleteUser(locals.memberSession.userId);
    return json({ ok: true, message: 'Compte supprime.' });
};
