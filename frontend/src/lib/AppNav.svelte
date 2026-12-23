<script lang="ts">
    // Barre commune du site (AUTH-33) : le même modèle que dans SongSurf, tiré de
    // la vitrine MyCss (.rv-nav, .rv-seg, .rv-menu). Toute retouche du style se
    // fait dans MyCss ; toute retouche du contenu, dans les deux applications
    // (SongSurf : lib/components/shell/TopBar.svelte).
    import { onMount } from 'svelte';
    import ThemeToggle from '$lib/ThemeToggle.svelte';

    let { pseudo, avatarSrc, current, songsurfUrl, consoleUrl = null, onLogout }: {
        pseudo: string;
        avatarSrc: string;
        current: 'member' | 'console';
        songsurfUrl: string | null;
        consoleUrl?: string | null;     // admins seulement
        onLogout: () => void;
    } = $props();

    let open = $state(false);
    let imageFailed = $state(false);
    let account = $state<HTMLElement | null>(null);

    // Présence (Activité › Journal) : un battement par minute tant que
    // l'onglet est visible, pour qu'une page ouverte compte comme « en ligne ».
    onMount(() => {
        const ping = () => {
            if (document.visibilityState === 'visible') fetch('/auth/ping', { method: 'POST' }).catch(() => {});
        };
        const timer = setInterval(ping, 60_000);
        document.addEventListener('visibilitychange', ping);
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', ping); };
    });

    // Vers une autre adresse (SongSurf, console) : la page s'efface avant que le
    // navigateur change de site, l'autre côté apparaît en fondu (app.css).
    function leave(e: MouseEvent) {
        const a = e.currentTarget as HTMLAnchorElement;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (new URL(a.href).origin === location.origin) return;
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        e.preventDefault();
        document.documentElement.classList.add('page-leaving');
        setTimeout(() => { location.href = a.href; }, 180);
    }
</script>

<!-- Retour arrière depuis le cache du navigateur : la page revient telle qu'on l'a quittée (effacée) -->
<svelte:window
    onpageshow={(e) => { if (e.persisted) document.documentElement.classList.remove('page-leaving'); }}
    onclick={(e) => { if (open && !account?.contains(e.target as Node)) open = false; }}
    onkeydown={(e) => { if (e.key === 'Escape') open = false; }}
/>

<header class="rv-nav">
    <a class="rv-brand" href="/home/friend">rev0li</a>
    <nav class="rv-seg" aria-label="Applications">
        <a href="/home/friend" aria-current={current === 'member' ? 'page' : undefined}>Mon espace</a>
        {#if songsurfUrl}<a href={songsurfUrl} onclick={leave}>SongSurf</a>{/if}
    </nav>
    <div class="rv-nav-end" bind:this={account}>
        <ThemeToggle />
        <button class="rv-avatar" type="button" aria-label="Mon compte ({pseudo})" aria-expanded={open} onclick={() => { open = !open; }}>
            {#if imageFailed}{pseudo.charAt(0).toUpperCase()}{:else}<img src={avatarSrc} alt="" onerror={() => { imageFailed = true; }} />{/if}
        </button>
        <div class="rv-menu" hidden={!open}>
            <a href="/home/friend#compte" onclick={() => { open = false; }}>Mon compte</a>
            {#if consoleUrl}<a href={consoleUrl} onclick={leave}>Console</a>{/if}
            <button class="danger" type="button" onclick={onLogout}>Déconnexion</button>
        </div>
    </div>
</header>
