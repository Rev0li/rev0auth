<script lang="ts">
    import { goto } from '$app/navigation';
    import type { PageData } from './$types.js';

    let { data }: { data: PageData } = $props();


    let selectedAvatar = $state('');
    let pseudo    = $state('');
    let password  = $state('');
    let confirm   = $state('');
    let loading   = $state(false);
    let error     = $state('');

    // Variantes DiceBear initial-face, seedées par le pseudo en cours de frappe
    const PSEUDO_OK = /^[a-zA-Z0-9_-]{3,20}$/;
    let avatarSeeds = $derived.by(() => {
        const p = pseudo.trim().toLowerCase();
        if (!PSEUDO_OK.test(p)) return [];
        return Array.from({ length: 8 }, (_, i) => (i === 0 ? p : `${p}-${i + 1}`));
    });

    async function submit() {
        error = '';
        if (!pseudo.trim()) { error = 'Pseudo requis.'; return; }
        if (password.length < 8) { error = 'Mot de passe trop court (8 caractères minimum).'; return; }
        if (password !== confirm) { error = 'Les mots de passe ne correspondent pas.'; return; }

        loading = true;
        try {
            const r = await fetch('/signup', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({
                    pseudo: pseudo.trim(),
                    password,
                    invite_code: data.inviteCode,
                    avatar_seed: selectedAvatar || null,
                }),
            });
            const d = await r.json();
            if (!d.ok) { error = d.message; return; }
            setTimeout(() => goto('/'), 1200);
            error = '';
            pseudo = '✓ Compte créé ! Redirection...';
        } catch { error = 'Erreur réseau.'; }
        finally { loading = false; }
    }
</script>

<svelte:head><title>Créer ton compte — rev0li</title></svelte:head>

<main class="portal-bg">
    <div class="rv-win window">
        <div class="rv-win-bar">
            <span class="rv-gels"><i class="rv-gel"></i><i class="rv-gel rose"></i><i class="rv-gel ocre"></i></span>
            <span class="rv-win-title"><span>bienvenue</span></span>
        </div>
        <div class="body">
        <h1>Créer ton compte</h1>

        {#if data.invalid}
            <div class="invite-error">
                <p>Ce lien d'inscription n'est plus valide.</p>
                <p>Contacte un admin pour en obtenir un nouveau.</p>
                <a href="/" class="rv-ulink back-link">← Retour à la connexion</a>
            </div>
        {:else}
            <p class="rv-msg warning">Ton pseudo est définitif, choisis-le bien.</p>

            <div class="field">
                <label for="pseudo">Pseudo *</label>
                <input
                    class="rv-field"
                    id="pseudo"
                    type="text"
                    bind:value={pseudo}
                    placeholder="ton_pseudo"
                    autocomplete="username"
                    oninput={() => { error = ''; selectedAvatar = ''; }}
                />
            </div>

            <div class="field">
                <label for="password">Mot de passe *</label>
                <input
                    class="rv-field"
                    id="password"
                    type="password"
                    bind:value={password}
                    placeholder="8 caractères minimum"
                    autocomplete="new-password"
                    oninput={() => { error = ''; }}
                />
            </div>

            <div class="field">
                <label for="confirm">Confirmer le mot de passe *</label>
                <input
                    class="rv-field"
                    id="confirm"
                    type="password"
                    bind:value={confirm}
                    placeholder="répète le mot de passe"
                    autocomplete="new-password"
                    oninput={() => { error = ''; }}
                />
            </div>

            <div class="avatar-section">
                <p class="avatar-label">Choisis ton avatar <span class="optional">(optionnel)</span></p>
                {#if avatarSeeds.length > 0}
                    <div class="avatar-grid">
                        {#each avatarSeeds as seed (seed)}
                            <button
                                type="button"
                                class="avatar-btn"
                                class:selected={selectedAvatar === seed}
                                onclick={() => { selectedAvatar = selectedAvatar === seed ? '' : seed; }}
                                title="Variante {seed}"
                            >
                                <img src="/avatars/{seed}" alt="Variante" loading="lazy" />
                            </button>
                        {/each}
                    </div>
                {:else}
                    <p class="optional">Renseigne d'abord ton pseudo pour voir tes avatars.</p>
                {/if}
            </div>

            {#if error}<p class="rv-msg error" role="alert">{error}</p>{/if}

            <button class="rv-pill gel block" type="button" disabled={loading} onclick={submit}>
                {loading ? '…' : 'Créer mon compte'}
            </button>

            <a href="/" class="rv-ulink back-link">← Déjà un compte ? Se connecter</a>
        {/if}
        </div>
    </div>
</main>

<style>
    .portal-bg { min-height: 100svh; display: flex; align-items: center; justify-content: center; padding: 1.5rem; }
    .window { width: 100%; max-width: 480px; }
    .body { padding: 2rem; display: flex; flex-direction: column; gap: 1.25rem; }
    h1 { margin: 0; font-size: 2rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1; }
    .field { margin: 0; }
    .field label { font-size: 0.9375rem; }

    .avatar-section { display: flex; flex-direction: column; gap: 0.5rem; }
    .avatar-label {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--rv-ink);
        margin: 0;
    }
    .optional { color: var(--rv-muted); font-weight: 400; }

    .avatar-grid {
        display: flex;
        gap: 0.75rem;
        flex-wrap: wrap;
    }

    .avatar-btn {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        background: none;
        border: 2px solid var(--rv-line);
        border-radius: var(--rv-radius-sm);
        padding: 6px;
        cursor: pointer;
        transition: border-color 0.15s, box-shadow 0.15s;
        width: 72px;
    }
    .avatar-btn img { width: 48px; height: 48px; border-radius: 50%; }
    .avatar-btn:hover { border-color: var(--rv-turq-ink); }
    .avatar-btn.selected {
        border-color: var(--rv-turq-ink);
        box-shadow: 0 0 0 2px var(--rv-turq-ink);
    }

    .back-link { align-self: center; font-size: 0.875rem; }
    .invite-error { display: flex; flex-direction: column; gap: 0.75rem; color: var(--rv-muted); }
    .invite-error p { margin: 0; }
</style>
