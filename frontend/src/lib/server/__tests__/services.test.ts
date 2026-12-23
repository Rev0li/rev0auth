import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../db/index.js', () => ({ db: {} }));
vi.mock('../auth-v2.js', () => ({ cookieDomain: undefined }));
const { openFailures, jellyfinHistory } = await import('../services.js');

const event = (eventType: string, title: string, eventTs: number, detail = '{}', pseudo = 'alice') =>
    ({ eventType, title, eventTs, detail, pseudo, artist: 'Lemaitre' });

describe('accueil de la console : échecs SongSurf (AUTH-40)', () => {
    it('garde un échec, avec sa raison', () => {
        expect(openFailures([event('download_failed', 'Fiction', 10, '{"error":"Vidéo privée"}')])).toEqual([
            { service: 'SongSurf', what: 'Fiction, Lemaitre', why: 'Vidéo privée', who: 'alice', at: 10 },
        ]);
    });

    it('oublie un échec réussi ensuite, pas l’inverse', () => {
        expect(openFailures([event('download_success', 'A', 20), event('download_failed', 'A', 10)])).toEqual([]);
        expect(openFailures([event('download_failed', 'A', 20), event('download_success', 'A', 10)])).toHaveLength(1);
        expect(openFailures([event('download_success', 'A', 20, '{}', 'bob'), event('download_failed', 'A', 10)])).toHaveLength(1);
    });

    it('compte une fois un titre qui échoue plusieurs fois, détail illisible compris', () => {
        const failures = openFailures([event('download_failed', 'A', 20, 'x'), event('download_failed', 'A', 10)]);
        expect(failures.map((f) => [f.at, f.why])).toEqual([[20, '']]);
    });
});

describe('accueil de la console : Jellyfin (AUTH-40)', () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

    it('sans clé : aucun appel, usage inconnu', async () => {
        const fetch = vi.fn();
        vi.stubGlobal('fetch', fetch);
        expect(await jellyfinHistory('')).toEqual({ failures: [] });
        expect(fetch).not.toHaveBeenCalled();
    });

    it('avec clé : dernier membre actif et erreurs, clé en en-tête seulement', async () => {
        const fetch = vi.fn(async (url: string, _init: RequestInit) => Response.json(url.endsWith('/Users')
            ? [{ Name: 'alice', LastActivityDate: '2026-12-20T10:00:00.0000000Z' }, { Name: 'bob', LastActivityDate: '2026-12-22T10:00:00.0000000Z' }, { Name: 'neuf' }]
            : { Items: [
                { Name: 'Échec de connexion', ShortOverview: 'IP', Date: '2026-12-21T10:00:00Z', Severity: 'Error' },
                { Name: 'bob regarde Dune', Date: '2026-12-22T10:00:00Z', Severity: 'Information' },
            ] }));
        vi.stubGlobal('fetch', fetch);
        const r = await jellyfinHistory('cle-de-test');
        expect(r.usage).toEqual({ what: '', who: 'bob', at: Date.parse('2026-12-22T10:00:00Z') / 1000 });
        expect(r.failures.map((f) => f.what)).toEqual(['Échec de connexion']);
        for (const [url, init] of fetch.mock.calls) {
            expect(url).not.toContain('cle-de-test');
            expect(init.headers).toEqual({ Authorization: 'MediaBrowser Token="cle-de-test"' });
        }
    });

    it('clé refusée : la page reste lisible, la clé n’est pas écrite dans le journal', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.stubGlobal('fetch', async () => new Response('', { status: 401 }));
        expect(await jellyfinHistory('cle-de-test')).toEqual({ failures: [] });
        expect(JSON.stringify(log.mock.calls)).not.toContain('cle-de-test');
    });
});
