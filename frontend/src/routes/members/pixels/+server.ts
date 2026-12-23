import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { paint, readBoard } from '$lib/server/pixels.js';
import { parseStroke } from '$lib/pixels.js';

// Tableau partagé (AUTH-37). Relu toutes les 3 s par les pages ouvertes.
export const GET: RequestHandler = async ({ locals }) => {
    if (!locals.memberSession) throw error(401, 'Non autorisé.');
    return json(await readBoard(), { headers: { 'cache-control': 'no-store' } });
};

export const POST: RequestHandler = async ({ request, locals }) => {
    if (!locals.memberSession) throw error(401, 'Non autorisé.');
    const stroke = parseStroke(await request.json().catch(() => null));
    if (!stroke) return json({ ok: false, message: 'Trait invalide.' }, { status: 400 });
    await paint(locals.memberSession.userId, stroke);
    return json(await readBoard());
};
