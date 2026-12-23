<script lang="ts">
    import type { PageData } from './$types.js';
    import { onMount, untrack } from 'svelte';
    import { goto, invalidateAll } from '$app/navigation';
    import { slide } from 'svelte/transition';
    import AppNav from '$lib/AppNav.svelte';
    import songsurfShot from '$lib/assets/services/songsurf.webp';
    import {
        BG_COLORS, FACE_COUNT,
        faceSeeds, decodeAvatarFilename,
    } from '$lib/avatar-options.js';

    let { data }: { data: PageData } = $props();

    let consoleUrl = $derived(data.user.role === 'admin' ? data.consoleUrl : null);

    // ── Liens utiles, en pied de page (AUTH-34) : ils s'ouvrent dans un nouvel onglet.
    // Jellyfin n'est qu'un lien : ses comptes se gèrent dans Jellyfin, pas ici.
    const LINKS = [
        { name: 'Jellyfin',  url: 'https://jellyfin.rev0li.duckdns.org/',  color: 'linear-gradient(135deg, #AA5CC3, #00A4DC)' },
        { name: 'Portfolio', url: 'https://portfolio.rev0li.duckdns.org/', img: '/favicon.png' },
        { name: 'GitHub',    url: 'https://github.com/Rev0li',             color: '#181717' },
        { name: 'LinkedIn',  url: 'https://www.linkedin.com/in/oliver-kientzler-48088020a/', color: '#0A66C2' },
        { name: 'Instagram', url: 'https://www.instagram.com/rev0li',      color: 'linear-gradient(45deg, #F58529, #DD2A7B 55%, #8134AF)' },
        { name: 'TikTok',    url: 'https://www.tiktok.com/@rev0li_dev',    color: '#000' },
    ];
    const icon = (name: string) => `url('https://cdn.jsdelivr.net/gh/Rev0li/MyCss@v1.7.0/assets/icons/liens/${name.toLowerCase()}.svg')`;

    // ── Mon compte : tuiles façon menu de jeu, une seule ouverte à la fois ──
    type Tile = 'password' | 'avatar' | 'delete';
    const TILES: { id: Tile; icon: string; label: string; hint: string }[] = [
        { id: 'password', icon: '🔑', label: 'Mot de passe', hint: 'Changer ton mot de passe' },
        { id: 'avatar',   icon: '🎨', label: 'Avatar',       hint: 'Visage et couleur de fond' },
        { id: 'delete',   icon: '🗑️', label: 'Supprimer',    hint: 'Effacer ton compte' },
    ];
    let open = $state<Tile | null>(null);

    function toggle(id: Tile) {
        open = open === id ? null : id;
        confirmDelete = false;
    }

    // Bust du cache de l'avatar de l'en-tête après une sauvegarde
    let avatarVersion = $state(0);

    async function logout() {
        await fetch('/auth/logout', { method: 'POST' });
        goto('/');
    }

    // Menu du compte de SongSurf (même barre, autre adresse) : il renvoie ici,
    // où vivent la session et l'adresse de la console (AUTH-33). #compte est
    // une simple ancre, suivie par le navigateur.
    onMount(() => {
        if (location.hash === '#deconnexion') logout();
        else if (location.hash === '#console' && consoleUrl) location.replace(consoleUrl);
    });

    // ── Mot de passe ──────────────────────────────────────────────────
    let currentPwd = $state('');
    let newPwd     = $state('');
    let confirmPwd = $state('');
    let pwdLoading = $state(false);
    let pwdMsg     = $state('');
    let pwdOk      = $state(false);

    async function changePassword() {
        pwdMsg = '';
        if (newPwd !== confirmPwd) { pwdMsg = 'Les mots de passe ne correspondent pas.'; return; }
        if (newPwd.length < 8) { pwdMsg = 'Minimum 8 caractères.'; return; }
        pwdLoading = true;
        try {
            const r = await fetch('/members/password', {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd }),
            });
            const d = await r.json();
            pwdOk = d.ok;
            pwdMsg = d.message;
            if (d.ok) { currentPwd = ''; newPwd = ''; confirmPwd = ''; }
        } finally { pwdLoading = false; }
    }

    // ── Avatar : composeur DiceBear initial-face ──────────────────────
    // Le visage est dérivé du seed (l'API n'applique que backgroundColor) :
    // le stepper « Visage » fait varier le seed parmi FACE_COUNT variantes
    // déterministes du pseudo. L'état sauvegardé est restauré au chargement
    // (encodé dans avatar_filename) — pas d'aléatoire au refresh. Valeurs de
    // départ seulement : ensuite, c'est le membre qui les fait varier.
    const seeds = faceSeeds(untrack(() => data.user.pseudo));
    const saved = decodeAvatarFilename(untrack(() => data.user.avatarFilename));
    let faceIdx       = $state(Math.max(0, saved ? seeds.indexOf(saved.seed) : 0));
    let bgColor       = $state(saved?.backgroundColor ?? BG_COLORS[0]);
    let avatarLoading = $state(false);
    let avatarMsg     = $state('');
    let previewError  = $state(false);
    let previewUrl = $derived(`/avatars/${seeds[faceIdx]}?backgroundColor=${bgColor}`);

    function cycleFace(dir: 1 | -1) {
        faceIdx = (faceIdx + dir + FACE_COUNT) % FACE_COUNT;
    }

    async function saveAvatar() {
        avatarLoading = true; avatarMsg = '';
        try {
            const r = await fetch('/members/avatar', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ seed: seeds[faceIdx], options: { backgroundColor: bgColor } }),
            });
            avatarMsg = r.ok ? 'Avatar mis à jour.' : 'Erreur lors de la mise à jour.';
            if (r.ok) { avatarVersion++; await invalidateAll(); }
        } finally { avatarLoading = false; }
    }

    // ── Suppression de compte ────────────────────────────────────────
    let confirmDelete = $state(false);
    let deleteLoading = $state(false);
    let deleteMsg     = $state('');

    async function deleteAccount() {
        deleteLoading = true; deleteMsg = '';
        try {
            const r = await fetch('/members/account', { method: 'DELETE' });
            const d = await r.json();
            if (d.ok) { goto('/'); }
            else deleteMsg = d.message ?? 'Erreur lors de la suppression.';
        } finally { deleteLoading = false; }
    }
</script>

<svelte:head><title>Mon espace — rev0li</title></svelte:head>

<AppNav
    pseudo={data.user.pseudo}
    avatarSrc="/members/avatar/{data.user.pseudo}?v={avatarVersion}"
    current="member"
    songsurfUrl={data.songsurfUrl}
    {consoleUrl}
    onLogout={logout}
/>

<main>
<h1>Bienvenue, {data.user.pseudo}</h1>

<!-- ── SongSurf ── toute la carte est le lien ; le « bouton » n'est qu'un repère visuel.
     Capture sans info perso : une image du site est lisible par son adresse. -->
<svelte:element
    this={data.songsurfUrl ? 'a' : 'div'}
    class="rv-win service"
    class:off={!data.songsurfUrl}
    href={data.songsurfUrl || undefined}
    aria-label={data.songsurfUrl ? 'Ouvrir SongSurf' : undefined}
>
    <span class="rv-win-bar">
        <span class="rv-gels"><i class="rv-gel"></i><i class="rv-gel rose"></i><i class="rv-gel ocre"></i></span>
        <span class="rv-win-title"><span>songsurf.app</span></span>
    </span>
    <img src={songsurfShot} alt="" width="800" height="500" />
    <span class="service-body">
        <strong>SongSurf</strong>
        <span>Ajoute et range ta musique.</span>
        {#if data.songsurfUrl}
            <span class="rv-pill gel">Ouvrir</span>
        {:else}
            <span class="note">Indisponible pour le moment.</span>
        {/if}
    </span>
</svelte:element>

<!-- ── Mon compte ── -->
<section id="compte">
        <h2>Mon compte</h2>
        <div class="tiles">
            {#each TILES as t (t.id)}
                <button
                    class="rv-key tile"
                    class:tile-danger={t.id === 'delete'}
                    onclick={() => toggle(t.id)}
                    aria-expanded={open === t.id}
                    aria-controls="tile-panel"
                >
                    <span class="tile-icon" aria-hidden="true">{t.icon}</span>
                    <span class="tile-text">
                        <span class="tile-label">{t.label}</span>
                        <span class="tile-hint">{t.hint}</span>
                    </span>
                </button>
            {/each}
        </div>

        <!-- Contenu de la tuile choisie, déplié sous la rangée -->
        {#if open}
            <div id="tile-panel" class="rv-win tile-panel" transition:slide={{ duration: 180 }}>
                    {#if open === 'password'}
                        <div class="field">
                            <label for="cur-pwd">Mot de passe actuel</label>
                            <input class="rv-field" id="cur-pwd" type="password" bind:value={currentPwd} placeholder="••••••••" autocomplete="current-password" />
                        </div>
                        <div class="field">
                            <label for="new-pwd">Nouveau mot de passe</label>
                            <input class="rv-field" id="new-pwd" type="password" bind:value={newPwd} placeholder="••••••••" autocomplete="new-password" />
                        </div>
                        <div class="field">
                            <label for="confirm-pwd">Confirmer</label>
                            <input class="rv-field" id="confirm-pwd" type="password" bind:value={confirmPwd} placeholder="••••••••" autocomplete="new-password" />
                        </div>
                        {#if pwdMsg}<p class={pwdOk ? 'rv-msg ok' : 'rv-msg error'}>{pwdMsg}</p>{/if}
                        <button class="rv-pill solid" onclick={changePassword} disabled={pwdLoading}>
                            {pwdLoading ? '…' : 'Mettre à jour'}
                        </button>

                    {:else if open === 'avatar'}
                        <div class="composer">
                            <div class="composer-preview">
                                <img
                                    src={previewUrl}
                                    alt="Aperçu avatar"
                                    class="composer-img"
                                    onload={() => { previewError = false; }}
                                    onerror={() => { previewError = true; }}
                                />
                                {#if previewError}<p class="rv-msg error">Aperçu indisponible (génération DiceBear) — réessaie.</p>{/if}
                                <button class="rv-pill solid" onclick={saveAvatar} disabled={avatarLoading}>
                                    {avatarLoading ? '…' : 'Sauvegarder'}
                                </button>
                                {#if avatarMsg}<p class="meta">{avatarMsg}</p>{/if}
                            </div>
                            <div class="composer-sections">
                                <div class="composer-row">
                                    <span class="composer-label">Visage</span>
                                    <button class="composer-arrow" onclick={() => cycleFace(-1)} aria-label="Visage précédent">◀</button>
                                    <span class="composer-value">{faceIdx + 1}/{FACE_COUNT}</span>
                                    <button class="composer-arrow" onclick={() => cycleFace(1)} aria-label="Visage suivant">▶</button>
                                </div>
                                <div class="composer-row">
                                    <span class="composer-label">Fond</span>
                                    <div class="swatches">
                                        {#each BG_COLORS as c (c)}
                                            <button
                                                class="swatch"
                                                class:selected={bgColor === c}
                                                style="background:#{c}"
                                                onclick={() => { bgColor = c; }}
                                                aria-label="Fond #{c}"
                                            ></button>
                                        {/each}
                                    </div>
                                </div>
                            </div>
                        </div>

                    {:else}
                        <p class="meta">La suppression est définitive : ton compte, ton mot de passe et ton avatar seront effacés.</p>
                        {#if !confirmDelete}
                            <button class="rv-pill danger" onclick={() => confirmDelete = true}>Supprimer mon compte</button>
                        {:else}
                            <p class="rv-msg error">Tu es sûr ? Cette action est irréversible.</p>
                            <div class="danger-actions">
                                <button class="rv-pill danger" onclick={deleteAccount} disabled={deleteLoading}>
                                    {deleteLoading ? '…' : 'Oui, supprimer définitivement'}
                                </button>
                                <button class="rv-pill" onclick={() => confirmDelete = false}>Annuler</button>
                            </div>
                        {/if}
                        {#if deleteMsg}<p class="rv-msg error">{deleteMsg}</p>{/if}
                    {/if}
            </div>
        {/if}
</section>
</main>

<footer class="rv-footer">
    {#each LINKS as l (l.name)}
        <a class="rv-app" href={l.url} target="_blank" rel="noopener" style:--c={l.color}>
            <span class="rv-app-tile">
                {#if l.img}<img src={l.img} alt="" />{:else}<i class="rv-ico" style:--ico={icon(l.name)} aria-hidden="true"></i>{/if}
            </span>
            {l.name}
        </a>
    {/each}
</footer>

<style>
    main { max-width: 896px; margin: 0 auto; padding: 3.5rem 1.5rem 5rem; }
    h1 { margin: 0 0 2.5rem; font-size: 2.5rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1; overflow-wrap: anywhere; }
    h2 { margin: 0 0 1.25rem; font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; }
    #compte { margin-top: 4rem; scroll-margin-top: 5rem; }

    /* ── SongSurf ── capture à gauche, texte à droite ; l'un sous l'autre sur téléphone */
    .service { display: grid; grid-template-columns: 1.4fr 1fr; text-decoration: none; transition: transform var(--rv-dur) var(--rv-ease); }
    a.service:hover { transform: translateY(-3px); }
    .service.off { opacity: 0.6; }
    .service .rv-win-bar { grid-column: 1 / -1; }
    .service img { display: block; width: 100%; height: auto; border-right: var(--rv-line-w) solid var(--rv-ink); }
    .service-body { display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 0.75rem; padding: 1.5rem 2rem; }
    .service-body strong { font-size: 2rem; letter-spacing: -0.02em; line-height: 1.1; }
    .service-body .rv-pill { margin-top: 0.75rem; }
    .note { font-size: 0.875rem; color: var(--rv-muted); }
    @media (max-width: 700px) {
        .service { grid-template-columns: 1fr; }
        .service img { border-right: 0; border-bottom: var(--rv-line-w) solid var(--rv-ink); }
        .service-body { padding: 1.25rem 1.5rem 1.5rem; }
    }

    /* ── Mon compte ── */
    .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; }
    .tile { display: flex; align-items: center; gap: 0.75rem; padding: 1rem 1.125rem; border-radius: var(--rv-radius-window); font: inherit; text-align: left; }
    .tile[aria-expanded='true'] { transform: translate(2px, 2px); box-shadow: none; background: var(--rv-turq-soft); }
    .tile-icon { font-size: 1.5rem; line-height: 1; }
    .tile-text { display: flex; flex-direction: column; gap: 2px; }
    .tile-label { font-weight: 700; }
    .tile-danger .tile-label { color: var(--rv-danger-ink); }
    .tile-hint { font-size: 0.8125rem; color: var(--rv-muted); }
    .tile-panel { margin-top: 1.25rem; padding: 1.5rem; }
    .tile-panel .rv-msg { margin-bottom: 1rem; }
    .danger-actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }

    /* ── Composeur d'avatar ── */
    .composer { display: flex; gap: 1.5rem; flex-wrap: wrap; align-items: flex-start; }
    .composer-preview {
        display: flex; flex-direction: column; align-items: center; gap: 0.75rem;
        flex-shrink: 0;
    }
    .composer-img {
        width: 120px; height: 120px; border-radius: 50%;
        object-fit: cover; border: 2px solid var(--rv-line); background: var(--rv-panel);
    }
    .composer-sections { flex: 1; min-width: 240px; display: flex; flex-direction: column; gap: 8px; }
    .composer-row { display: flex; align-items: center; gap: 8px; }
    .composer-label {
        width: 70px; flex-shrink: 0;
        font-size: 0.8125rem; font-weight: 600; color: var(--rv-muted);
    }
    .composer-arrow {
        width: 28px; height: 28px;
        border: 1px solid var(--rv-line); border-radius: var(--rv-radius-sm);
        background: var(--rv-panel); cursor: pointer;
        font-size: 0.6875rem; color: var(--rv-ink);
        transition: border-color 0.12s;
    }
    .composer-arrow:hover { border-color: var(--rv-turq-ink); }
    .composer-value {
        min-width: 56px; text-align: center;
        font-size: 0.8125rem; color: var(--rv-ink);
        font-variant-numeric: tabular-nums;
    }
    .swatches { display: flex; gap: 5px; flex-wrap: wrap; }
    .swatch {
        width: 22px; height: 22px; border-radius: 50%;
        border: 2px solid var(--rv-line); cursor: pointer;
        transition: transform 0.12s, border-color 0.12s;
    }
    .swatch:hover { transform: scale(1.15); }
    .swatch.selected { border-color: var(--rv-turq-ink); box-shadow: 0 0 0 2px var(--rv-turq-ink); }
</style>
