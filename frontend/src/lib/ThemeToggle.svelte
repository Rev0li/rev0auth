<script lang="ts">
    import { onMount } from 'svelte';

    // floating : bouton posé en bas à gauche des pages sans barre
    let { floating = false }: { floating?: boolean } = $props();

    let isDark = $state(false);

    // Choix partagé avec SongSurf : cookie `rv_theme` sur le domaine du portail
    // (les sous-domaines ne partagent pas localStorage). Lu par app.html avant le rendu.
    function sync() {
        const saved = document.cookie.match(/(?:^|; )rv_theme=(dark|light)/)?.[1];
        if (saved) document.documentElement.dataset.theme = saved;
        isDark = document.documentElement.dataset.theme === 'dark';
    }
    onMount(sync);

    function toggle() {
        isDark = !isDark;
        const theme = isDark ? 'dark' : 'light';
        document.documentElement.dataset.theme = theme;
        const parent = location.hostname.replace(/^admin\./, '');
        const shared = location.protocol === 'https:' ? `; Domain=${parent}; Secure` : '';
        document.cookie = `rv_theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${shared}`;
    }
</script>

<!-- Changé entre-temps dans SongSurf ou un autre onglet -->
<svelte:window onpageshow={sync} />
<svelte:document onvisibilitychange={sync} />

<button
    class="rv-icon-btn"
    class:floating
    type="button"
    onclick={toggle}
    title="Basculer le thème"
    aria-label="Basculer clair / sombre"
>
    {#if isDark}
        <!-- lucide: sun -->
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2" /><path d="M12 20v2" />
            <path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" />
            <path d="M2 12h2" /><path d="M20 12h2" />
            <path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
        </svg>
    {:else}
        <!-- lucide: moon -->
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
    {/if}
</button>

<style>
    svg { width: 20px; height: 20px; }
    .floating { position: fixed; bottom: 16px; left: 16px; z-index: 5; }
</style>
