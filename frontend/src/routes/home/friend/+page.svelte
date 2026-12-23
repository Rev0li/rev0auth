<script lang="ts">
    import type { PageData } from './$types.js';
    import { onMount } from 'svelte';
    import { goto, invalidateAll } from '$app/navigation';
    import AppNav from '$lib/AppNav.svelte';
    import { JELLYFIN_URL, PORTFOLIO_URL } from '$lib/links.js';
    import { MAX_TITLE } from '$lib/requests.js';

    let { data }: { data: PageData } = $props();

    let consoleUrl = $derived(data.user.role === 'admin' ? data.consoleUrl : null);

    // ── Liens utiles, en pied de page (AUTH-34) : ils s'ouvrent dans un nouvel onglet.
    // Jellyfin n'est qu'un lien : ses comptes se gèrent dans Jellyfin, pas ici.
    const LINKS = [
        { name: 'Jellyfin',  url: JELLYFIN_URL,  color: 'linear-gradient(135deg, #AA5CC3, #00A4DC)' },
        { name: 'Portfolio', url: PORTFOLIO_URL, img: '/favicon.png' },
        { name: 'GitHub',    url: 'https://github.com/Rev0li',             color: '#181717' },
        { name: 'LinkedIn',  url: 'https://www.linkedin.com/in/oliver-kientzler-48088020a/', color: '#0A66C2' },
        { name: 'Instagram', url: 'https://www.instagram.com/rev0li',      color: 'linear-gradient(45deg, #F58529, #DD2A7B 55%, #8134AF)' },
        { name: 'TikTok',    url: 'https://www.tiktok.com/@rev0li_dev',    color: '#000' },
    ];
    const icon = (name: string) => `url('https://cdn.jsdelivr.net/gh/Rev0li/MyCss@v1.9.0/assets/icons/liens/${name.toLowerCase()}.svg')`;

    // ── Demandes : films, séries, coup de main (AUTH-38, AUTH-39) ──
    let title = $state('');
    let busy = $state(false);
    let message = $state('');

    async function call(path: string, method: string, body?: unknown): Promise<boolean> {
        busy = true;
        message = '';
        const r = await fetch(path, {
            method,
            headers: { 'content-type': 'application/json' },
            body: body ? JSON.stringify(body) : undefined,
        }).catch(() => null);
        if (r?.ok) await invalidateAll();
        else message = (await r?.json().catch(() => null))?.message ?? 'Ça n’a pas marché, réessaie.';
        busy = false;
        return !!r?.ok;
    }
    async function ask(e: SubmitEvent) {
        e.preventDefault();
        if (await call('/members/requests', 'POST', { title })) title = '';
    }

    async function logout() {
        await fetch('/auth/logout', { method: 'POST' });
        goto('/');
    }

    // Menu du compte de SongSurf (même barre, autre adresse) : il renvoie ici,
    // où vivent la session et l'adresse de la console (AUTH-33). Les autres
    // ancres (#mot-de-passe…) ouvrent une fenêtre du compte : AppNav.
    onMount(() => {
        if (location.hash === '#deconnexion') logout();
        else if (location.hash === '#console' && consoleUrl) location.replace(consoleUrl);
    });
</script>

<svelte:head><title>Mon espace — rev0li</title></svelte:head>

<AppNav
    pseudo={data.user.pseudo}
    avatarSrc="/members/avatar/{data.user.pseudo}"
    avatarFilename={data.user.avatarFilename}
    current="member"
    songsurfUrl={data.songsurfUrl}
    {consoleUrl}
    onLogout={logout}
/>

<main>
    <h1>Bienvenue, {data.user.pseudo}</h1>
    <p class="lead">
        <a class="rv-ulink" href={JELLYFIN_URL} target="_blank" rel="noopener">Jellyfin</a> est en ligne, pour regarder films et séries.
        Notre téléchargeur de musique aussi : {#if data.songsurfUrl}<a class="rv-ulink" href={data.songsurfUrl}>SongSurf</a>{:else}SongSurf{/if}.
    </p>

    <section aria-labelledby="ask-title">
        <h2 id="ask-title">Envie d’un film ou d’une série ?</h2>
        <p class="hint">
            Et si tu as besoin de quelque chose, n’hésite pas à l’écrire : un service, un coup de main,
            ou un petit outil que je peux te développer.
        </p>
        <form onsubmit={ask}>
            <input class="rv-field" bind:value={title} maxlength={MAX_TITLE} required aria-label="Ta demande" aria-describedby="ask-note" placeholder="Un film, un coup de main…" autocomplete="off" />
            <button class="rv-pill gel" disabled={busy}>Demander</button>
        </form>
        <p class="meta" id="ask-note">Tout le monde voit la liste, sans les noms.</p>
        {#if message}<p class="rv-msg error" role="alert">{message}</p>{/if}
        {#if data.requests.length}
            <ul class="rv-list">
                {#each data.requests as r (r.id)}
                    <li>
                        <span>{r.title}</span>
                        {#if r.done}
                            <span class="done">✓ Fait</span>
                        {:else if r.mine}
                            <button class="rv-pill sm" type="button" disabled={busy} onclick={() => call(`/members/requests/${r.id}`, 'DELETE')} aria-label="Retirer {r.title}">Retirer</button>
                        {:else}
                            <span class="meta">Demandé</span>
                        {/if}
                    </li>
                {/each}
            </ul>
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
    main { max-width: 768px; margin: 0 auto; padding: 3rem 1.5rem 4rem; }
    h1 { margin: 0 0 0.75rem; font-size: 2.5rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1; overflow-wrap: anywhere; }
    .lead { max-width: 34em; margin: 0 0 3.5rem; font-size: 1.125rem; line-height: 1.6; }
    h2 { margin: 0 0 1rem; font-size: 1.5rem; font-weight: 800; letter-spacing: -0.02em; }
    .hint { max-width: 34em; margin: 0 0 1.25rem; line-height: 1.6; }
    form { display: flex; gap: 0.75rem; }
    #ask-note { margin: 0.75rem 0 1rem; }
    li { padding: 0.5rem 0; }
    .rv-field { flex: 1; min-width: 0; }
    .done { color: var(--rv-success-ink); font-size: 0.875rem; font-weight: 600; }
    @media (max-width: 760px) { main { padding: 2rem 1rem 3rem; } form { flex-direction: column; } .rv-field { flex: none; } }
</style>
