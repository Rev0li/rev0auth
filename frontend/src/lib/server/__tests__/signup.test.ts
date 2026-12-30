import { describe, it, expect, vi, beforeEach } from 'vitest';

// Sans invitation valable, /signup ne calcule rien de coûteux, ne dit pas si un
// pseudo existe, et bloque l'adresse après 5 essais.

const m = vi.hoisted(() => ({
    invites: [] as { id: number }[],
    hash: vi.fn(async () => 'hash'),
    avatar: vi.fn(async () => null),
    find: vi.fn(async () => null as unknown),
    transaction: vi.fn(async () => 'created'),
}));
vi.mock('$lib/server/db/index.js', () => ({
    db: {
        select: () => ({ from: () => ({ where: () => ({ limit: async () => m.invites }) }) }),
        transaction: m.transaction,
    },
}));
vi.mock('$lib/server/auth.js', () => ({ hashPassword: m.hash }));
vi.mock('$lib/server/dicebear.js', () => ({ fetchAvatarSvg: m.avatar, SEED_RE: /^\w+$/ }));
vi.mock('$lib/server/users.js', () => ({
    findUserByPseudo: m.find, createUser: vi.fn(), setAvatar: vi.fn(), PSEUDO_RE: /^[a-zA-Z0-9_-]{3,20}$/,
}));

const { POST } = await import('../../../routes/signup/+server.js');
const { clearAttempts, checkRateLimit } = await import('../ratelimit.js');

const VALID = { pseudo: 'Alice', password: 'motdepasse', invite_code: 'abc', avatar_seed: 'alice' };
function signup(body: unknown) {
    return POST({
        request: new Request('http://x/signup', {
            method: 'POST', headers: { 'x-forwarded-for': '10.0.0.9' },
            body: typeof body === 'string' ? body : JSON.stringify(body),
        }),
    } as never) as Promise<Response>;
}

beforeEach(() => { vi.clearAllMocks(); m.invites = []; clearAttempts('signup:10.0.0.9'); });

describe('inscription', () => {
    it('refuse une invitation inconnue avant tout travail coûteux', async () => {
        expect((await signup(VALID)).status).toBe(403);
        for (const f of [m.hash, m.avatar, m.find, m.transaction]) expect(f).not.toHaveBeenCalled();
    });

    it('bloque après 5 invitations refusées, sans bloquer la connexion', async () => {
        for (let i = 0; i < 5; i++) expect((await signup(VALID)).status).toBe(403);
        expect((await signup(VALID)).status).toBe(429);
        expect(checkRateLimit('10.0.0.9').blocked).toBe(false);
    });

    it('crée le compte avec une invitation valable', async () => {
        m.invites = [{ id: 1 }];
        expect((await signup(VALID)).status).toBe(200);
        expect(m.hash).toHaveBeenCalledOnce();
        expect(m.transaction).toHaveBeenCalledOnce();
    });

    it.each(['pas du json', 'null', { ...VALID, pseudo: 42 }])('répond 400 à un corps invalide', async (body) => {
        expect((await signup(body)).status).toBe(400);
    });
});
