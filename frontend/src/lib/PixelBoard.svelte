<script lang="ts">
    // Tableau partagé (AUTH-37) : on choisit une couleur, on dessine, tout le
    // monde le voit. Un trait part au serveur quand on lève le doigt ; les
    // traits pas encore enregistrés s'affichent par-dessus le tableau.
    import { onMount, untrack } from 'svelte';
    import { WIDTH, HEIGHT, MAX_STROKE, PALETTE, line, type Board, type Stroke } from '$lib/pixels.js';

    let { initial }: { initial: Board } = $props();

    let board = $state.raw(untrack(() => initial));
    let queue = $state<Stroke[]>([]);   // en attente d'enregistrement, dans l'ordre
    let failed = $state(false);
    let color = $state(7);
    let target = $state<number | null>(null); // case visée
    let canvas = $state<HTMLCanvasElement | null>(null);

    let current: Stroke | null = null;  // trait en cours, dernier de la file
    let last = 0;
    let sending = false;
    let writes = 0;                     // écarte une lecture croisée par un envoi

    let shown = $derived.by(() => {
        const colors = [...board.colors];
        for (const s of queue) for (const c of s.cells) colors[c] = s.color;
        return colors;
    });
    let author = $derived.by(() => {
        if (target === null || !shown[target] || shown[target] !== board.colors[target]) return '';
        const by = board.authors[board.by[target]];
        return by ? `Peint par ${by}` : '';
    });

    $effect(() => {
        const ctx = canvas?.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, WIDTH, HEIGHT);
        shown.forEach((c, i) => {
            const hex = PALETTE[c]?.hex;
            if (!hex) return;
            ctx.fillStyle = hex;
            ctx.fillRect(i % WIDTH, Math.floor(i / WIDTH), 1, 1);
        });
    });

    onMount(() => {
        const timer = setInterval(refresh, 3000);
        return () => clearInterval(timer);
    });

    async function refresh() {
        if (document.visibilityState !== 'visible' || sending) return;
        const before = writes;
        const r = await fetch('/members/pixels').catch(() => null);
        if (!r?.ok) return; // le tableau reste tel quel, relu au prochain passage
        const next = await r.json();
        if (before === writes) board = next;
    }

    async function send() {
        if (sending || failed) return;
        sending = true;
        while (queue.length && queue[0] !== current) {
            writes++;
            const r = await fetch('/members/pixels', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify(queue[0]),
            }).catch(() => null);
            writes++;
            if (!r?.ok) { failed = true; break; }
            board = await r.json();
            queue.shift();
        }
        sending = false;
    }

    // Après un échec, c'est le membre qui décide
    function retry() { failed = false; send(); }
    function cancel() { queue = []; failed = false; }

    function begin() {
        queue.push({ color, cells: [] });
        current = queue[queue.length - 1];
    }
    function add(cells: number[]) {
        for (const c of cells) {
            if (shown[c] === color) continue;
            if (current!.cells.length === MAX_STROKE) { begin(); send(); }
            current!.cells.push(c);
        }
    }
    function end() {
        if (!current) return;
        if (!current.cells.length) queue.pop();
        current = null;
        send();
    }

    function cellAt(e: PointerEvent): number | null {
        const box = canvas!.getBoundingClientRect();
        const x = Math.floor((e.clientX - box.left) / box.width * WIDTH);
        const y = Math.floor((e.clientY - box.top) / box.height * HEIGHT);
        return x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT ? y * WIDTH + x : null;
    }
    function down(e: PointerEvent) {
        const cell = cellAt(e);
        if (e.button !== 0 || !e.isPrimary || cell === null || failed) return;
        canvas!.setPointerCapture(e.pointerId);
        target = last = cell;
        begin();
        add([cell]);
    }
    function move(e: PointerEvent) {
        if (!e.isPrimary) return;
        target = cellAt(e);
        if (!current || target === null) return;
        add(line(last, target));
        last = target;
    }

    const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function key(e: KeyboardEvent) {
        const at = target ?? 0;
        if (ARROWS[e.key]) {
            const x = Math.min(WIDTH - 1, Math.max(0, at % WIDTH + ARROWS[e.key][0]));
            const y = Math.min(HEIGHT - 1, Math.max(0, Math.floor(at / WIDTH) + ARROWS[e.key][1]));
            target = y * WIDTH + x;
        } else if ((e.key === ' ' || e.key === 'Enter') && !failed && !current) {
            target = at;
            begin();
            add([at]);
            end();
        } else return;
        e.preventDefault();
    }
</script>

<section class="rv-win" aria-label="Tableau partagé">
    <div class="rv-win-bar" aria-hidden="true">
        <span class="rv-gels"><i class="rv-gel"></i><i class="rv-gel rose"></i><i class="rv-gel ocre"></i></span>
        <span class="rv-win-title"><span>tableau.px</span></span>
    </div>
    <div class="sheet" style:aspect-ratio="{WIDTH} / {HEIGHT}">
        <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
        <canvas
            bind:this={canvas}
            width={WIDTH}
            height={HEIGHT}
            tabindex="0"
            role="application"
            aria-label="Grille à colorier : flèches pour viser, espace pour peindre"
            onpointerdown={down}
            onpointermove={move}
            onpointerup={end}
            onpointercancel={end}
            onpointerleave={() => { if (!current) target = null; }}
            onkeydown={key}
        ></canvas>
        <div class="grid" style:background-size="{100 / WIDTH}% {100 / HEIGHT}%"></div>
        {#if target !== null}
            <div
                class="target"
                style:width="{100 / WIDTH}%"
                style:left="{(target % WIDTH) * 100 / WIDTH}%"
                style:top="{Math.floor(target / WIDTH) * 100 / HEIGHT}%"
            ></div>
        {/if}
    </div>
    <div class="tools">
        <div class="palette" role="group" aria-label="Couleur">
            {#each PALETTE as p, i (p.name)}
                <button
                    class="rv-swatch"
                    class:none={!p.hex}
                    type="button"
                    style:--c={p.hex}
                    title={p.name}
                    aria-label={p.name}
                    aria-pressed={color === i}
                    onclick={() => { color = i; }}
                ></button>
            {/each}
        </div>
        {#if failed}
            <div class="failed" role="alert">
                <p class="rv-msg error">Ton dernier trait n’est pas enregistré.</p>
                <button class="rv-pill solid" type="button" onclick={retry}>Réessayer</button>
                <button class="rv-pill" type="button" onclick={cancel}>Annuler</button>
            </div>
        {:else}
            <p class="author">{author}</p>
        {/if}
    </div>
</section>

<style>
    .sheet { position: relative; border-bottom: var(--rv-line-w) solid var(--rv-ink); }
    canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; cursor: crosshair; touch-action: none; }
    canvas:focus-visible { outline-offset: -3px; }
    .grid, .target { position: absolute; pointer-events: none; }
    .grid { inset: 0; background-image: linear-gradient(to right, var(--rv-line) 1px, transparent 1px), linear-gradient(to bottom, var(--rv-line) 1px, transparent 1px); }
    .target { aspect-ratio: 1; outline: 2px solid var(--rv-ink); }
    .tools { padding: 1.25rem; }
    .palette { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; }
    .author { min-height: 1.5em; margin: 1rem 0 0; text-align: center; font-size: 0.875rem; color: var(--rv-muted); }
    .failed { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.75rem; margin-top: 1rem; }
    .failed .rv-msg { margin: 0; }
    @media (max-width: 760px) { .tools { padding: 1rem 0.75rem; } .palette { gap: 0; justify-content: space-evenly; row-gap: 8px; } }
</style>
