<script lang="ts" module>
    export type AccountTask = 'password' | 'avatar' | 'delete';
</script>

<script lang="ts">
    // Mot de passe, avatar, suppression du compte (AUTH-36) : une fenêtre chacun,
    // ouverte depuis le menu du compte (AppNav). Montée à l'ouverture, donc
    // toujours vierge ; Échap et le retour du focus sont gérés par <dialog>.
    import { onMount, untrack } from 'svelte';
    import { invalidateAll } from '$app/navigation';
    import { BG_COLORS, FACE_COUNT, faceSeeds, decodeAvatarFilename } from '$lib/avatar-options.js';

    let { task, pseudo, avatarFilename, onAvatar, onClose }: {
        task: AccountTask;
        pseudo: string;
        avatarFilename: string | null;
        onAvatar: () => void;
        onClose: () => void;
    } = $props();

    const TITLES: Record<AccountTask, string> = { password: 'Mot de passe', avatar: 'Avatar', delete: 'Supprimer ton compte ?' };

    let dialog: HTMLDialogElement;
    let busy = $state(false);
    let message = $state('');
    let done = $state(false);
    onMount(() => dialog.showModal());

    // Réponse du serveur, ou un message lisible si elle n'arrive pas
    async function call(path: string, method: string, body?: unknown): Promise<boolean> {
        busy = true;
        message = '';
        const r = await fetch(path, {
            method,
            headers: { 'content-type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
        }).catch(() => null);
        const answer = await r?.json().catch(() => null);
        busy = false;
        message = answer?.message ?? (r?.ok ? '' : 'Ça n’a pas marché, réessaie.');
        return !!r?.ok && !!answer?.ok;
    }

    // ── Mot de passe ──
    let currentPassword = $state('');
    let newPassword = $state('');
    let confirmation = $state('');
    async function changePassword(e: SubmitEvent) {
        e.preventDefault();
        if (newPassword.length < 8) { message = 'Minimum 8 caractères.'; return; }
        if (newPassword !== confirmation) { message = 'Les mots de passe ne correspondent pas.'; return; }
        done = await call('/members/password', 'PUT', { currentPassword, newPassword });
    }

    // ── Avatar ── le visage découle du seed (variantes du pseudo) ; le choix
    // enregistré, encodé dans le nom du fichier, est le point de départ.
    const seeds = faceSeeds(untrack(() => pseudo));
    const saved = decodeAvatarFilename(untrack(() => avatarFilename));
    let face = $state(Math.max(0, saved ? seeds.indexOf(saved.seed) : 0));
    let background = $state(saved?.backgroundColor ?? BG_COLORS[0]);
    let previewError = $state(false);
    const cycle = (step: number) => { face = (face + step + FACE_COUNT) % FACE_COUNT; };
    async function saveAvatar() {
        if (!await call('/members/avatar', 'POST', { seed: seeds[face], options: { backgroundColor: background } })) return;
        onAvatar();
        dialog.close();
        await invalidateAll();
    }

    // ── Suppression ──
    async function deleteAccount() {
        if (await call('/members/account', 'DELETE')) location.href = '/';
    }
</script>

<!-- Clic à côté de la fenêtre : on ferme (Échap fait pareil au clavier) -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
    bind:this={dialog}
    class="rv-win rv-dialog"
    aria-labelledby="account-title"
    onclose={onClose}
    onclick={(e) => { if (e.target === dialog) dialog.close(); }}
>
    <div class="rv-win-bar" aria-hidden="true">
        <span class="rv-gels"><i class="rv-gel"></i><i class="rv-gel rose"></i><i class="rv-gel ocre"></i></span>
        <span class="rv-win-title"><span>compte</span></span>
    </div>
    <div class="rv-dialog-body">
        <div class="rv-dialog-head">
            <h2 id="account-title">{TITLES[task]}</h2>
            <button class="rv-icon-btn" type="button" aria-label="Fermer" onclick={() => dialog.close()}>✕</button>
        </div>

        {#if task === 'password' && done}
            <p class="rv-msg ok" role="status">{message}</p>
            <button class="rv-pill solid block" type="button" onclick={() => dialog.close()}>Fermer</button>

        {:else if task === 'password'}
            <form onsubmit={changePassword}>
                <div>
                    <label for="cur-pwd">Mot de passe actuel</label>
                    <!-- svelte-ignore a11y_autofocus -->
                    <input class="rv-field" id="cur-pwd" type="password" bind:value={currentPassword} autocomplete="current-password" required autofocus />
                </div>
                <div>
                    <label for="new-pwd">Nouveau mot de passe</label>
                    <input class="rv-field" id="new-pwd" type="password" bind:value={newPassword} autocomplete="new-password" required />
                </div>
                <div>
                    <label for="confirm-pwd">Confirmer</label>
                    <input class="rv-field" id="confirm-pwd" type="password" bind:value={confirmation} autocomplete="new-password" required />
                </div>
                {#if message}<p class="rv-msg error" role="alert">{message}</p>{/if}
                <button class="rv-pill solid block" disabled={busy}>{busy ? '…' : 'Mettre à jour'}</button>
            </form>

        {:else if task === 'avatar'}
            <div class="face">
                <button class="rv-icon-btn" type="button" onclick={() => cycle(-1)} aria-label="Visage précédent">◀</button>
                <img
                    src="/avatars/{seeds[face]}?backgroundColor={background}"
                    alt="Aperçu, visage {face + 1} sur {FACE_COUNT}"
                    onload={() => { previewError = false; }}
                    onerror={() => { previewError = true; }}
                />
                <button class="rv-icon-btn" type="button" onclick={() => cycle(1)} aria-label="Visage suivant">▶</button>
            </div>
            <div class="colors" role="group" aria-label="Couleur du fond">
                {#each BG_COLORS as c, i (c)}
                    <button class="rv-swatch" type="button" style:--c="#{c}" aria-label="Fond {i + 1}" aria-pressed={background === c} onclick={() => { background = c; }}></button>
                {/each}
            </div>
            {#if previewError}<p class="rv-msg error">Aperçu indisponible pour le moment.</p>{/if}
            {#if message}<p class="rv-msg error" role="alert">{message}</p>{/if}
            <button class="rv-pill solid block" type="button" onclick={saveAvatar} disabled={busy}>{busy ? '…' : 'Enregistrer'}</button>

        {:else}
            <p>Ton compte, ton mot de passe et ton avatar seront effacés. C’est définitif.</p>
            {#if message}<p class="rv-msg error" role="alert">{message}</p>{/if}
            <div class="actions">
                <!-- svelte-ignore a11y_autofocus -->
                <button class="rv-pill" type="button" onclick={() => dialog.close()} autofocus>Annuler</button>
                <button class="rv-pill danger" type="button" onclick={deleteAccount} disabled={busy}>{busy ? '…' : 'Supprimer définitivement'}</button>
            </div>
        {/if}
    </div>
</dialog>

<style>
    p { margin: 0; }
    form { display: grid; gap: 16px; }
    .face { display: flex; align-items: center; justify-content: center; gap: 1rem; }
    .face img { width: 140px; height: 140px; border: var(--rv-line-w) solid var(--rv-ink); border-radius: 50%; background: var(--rv-panel); }
    .colors { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; padding: 6px 0; }
    .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12px; }
</style>
