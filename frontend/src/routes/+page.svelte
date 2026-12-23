<script lang="ts">
    import { goto } from '$app/navigation';

    let { data } = $props();

    let pseudo   = $state('');
    let password = $state('');
    let loading  = $state(false);
    let error    = $state('');
    let showInviteInfo = $state(false);

    async function login() {
        error = '';
        const key = pseudo.trim().toLowerCase();
        const pwd = password.trim();
        if (!key || !pwd) { error = 'Pseudo et mot de passe requis.'; return; }

        loading = true;
        try {
            const r = await fetch('/auth/password-check', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ pseudo: key, password: pwd }),
            });
            // `res`, pas `data` : ce nom masquerait les données de la page (returnTo)
            const res = await r.json();
            if (!res.ok) { error = res.message; return; }

            localStorage.setItem('logged_pseudo', res.pseudo ?? key);
            // Retour au service qui a demandé la connexion (adresse vérifiée
            // côté serveur), sinon l'espace membre.
            if (data.returnTo) window.location.assign(data.returnTo);
            else goto('/home/friend');
        } catch { error = 'Erreur réseau.'; }
        finally { loading = false; }
    }
</script>

<svelte:head><title>Connexion — rev0li</title></svelte:head>

<main class="portal-bg">
    <div class="rv-win window">
        <div class="rv-win-bar">
            <span class="rv-gels"><i class="rv-gel"></i><i class="rv-gel rose"></i><i class="rv-gel ocre"></i></span>
            <span class="rv-win-title"><span>connexion</span></span>
        </div>
        <form class="body" onsubmit={(e) => { e.preventDefault(); login(); }}>
        <h1>rev0li</h1>

        <div class="field">
            <label for="pseudo">Pseudo</label>
            <input
                class="rv-field"
                id="pseudo"
                bind:value={pseudo}
                placeholder="ton_pseudo"
                autocomplete="username"
                oninput={() => { error = ''; }}
            />
        </div>

        <div class="field">
            <label for="password">Mot de passe</label>
            <input
                class="rv-field"
                id="password"
                type="password"
                bind:value={password}
                placeholder="••••••••"
                autocomplete="current-password"
                oninput={() => { error = ''; }}
            />
        </div>

        {#if error}<p class="rv-msg error" role="alert">{error}</p>{/if}

        <button class="rv-pill gel block" type="submit" disabled={loading}>
            {loading ? '…' : 'Se connecter'}
        </button>

        {#if showInviteInfo}
            <p class="rv-msg">Inscription sur invitation. Pas de lien ? Demande à un admin.</p>
        {:else}
            <button
                class="rv-ulink text-btn"
                type="button"
                onclick={() => { showInviteInfo = true; }}
            >
                Pas encore de compte ?
            </button>
        {/if}

        </form>
    </div>
</main>

<style>
    .portal-bg { min-height: 100svh; display: flex; align-items: center; justify-content: center; padding: 1.5rem; }
    .window { width: 100%; max-width: 420px; }
    .body { padding: 2rem; display: flex; flex-direction: column; gap: 1.25rem; }
    h1 { margin: 0; font-size: 2rem; font-weight: 800; letter-spacing: -0.04em; line-height: 1; }
    .field { margin: 0; }
    .field label { font-size: 0.9375rem; }
    .text-btn { align-self: center; padding: 0; border: 0; background: none; font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; }
</style>
