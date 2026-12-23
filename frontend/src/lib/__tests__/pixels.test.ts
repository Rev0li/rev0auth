import { describe, it, expect } from 'vitest';
import { WIDTH, HEIGHT, MAX_STROKE, PALETTE, line, parseStroke } from '../pixels.js';

describe('tableau partagé (AUTH-37)', () => {
    it('accepte un trait, trié et sans doublon', () => {
        expect(parseStroke({ color: 3, cells: [5, 1, 5] })).toEqual({ color: 3, cells: [1, 5] });
        expect(parseStroke({ color: 0, cells: [WIDTH * HEIGHT - 1] })).not.toBeNull();
    });

    it('refuse une couleur, une case ou une taille hors limites', () => {
        for (const body of [
            null, 'x', {}, { color: 1 }, { color: 1, cells: [] }, { color: PALETTE.length, cells: [0] },
            { color: -1, cells: [0] }, { color: '1', cells: [0] }, { color: 1, cells: [WIDTH * HEIGHT] },
            { color: 1, cells: [-1] }, { color: 1, cells: [0.5] }, { color: 1, cells: ['0'] },
            { color: 1, cells: Array.from({ length: MAX_STROKE + 1 }, (_, i) => i) },
        ]) expect(parseStroke(body), JSON.stringify(body)?.slice(0, 40)).toBeNull();
    });

    it('relie deux points sans trou', () => {
        expect(line(0, 0)).toEqual([0]);
        expect(line(0, 3)).toEqual([0, 1, 2, 3]);
        expect(line(2 * WIDTH + 2, 0)).toEqual([2 * WIDTH + 2, WIDTH + 1, 0]);
        const cells = line(0, 5 * WIDTH + 20);
        expect(cells[0]).toBe(0);
        expect(cells.at(-1)).toBe(5 * WIDTH + 20);
        for (let i = 1; i < cells.length; i++) {
            expect(Math.abs(cells[i] % WIDTH - cells[i - 1] % WIDTH)).toBeLessThanOrEqual(1);
            expect(Math.abs(Math.floor(cells[i] / WIDTH) - Math.floor(cells[i - 1] / WIDTH))).toBeLessThanOrEqual(1);
        }
    });
});
