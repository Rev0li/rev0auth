<script lang="ts">
    import { onMount } from 'svelte';
    import { invalidateAll } from '$app/navigation';
    import type { PageData } from './$types.js';

    let { data }: { data: PageData } = $props();

    // Présence rafraîchie toutes les 30 s tant que la page est visible
    onMount(() => {
        const timer = setInterval(() => {
            if (document.visibilityState === 'visible') invalidateAll();
        }, 30_000);
        return () => clearInterval(timer);
    });

    let online  = $derived(data.presence.filter((p) => p.online));
    let earlier = $derived(data.presence.filter((p) => !p.online));

    const PLACE_LABELS: Record<string, string> = {
        portail: 'Portail', console: 'Console', songsurf: 'SongSurf', jellyfin: 'Jellyfin',
    };
    const places = (list: { place: string }[]) => list.map((p) => PLACE_LABELS[p.place] ?? p.place).join(', ');

    function ago(epoch: number) {
        const s = Math.max(0, data.now - epoch);
        if (s < 60) return 'à l’instant';
        if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
        return `il y a ${Math.floor(s / 3600)} h`;
    }
    function fmt(epoch: number) {
        return new Date(epoch * 1000).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' });
    }

    function describe(e: PageData['events'][number]): { what: string; detail: string } {
        let d: Record<string, unknown> = {};
        try { const p = JSON.parse(e.detail); if (p && typeof p === 'object') d = p; } catch { /* détail illisible */ }
        if (e.eventType === 'download_failed') {
            return { what: `Échec : ${[e.title, e.artist].filter(Boolean).join(', ') || 'titre inconnu'}`, detail: String(d.error ?? '') };
        }
        const parts = [];
        if (d.count !== undefined) parts.push(`${d.count} fichier(s)`);
        if (d.size_mb !== undefined) parts.push(`${d.size_mb} Mo`);
        if (d.library_purged) parts.push('bibliothèque purgée');
        return { what: 'Export ZIP', detail: parts.join(', ') };
    }
</script>

<svelte:head><title>Journal — console rev0li</title></svelte:head>

<main>
    <section>
        <h2>En ligne maintenant</h2>
        {#if online.length}
            <ul class="rv-list">
                {#each online as p (p.pseudo)}
                    <li>
                        <span class="who">
                            <i class="rv-dot" aria-hidden="true"></i>
                            <span>{p.pseudo}<br /><span class="meta">{places(p.places.filter((pl) => pl.online))}</span></span>
                        </span>
                        <span class="meta">{ago(p.last)}</span>
                    </li>
                {/each}
            </ul>
        {:else}
            <p class="meta">Personne en ce moment.</p>
        {/if}
        {#if earlier.length}
            <details>
                <summary>Vus plus tôt ({earlier.length})</summary>
                <ul class="rv-list">
                    {#each earlier as p (p.pseudo)}
                        <li>
                            <span>{p.pseudo}<br /><span class="meta">{places(p.places)}</span></span>
                            <span class="meta">{ago(p.last)}</span>
                        </li>
                    {/each}
                </ul>
            </details>
        {/if}
    </section>

    <section>
        <h2>SongSurf : échecs et exports</h2>
        {#if data.events.length}
            <ul class="rv-list">
                {#each data.events as e (e.id)}
                    {@const { what, detail } = describe(e)}
                    <li>
                        <span>{what}{#if detail}<br /><span class="meta">{detail}</span>{/if}</span>
                        <span class="meta when">{e.pseudo}<br />{fmt(e.receivedAt)}</span>
                    </li>
                {/each}
            </ul>
        {:else}
            <p class="meta">Rien à signaler.</p>
        {/if}
    </section>
</main>

<style>
    main { max-width: 1100px; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
    section + section { margin-top: 3rem; }
    h2 { margin: 0 0 0.75rem; font-size: 1.25rem; font-weight: 800; letter-spacing: -0.02em; }
    p { margin: 0; }
    li { padding: 0.5rem 0; }
    .who { display: flex; align-items: center; gap: 1rem; padding-left: 4px; }
    .when { flex: none; text-align: right; }
    summary { min-height: 44px; align-content: center; cursor: pointer; font-size: 0.875rem; font-weight: 600; }
    @media (max-width: 760px) { main { padding: 1.5rem 1rem 3rem; } }
</style>
