// Pantalla de la ruleta. El servidor decide a los ganadores antes de la animación;
// la animación solo los presenta.
(function () {
    'use strict';

    const app = document.getElementById('ruletaApp');
    if (!app) return;

    const sortearUrl = app.dataset.sortearUrl;
    const revelarUrl = app.dataset.revelarUrl;
    const quitarUrl = app.dataset.quitarUrl;
    const maximo = Number(app.dataset.max);

    const stage = document.getElementById('stage');
    const stageName = document.getElementById('stageName');
    const stageMeta = document.getElementById('stageMeta');
    const stagePos = document.getElementById('stagePos');
    const restantesEl = document.getElementById('restantes');
    const numGanadoresEl = document.getElementById('numGanadores');
    const lista = document.getElementById('listaGanadores');
    const sinGanadores = document.getElementById('sinGanadores');
    const estadoTag = document.getElementById('estadoTag');
    const drawBtn = document.getElementById('drawBtn');
    const controls = document.getElementById('controls');
    const cantidadOtra = document.getElementById('cantidadOtra');
    const unoPorUno = document.getElementById('unoPorUno');
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const proyectarBtn = document.getElementById('proyectarBtn');
    const salirProyectorBtn = document.getElementById('salirProyectorBtn');
    const stageFinca = document.getElementById('stageFinca');
    const reel = document.getElementById('stageReel');
    const reelTrack = document.getElementById('reelTrack');
    const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Colores de las cintas de cosecha (img/cintas.svg) y el dorado de la marca
    const COLORES_FIESTA = ['#f5c518', '#d7263d', '#f08a24', '#7fd44c', '#1e88e5', '#8e4ec6', '#ffffff'];

    const lanzarConfeti = window.confetti
        ? window.confetti.create(document.getElementById('confettiCanvas'), { resize: true, useWorker: true })
        : () => {};

    let sorteando = false;

    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    // ---------- Cantidad ----------

    function cantidadElegida() {
        const otra = Number(cantidadOtra && cantidadOtra.value);
        if (otra) return otra;
        const radio = controls.querySelector('input[name=cantidad]:checked');
        return radio ? Number(radio.value) : 1;
    }

    if (cantidadOtra) {
        cantidadOtra.addEventListener('input', () => {
            controls.querySelectorAll('input[name=cantidad]').forEach((r) => { r.checked = false; });
        });
        controls.querySelectorAll('input[name=cantidad]').forEach((r) => {
            r.addEventListener('change', () => { cantidadOtra.value = ''; });
        });
    }

    // ---------- Escenario ----------

    function mostrarMensaje(texto, meta = '') {
        stage.classList.remove('is-spinning', 'is-winner');
        stagePos.hidden = true;
        stageFinca.hidden = true;
        stageName.textContent = texto;
        stageMeta.textContent = meta;
    }

    // Lista de ganadores: CUE, finca/departamento y distrito
    function metaDe(w) {
        return [`CUE ${w.cue}`, w.departamento, w.distrito].filter(Boolean).join(' · ');
    }

    // Carrete: una columna de nombres que sube rápido y frena hasta detenerse en el final
    // (el ganador, ya decidido por el servidor). Con "reducir movimiento" solo hay una pausa.
    async function girar(nombres, duracion, final) {
        stage.classList.remove('is-winner');
        stage.classList.add('is-spinning');
        stagePos.hidden = true;
        stageFinca.hidden = true;
        stageMeta.textContent = '';

        if (movimientoReducido.matches || !reel.animate) {
            stageName.textContent = '…';
            await sleep(700);
            return;
        }

        const cantidad = Math.max(16, Math.round(duracion / 120));
        const lista = [];
        for (let i = 0; i < cantidad - 1; i++) {
            let nombre = nombres[Math.floor(Math.random() * nombres.length)];
            if (nombres.length > 1 && nombre === lista[lista.length - 1]) nombre = nombres[(nombres.indexOf(nombre) + 1) % nombres.length];
            lista.push(nombre);
        }
        lista.push(final);
        reelTrack.replaceChildren(...lista.map((texto) => {
            const item = document.createElement('div');
            item.className = 'stage__reel-item';
            item.textContent = texto;
            return item;
        }));

        stageName.classList.add('is-hidden');
        reel.hidden = false;
        const alto = reelTrack.firstElementChild.getBoundingClientRect().height;
        const giro = reelTrack.animate(
            [{ transform: 'translateY(0)' }, { transform: `translateY(${-(lista.length - 1) * alto}px)` }],
            { duration: duracion, easing: 'cubic-bezier(.1, .7, .1, 1)', fill: 'forwards' });
        await giro.finished.catch(() => {});
        reel.hidden = true;
        stageName.classList.remove('is-hidden');
    }

    function revelar(w) {
        stage.classList.remove('is-spinning');
        // Reinicia la animación de entrada
        stage.classList.remove('is-winner');
        void stage.offsetWidth;
        stage.classList.add('is-winner');
        stagePos.hidden = false;
        stagePos.textContent = `Ganador #${w.posicion}`;
        stageName.textContent = w.nombre;
        // La finca o departamento es la identidad del ganador en el escenario
        stageFinca.textContent = w.departamento || '';
        stageFinca.hidden = !w.departamento;
        stageMeta.textContent = [w.distrito, w.cue && `CUE ${w.cue}`].filter(Boolean).join(' · ');
        if (movimientoReducido.matches) return;
        lanzarConfeti({ particleCount: 170, spread: 95, origin: { y: 0.62 }, colors: COLORES_FIESTA, scalar: 1.1 });
        setTimeout(() => lanzarConfeti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.8 }, colors: COLORES_FIESTA }), 250);
        setTimeout(() => lanzarConfeti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.8 }, colors: COLORES_FIESTA }), 400);
    }

    // Avisa al servidor qué ganadores ya se mostraron, para que el mural los agregue
    function marcarRevelados(ids) {
        fetch(revelarUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ids }),
            keepalive: true,
        }).catch(() => {}); // Si falla, el mural los muestra igual pasados unos minutos
    }

    // ---------- Lista de ganadores ----------

    function agregarGanador(w) {
        const li = document.createElement('li');
        li.className = 'winner is-new';
        li.dataset.id = w.id;

        const pos = document.createElement('span');
        pos.className = 'winner__pos';
        pos.textContent = w.posicion;

        const body = document.createElement('div');
        body.className = 'winner__body';
        const name = document.createElement('strong');
        name.className = 'winner__name';
        name.textContent = w.nombre;
        const meta = document.createElement('span');
        meta.className = 'winner__meta';
        meta.textContent = metaDe(w);
        body.append(name, meta);
        li.append(pos, body);

        if (quitarUrl) {
            const form = document.createElement('form');
            form.method = 'post';
            form.action = quitarUrl.replace(/\/0\/quitar$/, `/${w.id}/quitar`);
            form.dataset.confirmTitle = `¿Quitar a ${w.nombre}?`;
            form.dataset.confirmOk = 'Quitar ganador';
            form.dataset.confirm = 'Dejará de ser ganador de este sorteo y volverá a participar en sorteos.';
            form.dataset.confirmDanger = '';
            const button = document.createElement('button');
            button.className = 'btn btn--ghost btn--sm winner__remove';
            button.title = 'Quitar ganador';
            button.setAttribute('aria-label', `Quitar a ${w.nombre}`);
            button.innerHTML = '<i class="fa-solid fa-xmark"></i>';
            form.appendChild(button);
            li.appendChild(form);
        }

        lista.appendChild(li);
        sinGanadores.hidden = true;
        numGanadoresEl.textContent = lista.children.length;
    }

    // ---------- Sortear ----------

    async function sortear() {
        if (sorteando || !drawBtn || drawBtn.disabled) return;
        const cantidad = cantidadElegida();
        if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > maximo) {
            mostrarMensaje('Cantidad no válida', `Elige entre 1 y ${maximo} ganadores`);
            return;
        }

        sorteando = true;
        drawBtn.disabled = true;
        controls.classList.add('is-busy');
        app.classList.add('is-sorteando');

        let data;
        try {
            const response = await fetch(sortearUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ cantidad }),
            });
            data = await response.json();
            if (!response.ok || !data.ok) throw new Error(data.mensaje || 'No se pudo sortear');
        } catch (err) {
            mostrarMensaje('No se pudo sortear', err.message === 'Failed to fetch' ? 'Revisa la conexión' : err.message);
            terminar();
            return;
        }

        if (estadoTag && estadoTag.textContent.trim() === 'Sin iniciar') {
            estadoTag.textContent = 'En curso';
            estadoTag.className = 'tag';
        }

        const ganadores = data.ganadores;
        const nombres = data.nombres.length ? data.nombres : ganadores.map((w) => w.nombre);

        if (unoPorUno.checked || ganadores.length === 1) {
            for (let i = 0; i < ganadores.length; i++) {
                await girar(nombres, i === 0 ? 4200 : 2800, ganadores[i].nombre);
                revelar(ganadores[i]);
                marcarRevelados([ganadores[i].id]);
                agregarGanador(ganadores[i]);
                if (i < ganadores.length - 1) await sleep(2600);
            }
        } else {
            const titulo = `¡${ganadores.length} ganadores!`;
            await girar(nombres, 4200, titulo);
            revelar({ posicion: 0, nombre: titulo, cue: '' });
            stagePos.textContent = `Ganadores #${ganadores[0].posicion}–${ganadores[ganadores.length - 1].posicion}`;
            stageMeta.textContent = 'Revisa la lista de ganadores';
            marcarRevelados(ganadores.map((w) => w.id));
            for (const w of ganadores) {
                agregarGanador(w);
                await sleep(120);
            }
        }

        restantesEl.textContent = data.restantes;
        terminar(data.restantes);
    }

    function terminar(restantes) {
        sorteando = false;
        controls.classList.remove('is-busy');
        app.classList.remove('is-sorteando');
        mostrarControles();
        drawBtn.disabled = restantes === 0;
        if (restantes === 0) stageMeta.textContent += ' · Ya no quedan participantes';
    }

    if (drawBtn) drawBtn.addEventListener('click', sortear);

    document.addEventListener('keydown', (e) => {
        const enCampo = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)
            && document.activeElement.type !== 'radio' && document.activeElement.type !== 'checkbox';
        if (e.code === 'Space' && !enCampo && drawBtn) {
            e.preventDefault();
            sortear();
        }
    });

    // ---------- Proyección ----------
    // Toda la pantalla para el escenario (sin menú, "Eliminar" ni ×). Pide pantalla completa al
    // navegador, pero aunque la niegue o se salga con Esc, la vista de proyección se mantiene.
    // La barra de controles se oculta sola tras 3 s sin mover el mouse.
    let temporizadorControles = null;

    function mostrarControles() {
        app.classList.remove('is-quieto');
        clearTimeout(temporizadorControles);
        if (!app.classList.contains('is-proyector')) return;
        temporizadorControles = setTimeout(() => {
            if (!app.contains(document.activeElement) || document.activeElement === document.body
                || document.activeElement === drawBtn) app.classList.add('is-quieto');
        }, 3000);
    }

    function proyectar(activar) {
        app.classList.toggle('is-proyector', activar);
        document.documentElement.classList.toggle('proyectando', activar);
        fullscreenBtn.querySelector('i').className = `fa-solid ${activar ? 'fa-compress' : 'fa-expand'}`;
        fullscreenBtn.setAttribute('aria-label', activar ? 'Salir de la proyección' : 'Proyectar en pantalla completa');
        fullscreenBtn.title = activar ? 'Salir de la proyección' : 'Proyectar';
        if (activar) {
            if (!document.fullscreenElement && app.requestFullscreen) app.requestFullscreen().catch(() => {});
            mostrarControles();
        } else {
            app.classList.remove('is-quieto');
            if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        }
    }

    fullscreenBtn.addEventListener('click', () => proyectar(!app.classList.contains('is-proyector')));
    if (proyectarBtn) proyectarBtn.addEventListener('click', () => proyectar(true));
    if (salirProyectorBtn) salirProyectorBtn.addEventListener('click', () => proyectar(false));

    ['mousemove', 'pointerdown', 'keydown', 'focusin'].forEach((tipo) => app.addEventListener(tipo, mostrarControles));

    document.addEventListener('keydown', (e) => {
        // Esc sale de la proyección (si había pantalla completa, el navegador ya la cerró)
        if (e.key === 'Escape' && app.classList.contains('is-proyector') && !document.fullscreenElement) proyectar(false);
    });
})();
