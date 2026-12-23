<script lang="ts">
    // Onglet Demandes (AUTH-38) : films, séries ou coup de main demandés par les membres.
    // « Fait » prévient le membre dans sa liste ; « Retirer » efface la ligne.
    import { invalidateAll } from '$app/navigation';

    type Request = { id: number; title: string; done: boolean; author: string | null; createdAt: number };
    let { requests }: { requests: Request[] } = $props();

    let busy = $state(false);
    let failed = $state(false);

    async function act(id: number, method: 'PUT' | 'DELETE') {
        busy = true;
        const r = await fetch(`/japprends/requests/${id}`, { method }).catch(() => null);
        failed = !r?.ok;
        if (r?.ok) await invalidateAll();
        busy = false;
    }
    const day = (epoch: number) => new Date(epoch * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
</script>

<h2>Demandes des membres</h2>
{#if failed}<p class="rv-msg error" role="alert">Ça n’a pas marché, réessaie.</p>{/if}
{#if requests.length}
    <ul class="rv-list">
        {#each requests as r (r.id)}
            <li>
                <span>{r.title}<br /><span class="meta">{r.author ?? 'compte supprimé'}, le {day(r.createdAt)}</span></span>
                {#if r.done}
                    <span class="meta">Fait</span>
                {:else}
                    <button class="rv-pill solid sm" type="button" disabled={busy} onclick={() => act(r.id, 'PUT')} aria-label="Fait : {r.title}">Fait</button>
                {/if}
                <button class="rv-pill sm" type="button" disabled={busy} onclick={() => act(r.id, 'DELETE')} aria-label="Retirer : {r.title}">Retirer</button>
            </li>
        {/each}
    </ul>
{:else}
    <p class="meta">Aucune demande pour le moment.</p>
{/if}

<style>
    h2 { margin: 0 0 1rem; font-size: 1.125rem; }
    .rv-msg { margin-bottom: 1rem; }
    li { padding: 0.5rem 0; }
</style>
