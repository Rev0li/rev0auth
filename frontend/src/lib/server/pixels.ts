import { eq, inArray, sql } from 'drizzle-orm';
import { db } from './db/index.js';
import { pixels } from './db/schema.js';
import { ba_users } from './db/auth-schema.js';
import { WIDTH, HEIGHT, type Board, type Stroke } from '$lib/pixels.js';

export async function readBoard(): Promise<Board> {
    const rows = await db
        .select({ cell: pixels.cell, color: pixels.color, author: ba_users.name })
        .from(pixels)
        .leftJoin(ba_users, eq(pixels.userId, ba_users.id));
    const board: Board = { colors: Array(WIDTH * HEIGHT).fill(0), by: Array(WIDTH * HEIGHT).fill(-1), authors: [] };
    const index = new Map<string, number>();
    for (const { cell, color, author } of rows) {
        board.colors[cell] = color;
        if (author === null) continue; // compte supprimé : son dessin reste, sans nom
        if (!index.has(author)) index.set(author, board.authors.push(author) - 1);
        board.by[cell] = index.get(author)!;
    }
    return board;
}

// Couleur 0 = gomme : une case vide n'a pas de ligne
export async function paint(userId: string, { color, cells }: Stroke): Promise<void> {
    if (color === 0) {
        await db.delete(pixels).where(inArray(pixels.cell, cells));
        return;
    }
    await db.insert(pixels)
        .values(cells.map((cell) => ({ cell, color, userId })))
        .onConflictDoUpdate({
            target: pixels.cell,
            set: { color: sql`excluded.color`, userId: sql`excluded.user_id`, paintedAt: sql`now()` },
        });
}
