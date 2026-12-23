import { and, count, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import { db } from './db/index.js';
import { mediaRequests } from './db/schema.js';
import { ba_users } from './db/auth-schema.js';

// Demandes de films et de séries (AUTH-38). Tous les membres voient la liste,
// sans les noms ; l'admin voit qui demande et coche dans la console.

const MAX_OPEN = 20; // par membre
const DONE_SHOWN = 10;

async function rows() {
    const query = () => db
        .select({
            id: mediaRequests.id, title: mediaRequests.title, userId: mediaRequests.userId, author: ba_users.name,
            createdAt: mediaRequests.createdAt, doneAt: mediaRequests.doneAt,
        })
        .from(mediaRequests)
        .leftJoin(ba_users, eq(mediaRequests.userId, ba_users.id));
    const [open, done] = await Promise.all([
        query().where(isNull(mediaRequests.doneAt)).orderBy(desc(mediaRequests.id)),
        query().where(isNotNull(mediaRequests.doneAt)).orderBy(desc(mediaRequests.doneAt)).limit(DONE_SHOWN),
    ]);
    return [...open, ...done];
}

export async function memberRequests(userId: string) {
    return (await rows()).map((r) => ({ id: r.id, title: r.title, done: r.doneAt !== null, mine: r.userId === userId }));
}

export async function adminRequests() {
    return (await rows()).map((r) => ({
        id: r.id, title: r.title, done: r.doneAt !== null, author: r.author,
        createdAt: Math.floor(r.createdAt.getTime() / 1000),
    }));
}

export async function countOpenRequests(): Promise<number> {
    const [row] = await db.select({ n: count() }).from(mediaRequests).where(isNull(mediaRequests.doneAt));
    return row.n;
}

export async function addRequest(userId: string, title: string): Promise<'added' | 'duplicate' | 'full'> {
    const [mine] = await db.select({ n: count() }).from(mediaRequests)
        .where(and(eq(mediaRequests.userId, userId), isNull(mediaRequests.doneAt)));
    if (mine.n >= MAX_OPEN) return 'full';
    // Même titre déjà en attente : index unique media_requests_open_title_idx
    const added = await db.insert(mediaRequests).values({ title, userId }).onConflictDoNothing().returning({ id: mediaRequests.id });
    return added.length ? 'added' : 'duplicate';
}

// Un membre ne retire que sa demande, tant qu'elle n'est pas traitée
export async function removeOwnRequest(userId: string, id: number): Promise<void> {
    await db.delete(mediaRequests)
        .where(and(eq(mediaRequests.id, id), eq(mediaRequests.userId, userId), isNull(mediaRequests.doneAt)));
}

export async function completeRequest(id: number): Promise<string | null> {
    const [row] = await db.update(mediaRequests).set({ doneAt: new Date() })
        .where(and(eq(mediaRequests.id, id), isNull(mediaRequests.doneAt))).returning({ title: mediaRequests.title });
    return row?.title ?? null;
}

export async function deleteRequest(id: number): Promise<string | null> {
    const [row] = await db.delete(mediaRequests).where(eq(mediaRequests.id, id)).returning({ title: mediaRequests.title });
    return row?.title ?? null;
}
