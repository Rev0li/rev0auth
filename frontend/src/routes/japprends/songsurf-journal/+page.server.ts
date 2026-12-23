import { redirect } from '@sveltejs/kit';
import { desc, inArray } from 'drizzle-orm';
import { db } from '$lib/server/db/index.js';
import { songsurfEvents } from '$lib/server/db/schema.js';
import { presence } from '$lib/server/presence.js';
import type { PageServerLoad } from './$types.js';

// Activité › Journal : qui est en ligne (présence en mémoire), échecs et
// exports ZIP de SongSurf. Les téléchargements réussis sont sur Activité › SongSurf.
const SHOWN = ['download_failed', 'zip_export'];

export const load: PageServerLoad = async ({ locals }) => {
    if (!locals.adminSession) throw redirect(303, '/japprends/login');

    const events = await db.select().from(songsurfEvents)
        .where(inArray(songsurfEvents.eventType, SHOWN))
        .orderBy(desc(songsurfEvents.receivedAt), desc(songsurfEvents.id))
        .limit(200);
    return { events, presence: presence(), now: Math.floor(Date.now() / 1000) };
};
