// Demandes de films et de séries (AUTH-38) : règle commune au navigateur et au serveur.
export const MAX_TITLE = 120;

export function cleanTitle(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const title = value.replace(/[\s\p{C}]+/gu, ' ').trim();
    return title.length >= 2 && title.length <= MAX_TITLE ? title : null;
}
