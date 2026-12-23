<script lang="ts">
    // Activité › Actions admin : ce qui a été fait dans la console, et par qui
    import type { PageData } from './$types.js';

    let { data }: { data: PageData } = $props();

    const LABELS: Record<string, string> = {
        admin_login:              'Console ouverte',
        admin_login_failed:       'Ouverture de la console refusée',
        admin_passkey_registered: 'Clé de sécurité ajoutée',
        admin_passkey_deleted:    'Clé de sécurité retirée',
        create_invite:            'Invitation créée',
        delete_invite:            'Invitation retirée',
        update_user:              'Membre modifié',
        delete_user:              'Membre supprimé',
        set_password:             'Mot de passe réinitialisé',
        remove_password:          'Mot de passe retiré',
        complete_request:         'Demande faite',
        delete_request:           'Demande retirée',
    };

    // Un changement de membre est noté en JSON : {"role":"mod"}
    const WORDS: Record<string, string> = {
        role: 'rôle', active: 'actif', approved: 'approuvé', true: 'oui', false: 'non',
        guest: 'invité', member: 'membre', mod: 'modérateur',
    };
    function readable(detail: string): string {
        if (!detail.startsWith('{')) return detail;
        try {
            return Object.entries(JSON.parse(detail)).map((pair) => pair.map((v) => WORDS[String(v)] ?? String(v)).join(' : ')).join(', ');
        } catch { return detail; }
    }

    let filter = $state('');
    let entries = $derived(data.entries.map((e) => ({ ...e, label: LABELS[e.action] ?? e.action, detail: readable(e.detail) })));
    let shown = $derived.by(() => {
        const f = filter.trim().toLowerCase();
        return f ? entries.filter((e) => [e.label, e.actorPseudo, e.target].some((v) => v.toLowerCase().includes(f))) : entries;
    });

    function fmt(epoch: number) {
        return new Date(epoch * 1000).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'medium', timeStyle: 'short' });
    }
</script>

<svelte:head><title>Actions admin — console rev0li</title></svelte:head>

<main>
    <h2>Actions admin</h2>
    <input class="rv-field" type="search" bind:value={filter} placeholder="Chercher une action ou un membre" aria-label="Chercher une action ou un membre" />
    {#if shown.length}
        <ul class="rv-list">
            {#each shown as e (e.id)}
                <li>
                    <span>
                        {e.label}{e.target ? ` : ${e.target}` : ''}
                        {#if e.detail}<br /><span class="meta">{e.detail}</span>{/if}
                    </span>
                    <span class="meta when">{e.actorPseudo}<br />{fmt(e.createdAt)}</span>
                </li>
            {/each}
        </ul>
    {:else}
        <p class="meta">Aucune action.</p>
    {/if}
</main>

<style>
    main { max-width: 1100px; margin: 0 auto; padding: 2rem 1.5rem 4rem; }
    h2 { margin: 0 0 1rem; font-size: 1.25rem; font-weight: 800; letter-spacing: -0.02em; }
    .rv-field { max-width: 360px; margin-bottom: 1rem; }
    li { padding: 0.5rem 0; }
    .when { flex: none; text-align: right; }
    @media (max-width: 760px) { main { padding: 1.5rem 1rem 3rem; } .rv-field { max-width: none; } }
</style>
