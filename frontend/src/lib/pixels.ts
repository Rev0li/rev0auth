// Tableau partagé (AUTH-37) : une grille que tous les membres colorient.
// Règles communes au navigateur et au serveur.

export const WIDTH = 40;
export const HEIGHT = 30;
export const MAX_STROKE = 200; // cases par envoi

// L'indice est enregistré en base : ajouter une couleur à la fin, ne pas réordonner.
export const PALETTE = [
    { name: 'Gomme',     hex: null },
    { name: 'Noir',      hex: '#1C1A1B' },
    { name: 'Blanc',     hex: '#FFFFFF' },
    { name: 'Rouge',     hex: '#E5484D' },
    { name: 'Orange',    hex: '#F58A3C' },
    { name: 'Jaune',     hex: '#FFD23F' },
    { name: 'Vert',      hex: '#3FA65A' },
    { name: 'Turquoise', hex: '#2EE6D6' },
    { name: 'Bleu',      hex: '#3B6FE0' },
    { name: 'Violet',    hex: '#8B5CF6' },
    { name: 'Rose',      hex: '#F58FB0' },
    { name: 'Marron',    hex: '#8A5A3B' },
] as const;

export type Stroke = { color: number; cells: number[] };

// `colors[case]` = indice dans PALETTE, `by[case]` = indice dans `authors` (-1 : personne)
export type Board = { colors: number[]; by: number[]; authors: string[] };

export function parseStroke(body: unknown): Stroke | null {
    const { color, cells } = (body ?? {}) as Record<string, unknown>;
    const within = (v: unknown, max: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max;
    if (!within(color, PALETTE.length)) return null;
    if (!Array.isArray(cells) || cells.length === 0 || cells.length > MAX_STROKE) return null;
    if (!cells.every((c) => within(c, WIDTH * HEIGHT))) return null;
    // Triées : deux traits qui se croisent verrouillent leurs lignes dans le même ordre
    return { color: color as number, cells: [...new Set(cells as number[])].sort((a, b) => a - b) };
}

// Cases entre deux points : un geste rapide saute des cases, le trait reste continu
export function line(from: number, to: number): number[] {
    let [x, y] = [from % WIDTH, Math.floor(from / WIDTH)];
    const [x1, y1] = [to % WIDTH, Math.floor(to / WIDTH)];
    const steps = Math.max(Math.abs(x1 - x), Math.abs(y1 - y));
    const [dx, dy] = steps ? [(x1 - x) / steps, (y1 - y) / steps] : [0, 0];
    const cells: number[] = [];
    for (let i = 0; i <= steps; i++, x += dx, y += dy) cells.push(Math.round(y) * WIDTH + Math.round(x));
    return cells;
}
