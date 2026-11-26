// Animaciones al bajar (GSAP + ScrollTrigger).
// Regla: lo que ya se ve al cargar la página nunca se oculta ni se anima; solo entran con
// movimiento los bloques que están más abajo, cuando llegan a la pantalla (una sola vez).
// Sin GSAP, o con "reducir movimiento" activado en el sistema, la página se ve completa y quieta.
(function () {
    'use strict';
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    // Cada grupo entra con su propio carácter: las fotos con más presencia, las filas apenas
    const GRUPOS = [
        // Secciones de las páginas (fotos, sorteos, administración)
        { selector: '.page > section, .container > section, .container > .card, .container > form, .container > .stats',
          desde: { y: 28 }, duracion: 0.8, escalon: 0.08 },
        // Fotos de la galería: suben y se asientan, en cascada
        { selector: '.gallery .tile', desde: { y: 36, scale: 0.94 }, duracion: 0.9, escalon: 0.05 },
        // Filas de tablas y ganadores: un desliz corto, casi imperceptible
        { selector: '.table tbody tr, .winners > li', desde: { y: 12 }, duracion: 0.55, escalon: 0.025 },
    ];

    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const limite = window.innerHeight * 0.95;
        const ocultos = [];

        GRUPOS.forEach((grupo) => {
            const elementos = gsap.utils.toArray(grupo.selector).filter((el) => {
                if (el.getBoundingClientRect().top < limite) return false;       // Ya visible: no se toca
                return !ocultos.some((padre) => padre.contains(el));            // Su sección ya entra animada
            });
            if (!elementos.length) return;
            ocultos.push(...elementos);

            gsap.set(elementos, { autoAlpha: 0, ...grupo.desde });
            ScrollTrigger.batch(elementos, {
                start: 'top 92%',
                once: true,
                onEnter: (lote) => gsap.to(lote, {
                    autoAlpha: 1, y: 0, scale: 1,
                    duration: grupo.duracion,
                    ease: 'expo.out',
                    stagger: grupo.escalon,
                    overwrite: true,
                    clearProps: 'transform,opacity,visibility',
                }),
            });
        });

        // Las fotos tienen proporción fija, pero las fuentes y avisos pueden mover el layout
        window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
    });
})();
