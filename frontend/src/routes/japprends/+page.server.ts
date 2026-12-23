import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types.js';
import { checkServices } from '$lib/server/services.js';

export const load: PageServerLoad = async ({ locals }) => {
    if (!locals.adminSession) throw redirect(302, '/japprends/login');
    // Pas attendu : la page s'ouvre tout de suite, même si un service traîne à répondre
    return { state: checkServices() };
};
