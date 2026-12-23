<script lang="ts">
    // Accueil de la console (AUTH-40) : mes projets tournent-ils ?
    import { onMount } from 'svelte';
    import { invalidateAll } from '$app/navigation';

    let { data } = $props();

    // Garde le dernier résultat à l'écran pendant une nouvelle vérification
    let result = $state.raw<Awaited<typeof data.state> | null>(null);
    $effect(() => { data.state.then((s) => { result = s; }); });

    // De retour sur l'onglet : on revérifie. Pas de relecture en continu.
    onMount(() => {
        const check = () => { if (document.visibilityState === 'visible') invalidateAll(); };
        document.addEventListener('visibilitychange', check);
        return () => document.removeEventListener('visibilitychange', check);
    });

    let down = $derived(result?.services.filter((s) => !s.up).map((s) => s.name) ?? []);
    let title = $derived(
        !result ? 'Vérification…'
        : down.length ? `${down.join(' et ')} ne répond${down.length > 1 ? 'ent' : ''} pas`
        : 'Tout tourne',
    );

    const RELATIVE = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });
    function ago(epoch: number) {
        const s = Math.max(0, (result?.at ?? epoch) - epoch);
        if (s < 120) return 'à l’instant';
        if (s < 3600) return RELATIVE.format(-Math.floor(s / 60), 'minute');
        if (s < 86400) return RELATIVE.format(-Math.floor(s / 3600), 'hour');
        return RELATIVE.format(-Math.floor(s / 86400), 'day');
    }
</script>

<svelte:head><title>Accueil — console rev0li</title></svelte:head>

<main>
    <h1 aria-live="polite">{title}</h1>

    {#if result}
        <div class="services">
            {#each result.services as s (s.name)}
                <section class="rv-win service" aria-label={s.name}>
                    <h2>{s.name}</h2>
                    <p class="status" class:down={!s.up}>
                        {#if s.up}<i class="rv-dot" aria-hidden="true"></i> En ligne{:else}Ne répond pas{/if}
                    </p>
                    {#if s.usage}
                        <p class="usage">
                            <span class="meta">Dernière utilisation</span>
                            <strong>{ago(s.usage.at)}</strong>
                            <span class="meta">{[s.usage.what, s.usage.who && `par ${s.usage.who}`].filter(Boolean).join(', ')}</span>
                        </p>
                    {:else if s.usage === null}
                        <p class="usage meta">Pas encore utilisé.</p>
                    {/if}
                    {#if s.url}<a class="rv-pill sm" href={s.url} target="_blank" rel="noopener" aria-label="Ouvrir {s.name}">Ouvrir</a>{/if}
                </section>
            {/each}
        </div>

        <section aria-labelledby="failures">
            <h2 id="failures">Échecs des 7 derniers jours</h2>
            {#if result.failures.length}
                <ul class="rv-list">
                    {#each result.failures as f, i (i)}
                        <li>
                            <span>
                                {f.what}
                                {#if f.why}<br /><span class="meta why">{f.why}</span>{/if}
                            </span>
                            <span class="meta when">{f.service}{f.who ? `, ${f.who}` : ''}<br />{ago(f.at)}</span>
                        </li>
                    {/each}
                </ul>
            {:else}
                <p class="meta">Aucun.</p>
            {/if}
        </section>
    {/if}
</main>

<style>
    main { max-width: 1100px; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
    h1 { margin: 0 0 2rem; font-size: 2.25rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1.1; }
    h2 { margin: 0; font-size: 1.25rem; font-weight: 800; letter-spacing: -0.02em; }
    p { margin: 0; }
    .services { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1.5rem; margin-bottom: 3.5rem; }
    .service { display: flex; flex-direction: column; align-items: flex-start; gap: 0.75rem; padding: 1.5rem; }
    .service .rv-pill { margin-top: auto; }
    .status { display: flex; align-items: center; gap: 0.5rem; font-weight: 600; }
    .status.down { color: var(--rv-danger-ink); }
    .usage { display: flex; flex-direction: column; overflow-wrap: anywhere; }
    #failures { margin-bottom: 0.75rem; }
    li { padding: 0.5rem 0; }
    .why { overflow-wrap: anywhere; }
    .when { flex: none; text-align: right; }
    @media (max-width: 760px) { main { padding: 1.5rem 1rem 3rem; } }
</style>
