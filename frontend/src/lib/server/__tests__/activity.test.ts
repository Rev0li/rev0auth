import { describe, it, expect, vi, beforeEach } from 'vitest';

const { set } = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock('../db/index.js', () => ({ db: { update: () => ({ set }) } }));

const { isInteraction, recordActivity } = await import('../activity.js');

describe('dernière activité (AUTH-35)', () => {
    beforeEach(() => { set.mockReset(); set.mockReturnValue({ where: async () => {} }); });

    it('compte les pages et les actions du membre', () => {
        for (const path of ['/home/friend', '/portal', '/japprends/dashboard', '/members/password', '/members/avatar', '/auth/logout'])
            expect(isInteraction('GET', path), path).toBe(true);
    });

    it('ignore ce que le navigateur envoie seul', () => {
        for (const path of ['/auth/ping', '/auth/verify', '/status', '/members/avatar/alice', '/avatars/alice-1'])
            expect(isInteraction('GET', path), path).toBe(false);
    });

    it('tableau partagé : peindre compte, le regarder non', () => {
        expect(isInteraction('POST', '/members/pixels')).toBe(true);
        expect(isInteraction('GET', '/members/pixels')).toBe(false);
    });

    it('écrit au plus une fois par minute et par membre', async () => {
        const t = 1_800_000_000_000;
        await recordActivity('u1', new Date(t));
        await recordActivity('u1', new Date(t + 59_000));
        await recordActivity('u2', new Date(t + 59_000));
        await recordActivity('u1', new Date(t + 60_000));
        expect(set.mock.calls.map(([v]) => v.lastActiveAt.getTime() - t)).toEqual([0, 59_000, 60_000]);
    });

    it('une erreur de base ne casse pas la page, et on réessaie', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        set.mockImplementationOnce(() => { throw new Error('base coupée'); });
        const at = new Date(1_900_000_000_000);
        await expect(recordActivity('u3', at)).resolves.toBeUndefined();
        await recordActivity('u3', at);
        expect(set).toHaveBeenCalledTimes(2);
    });
});
