import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { completeRequest, deleteRequest } from '$lib/server/requests.js';
import { writeAudit } from '$lib/server/audit.js';

// Demandes de films et de séries, côté admin : PUT = ajouté dans Jellyfin, DELETE = retiré
function handler(action: string, apply: (id: number) => Promise<string | null>): RequestHandler {
    return async ({ params, locals }) => {
        if (!locals.adminSession) throw error(401, 'Non autorisé.');
        const id = Number(params.id);
        if (!Number.isSafeInteger(id)) return json({ ok: false }, { status: 400 });
        const title = await apply(id);
        if (title !== null) await writeAudit(action, locals.adminSession.pseudo, title, `demande #${id}`);
        return json({ ok: true });
    };
}

export const PUT = handler('complete_request', completeRequest);
export const DELETE = handler('delete_request', deleteRequest);
