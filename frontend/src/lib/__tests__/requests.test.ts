import { describe, it, expect } from 'vitest';
import { MAX_TITLE, cleanTitle } from '../requests.js';

describe('demandes de films et de séries (AUTH-38)', () => {
    it('nettoie le titre', () => {
        expect(cleanTitle('  Dune \n  (2021)\u0000 ')).toBe('Dune (2021)');
        expect(cleanTitle('千と千尋の神隠し')).toBe('千と千尋の神隠し');
        expect(cleanTitle('a'.repeat(MAX_TITLE))).toHaveLength(MAX_TITLE);
    });

    it('refuse ce qui n’est pas un titre', () => {
        for (const v of [undefined, null, 12, {}, '', '   ', 'a', 'a'.repeat(MAX_TITLE + 1)]) expect(cleanTitle(v)).toBeNull();
    });
});
