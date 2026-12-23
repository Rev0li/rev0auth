<script lang="ts">
    import { onMount, untrack } from 'svelte';
    import { goto } from '$app/navigation';
    import { startAuthentication, startRegistration } from '@simplewebauthn/browser';

    // Console admin. Sans session : la clé seule (avec son PIN) connecte et
    // ouvre la console (AUTH-21). Déjà connecté comme membre : la clé valide la
    // session. Sans clé enregistrée (première fois ou clé perdue) : code
    // d'installation généré sur le serveur, puis enregistrement de la clé.
    let { data } = $props();

    // Mode de départ seulement : ensuite, c'est l'utilisateur qui bascule
    let mode    = $state<'signin' | 'key' | 'setup'>(untrack(() =>
        data.mode === 'signin' ? 'signin' : data.hasKeys ? 'key' : 'setup'));
    let code    = $state('');
    let keyName = $state('');
    let loading = $state(false);
    let error   = $state('');

    async function post(url: string, body: unknown = {}) {
        const res = await fetch(url, {
            method:  'POST',
            headers: { 'content-type': 'application/json' },
            body:    JSON.stringify(body),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.ok === false) throw new Error(json.message ?? 'Erreur.');
        return json;
    }

    // NotAllowedError : opération annulée ou clé non touchée à temps
    function describe(e: unknown): string {
        if (e instanceof Error && e.name === 'NotAllowedError') return 'Opération annulée ou clé non détectée.';
        return e instanceof Error ? e.message : 'Erreur.';
    }

    // Clé seule (sans session) ou validation de la session en cours
    async function useKey(silent = false) {
        error = '';
        loading = true;
        const step = mode === 'signin' ? 'signin' : 'auth';
        try {
            const { options } = await post(`/japprends/passkey/${step}-options`);
            const response = await startAuthentication({ optionsJSON: options });
            await post(`/japprends/passkey/${step}-verify`, { response });
            await goto('/japprends/dashboard', { invalidateAll: true });
        } catch (e) {
            // Lancement automatique refusé ou annulé : le bouton reste là
            if (!silent || !(e instanceof Error && e.name === 'NotAllowedError')) error = describe(e);
        } finally {
            loading = false;
        }
    }

    // La demande de clé part d'elle-même à l'ouverture de la page
    onMount(() => {
        if (mode !== 'setup') useKey(true);
    });

    async function registerKey(event: SubmitEvent) {
        event.preventDefault();
        error = '';
        if (!code.trim()) {
            error = "Entre le code d'installation.";
            return;
        }
        loading = true;
        try {
            const { options } = await post('/japprends/passkey/register-options', { code });
            const response = await startRegistration({ optionsJSON: options });
            await post('/japprends/passkey/register-verify', { response, name: keyName });
            await goto('/japprends/dashboard');
        } catch (e) {
            error = describe(e);
        } finally {
            loading = false;
        }
    }

    async function logout() {
        await fetch('/auth/logout', { method: 'POST' });
        // Navigation complète : sous le nom de la console, `/` renvoie au portail
        location.href = '/';
    }
</script>

<svelte:head>
    <title>Console — rev0li</title>
</svelte:head>

<main class="admin-bg">
    <div class="rv-win window">
        <div class="rv-win-bar">
            <span class="rv-gels"><i class="rv-gel"></i><i class="rv-gel rose"></i><i class="rv-gel ocre"></i></span>
            <span class="rv-win-title"><span>console.app</span></span>
        </div>
        <div class="body">
        <h1>Console</h1>

        {#if mode === 'signin'}
            <p class="hint">Touche ta clé de sécurité, puis entre son code PIN.</p>
            <button class="rv-pill gel block" type="button" onclick={() => useKey()} disabled={loading}>
                {loading ? 'En attente de la clé…' : 'Se connecter avec ma clé'}
            </button>
            <a class="rv-ulink text-btn" href={data.portalLogin}>Se connecter avec mon mot de passe</a>
        {:else if mode === 'key'}
            <p class="hint">Connecté en tant que <strong>{data.pseudo}</strong></p>
            <p class="hint">Branche ta clé de sécurité, puis touche-la quand elle clignote.</p>
            <button class="rv-pill gel block" type="button" onclick={() => useKey()} disabled={loading}>
                {loading ? 'En attente de la clé…' : 'Utiliser ma clé'}
            </button>
            <button class="rv-ulink text-btn" type="button" onclick={() => { mode = 'setup'; error = ''; }}>
                Clé perdue ? Utiliser un code d'installation
            </button>
        {:else}
            <p class="hint">Connecté en tant que <strong>{data.pseudo}</strong></p>
            <form class="fields" onsubmit={registerKey}>
                <p class="hint">Entre le code d'installation généré sur le serveur, puis touche ta nouvelle clé.</p>
                <input class="rv-field" type="text" placeholder="Code d'installation" autocomplete="one-time-code"
                       aria-label="Code d'installation" bind:value={code} />
                <input class="rv-field" type="text" placeholder="Nom de la clé (ex. YubiKey 5)" maxlength="60"
                       aria-label="Nom de la clé" bind:value={keyName} />
                <button class="rv-pill gel block" type="submit" disabled={loading}>
                    {loading ? 'En attente de la clé…' : 'Enregistrer ma clé'}
                </button>
            </form>
            {#if data.hasKeys}
                <button class="rv-ulink text-btn" type="button" onclick={() => { mode = 'key'; error = ''; }}>
                    J'ai ma clé
                </button>
            {/if}
        {/if}

        {#if error}
            <p class="rv-msg error" role="alert">{error}</p>
        {/if}

        {#if mode !== 'signin'}
            <button class="rv-ulink text-btn" type="button" onclick={logout}>Se déconnecter</button>
        {/if}
        </div>
    </div>
</main>

<style>
    .admin-bg {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
    }

    .window { width: 100%; max-width: 380px; }
    .body { padding: 2rem; display: flex; flex-direction: column; gap: 1.25rem; text-align: center; }
    h1 { margin: 0; font-size: 1.75rem; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
    .fields { display: flex; flex-direction: column; gap: 0.75rem; }
    .hint { margin: 0; font-size: 0.9375rem; color: var(--rv-muted); }
    .text-btn { padding: 0; border: 0; background: none; font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; }
</style>
