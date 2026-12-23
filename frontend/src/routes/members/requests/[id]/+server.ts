import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { removeOwnRequest } from '$lib/server/requests.js';

export const DELETE: RequestHandler = async ({ params, locals }) => {
    if (!locals.memberSession) throw error(401, 'Non autorisé.');
    const id = Number(params.id);
    if (!Number.isSafeInteger(id)) return json({ ok: false }, { status: 400 });
    await removeOwnRequest(locals.memberSession.userId, id);
    return json({ ok: true });
};
