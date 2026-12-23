import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { addRequest } from '$lib/server/requests.js';
import { cleanTitle } from '$lib/requests.js';

const REFUSED = {
    duplicate: 'C’est déjà dans la liste.',
    full: 'Tu as déjà beaucoup de demandes en attente.',
};

export const POST: RequestHandler = async ({ request, locals }) => {
    if (!locals.memberSession) throw error(401, 'Non autorisé.');
    const title = cleanTitle((await request.json().catch(() => null))?.title);
    if (!title) return json({ ok: false, message: 'Écris le titre du film ou de la série.' }, { status: 400 });
    const result = await addRequest(locals.memberSession.userId, title);
    if (result !== 'added') return json({ ok: false, message: REFUSED[result] }, { status: 409 });
    return json({ ok: true });
};
