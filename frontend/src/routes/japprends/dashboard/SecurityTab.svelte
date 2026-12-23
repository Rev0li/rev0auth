<script lang="ts">
    import { startRegistration } from '@simplewebauthn/browser';

    // Clés de sécurité qui ouvrent la console. Une clé de secours s'ajoute
    // depuis cette session déjà validée ; une clé perdue se retire ici, et se
    // remplace avec un code d'installation généré sur le serveur.
    type Key = { id: number; name: string; createdAt: string; lastUsedAt: string | null };

    let keys = $state<Key[]>([]);
    let loading = $state(true);
    let name = $state('');
    let adding = $state(false);
    let error = $state('');
    let confirmId = $state<number | null>(null);
    let busy = $state<Record<number, boolean>>({});

    function fmt(iso: string) {
        return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    async function load() {
        loading = true;
        try {
            const r = await fetch('/japprends/passkey');
            keys = await r.json();
        } finally { loading = false; }
    }

    async function post(url: string, body: unknown) {
        const r = await fetch(url, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || d.ok === false) throw new Error(d.message ?? 'Erreur.');
        return d;
    }

    async function add() {
        error = '';
        adding = true;
        try {
            const { options } = await post('/japprends/passkey/register-options', {});
            const response = await startRegistration({ optionsJSON: options });
            await post('/japprends/passkey/register-verify', { response, name });
            name = '';
            await load();
        } catch (e) {
            error = e instanceof Error && e.name === 'NotAllowedError'
                ? 'Opération annulée ou clé non détectée.'
                : e instanceof Error ? e.message : 'Erreur.';
        } finally { adding = false; }
    }

    async function remove(id: number) {
        busy[id] = true;
        try {
            const r = await fetch(`/japprends/passkey/${id}`, { method: 'DELETE' });
            if (r.ok) keys = keys.filter(k => k.id !== id);
        } finally {
            busy[id] = false;
            confirmId = null;
        }
    }

    $effect(() => { load(); });
</script>

<div class="security-tab">
    <h2>Clés de sécurité</h2>

    <div class="add-form">
        <input class="rv-field" bind:value={name} placeholder="Nom de la clé (ex. YubiKey de secours)" maxlength="60" aria-label="Nom de la clé" />
        <button class="rv-pill solid" onclick={add} disabled={adding}>
            {adding ? 'En attente de la clé…' : '+ Ajouter une clé'}
        </button>
    </div>
    {#if error}<p class="rv-msg error" role="alert">{error}</p>{/if}

    {#if loading}
        <p class="meta">Chargement…</p>
    {:else}
        {#if keys.length === 1}
            <p class="meta">Une seule clé enregistrée : ajoute une clé de secours si tu en as une deuxième.</p>
        {/if}
        <ul class="rv-list">
            {#each keys as key (key.id)}
                <li>
                    <span>
                        {key.name}<br />
                        <span class="meta">
                            ajoutée le {fmt(key.createdAt)},
                            {key.lastUsedAt ? `utilisée le ${fmt(key.lastUsedAt)}` : 'jamais utilisée'}
                        </span>
                    </span>
                    {#if confirmId === key.id}
                        <button class="rv-pill sm danger" disabled={busy[key.id]} onclick={() => remove(key.id)}>Oui, retirer</button>
                        <button class="rv-pill sm" onclick={() => (confirmId = null)}>Annuler</button>
                    {:else}
                        <button class="rv-pill sm" aria-label="Retirer la clé {key.name}" onclick={() => (confirmId = key.id)}>Retirer</button>
                    {/if}
                </li>
            {/each}
        </ul>
    {/if}
</div>

<style>
    .security-tab { display: flex; flex-direction: column; gap: 1rem; }
    h2 { margin: 0; font-size: 1.25rem; font-weight: 800; letter-spacing: -0.02em; }
    p { margin: 0; }
    .add-form { display: flex; gap: 0.75rem; flex-wrap: wrap; }
    .add-form input { flex: 1; min-width: 200px; max-width: 360px; }
    li { flex-wrap: wrap; padding: 0.5rem 0; }
</style>
