<script lang="ts">
    import { page } from '$app/state';
    import AppNav from '$lib/AppNav.svelte';
    import { goto } from '$app/navigation';

    let { data, children } = $props();

    // Onglets de la console. Membres (invitations comprises) / Sécurité vivent sur le
    // dashboard (ancre) ; Activité a ses sous-onglets, chacun sa page.
    const TABS = [
        { id: 'home',        label: 'Accueil',     href: '/japprends' },
        { id: 'members',     label: 'Membres',     href: '/japprends/dashboard#members' },
        { id: 'requests',    label: 'Demandes',    href: '/japprends/dashboard#requests' },
        { id: 'security',    label: 'Sécurité',    href: '/japprends/dashboard#security' },
        { id: 'activity',    label: 'Activité',    href: '/japprends/songsurf-activity' },
    ] as const;

    const ACTIVITY_SUBTABS = [
        { id: 'songsurf', label: 'SongSurf',   href: '/japprends/songsurf-activity', paths: ['/japprends/songsurf-activity'] },
        { id: 'journal',  label: 'Journal',    href: '/japprends/songsurf-journal',  paths: ['/japprends/songsurf-journal'] },
        { id: 'audit',    label: 'Actions',    href: '/japprends/audit',              paths: ['/japprends/audit'] },
    ] as const;

    let path = $derived(page.url.pathname);
    let inActivity = $derived(ACTIVITY_SUBTABS.some(s => s.paths.some(p => path.startsWith(p))));
    let active = $derived.by(() => {
        if (path === '/japprends') return 'home';
        if (inActivity) return 'activity';
        if (path.startsWith('/japprends/dashboard')) {
            const h = page.url.hash.slice(1);
            return TABS.some(t => t.id === h) ? h : 'members';
        }
        return null;
    });

    // Membres, Demandes et Sécurité ne changent que l'ancre : SvelteKit ne passe pas par
    // onNavigate, donc on lance la transition ici (AUTH-29). Le layout racine
    // ignore les navigations d'ancre seule, pour ne pas en lancer deux.
    function switchTab(e: MouseEvent, href: string) {
        const to = new URL(href, page.url);
        if (to.pathname !== page.url.pathname || to.hash === page.url.hash) return;
        if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        e.preventDefault();
        document.startViewTransition(() => goto(href));
    }

    async function logout() {
        await fetch('/auth/logout', { method: 'POST' });
        location.href = '/';
    }
</script>

{#if data.shell && !path.startsWith('/japprends/login')}
    <AppNav
        pseudo={data.shell.pseudo}
        avatarSrc={data.shell.avatarUrl}
        avatarFilename={data.shell.avatarFilename}
        current="console"
        songsurfUrl={data.shell.songsurfUrl}
        consoleUrl="/japprends"
        onLogout={logout}
    />

    <div class="console-head">
        <nav class="tabs" aria-label="Console">
            {#each TABS as t (t.id)}
                <a class="rv-nav-link" aria-current={active === t.id ? 'page' : undefined} href={t.href} onclick={(e) => switchTab(e, t.href)}>{t.label}{#if t.id === 'requests' && data.shell.openRequests}&nbsp;({data.shell.openRequests}){/if}</a>
            {/each}
        </nav>
        {#if inActivity}
            <nav class="rv-seg" aria-label="Activité">
                {#each ACTIVITY_SUBTABS as s (s.id)}
                    <a aria-current={s.paths.some(p => path.startsWith(p)) ? 'page' : undefined} href={s.href}>{s.label}</a>
                {/each}
            </nav>
        {/if}
    </div>
{/if}

{@render children()}

<style>
    /* Onglets de la console : sous la barre commune (AUTH-33) */
    .console-head {
        display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem;
        max-width: 1100px; margin: 0 auto; padding: 1.5rem 1.5rem 0;
    }
    .tabs { display: flex; flex-wrap: wrap; gap: 0 1.25rem; }
    @media (max-width: 760px) { .console-head { padding: 1rem 1rem 0; } }
</style>
