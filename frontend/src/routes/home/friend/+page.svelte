<script lang="ts">
    import type { PageData } from './$types.js';
    import { onMount } from 'svelte';
    import { goto } from '$app/navigation';
    import AppNav from '$lib/AppNav.svelte';
    import PixelBoard from '$lib/PixelBoard.svelte';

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
    const icon = (name: string) => `url('https://cdn.jsdelivr.net/gh/Rev0li/MyCss@v1.8.0/assets/icons/liens/${name.toLowerCase()}.svg')`;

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
    <p class="lead">Le tableau est à tout le monde : choisis une couleur et dessine.</p>
    <PixelBoard initial={data.board} />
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
    .lead { margin: 0 0 2rem; color: var(--rv-muted); }
    @media (max-width: 760px) { main { padding: 2rem 1rem 3rem; } }
</style>
