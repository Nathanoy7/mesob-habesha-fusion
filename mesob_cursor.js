(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const INTERACTIVE_SELECTOR = [
        'a',
        'button',
        '[role="button"]',
        'select',
        'summary',
        'label',
        '.cursor-pointer',
        'input[type="submit"]',
        'input[type="button"]',
        'input[type="radio"]',
        'input[type="checkbox"]'
    ].join(', ');
    const TEXT_INPUT_SELECTOR = [
        'input[type="text"]',
        'input[type="email"]',
        'input[type="tel"]',
        'input[type="number"]',
        'input[type="date"]',
        'input[type="search"]',
        'input[type="password"]',
        'input:not([type])',
        'textarea',
        '[contenteditable="true"]'
    ].join(', ');

    const style = document.createElement('style');
    style.id = 'mesob-cursor-styles';
    style.textContent = `
        html.mesob-cursor-active,
        html.mesob-cursor-active * {
            cursor: none !important;
        }

        html.mesob-cursor-active input[type="text"],
        html.mesob-cursor-active input[type="email"],
        html.mesob-cursor-active input[type="tel"],
        html.mesob-cursor-active input[type="number"],
        html.mesob-cursor-active input[type="date"],
        html.mesob-cursor-active input[type="search"],
        html.mesob-cursor-active input[type="password"],
        html.mesob-cursor-active input:not([type]),
        html.mesob-cursor-active textarea,
        html.mesob-cursor-active [contenteditable="true"] {
            cursor: text !important;
        }

        #mesob-cursor-aura,
        #mesob-cursor,
        .mesob-cursor-ripple {
            position: fixed;
            top: 0;
            left: 0;
            pointer-events: none;
            z-index: 99999;
            will-change: transform, opacity;
        }

        #mesob-cursor-aura {
            width: 34px;
            height: 34px;
            border-radius: 9999px;
            background: radial-gradient(circle, rgba(244, 190, 85, 0.22) 0%, rgba(234, 105, 68, 0.1) 55%, transparent 75%);
            border: 1px solid rgba(244, 190, 85, 0.38);
            opacity: 0;
            transition: width 220ms ease, height 220ms ease, margin 220ms ease, border-color 220ms ease, background 220ms ease, opacity 180ms ease;
        }

        #mesob-cursor-aura.is-visible {
            opacity: 1;
        }

        #mesob-cursor-aura.is-hovering {
            width: 46px;
            height: 46px;
            margin-left: -6px;
            margin-top: -6px;
            border-color: rgba(244, 190, 85, 0.72);
            background: radial-gradient(circle, rgba(244, 190, 85, 0.3) 0%, rgba(234, 105, 68, 0.14) 55%, transparent 78%);
        }

        #mesob-cursor-aura.is-hidden {
            opacity: 0 !important;
        }

        #mesob-cursor {
            width: 36px;
            height: 42px;
            opacity: 0;
            transition: opacity 150ms ease;
            filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.55));
        }

        #mesob-cursor.is-visible {
            opacity: 1;
        }

        #mesob-cursor.is-hidden {
            opacity: 0 !important;
        }

        #mesob-cursor-inner {
            width: 100%;
            height: 100%;
            transform-origin: 18px 4px;
            transition: transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        #mesob-cursor-float {
            transform-origin: 18px 24px;
            animation: mesob-float 2.8s ease-in-out infinite;
        }

        #mesob-cursor.is-pressed #mesob-cursor-inner {
            transform: scale(0.88);
        }

        #mesob-lid {
            transform-origin: 18px 18px;
            transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
        }

        #mesob-cursor.is-hovering #mesob-lid {
            transform: translate(-1px, -6px) rotate(-11deg);
        }

        #mesob-feast {
            opacity: 0;
            transition: opacity 220ms ease;
        }

        #mesob-cursor.is-hovering #mesob-feast {
            opacity: 1;
        }

        #mesob-steam {
            opacity: 0;
            transition: opacity 220ms ease;
        }

        #mesob-cursor.is-hovering #mesob-steam {
            opacity: 1;
        }

        #mesob-cursor.is-hovering .mesob-steam-wisp {
            animation: mesob-steam-rise 1.5s ease-in-out infinite;
        }

        #mesob-cursor.is-hovering .mesob-steam-wisp.delay-1 {
            animation-delay: 0.35s;
        }

        #mesob-cursor.is-hovering .mesob-steam-wisp.delay-2 {
            animation-delay: 0.7s;
        }

        .mesob-cursor-ripple {
            width: 28px;
            height: 28px;
            margin-left: -14px;
            margin-top: -14px;
            border-radius: 9999px;
            border: 1.5px solid rgba(244, 190, 85, 0.85);
            box-shadow: 0 0 12px rgba(234, 105, 68, 0.4);
            animation: mesob-ripple-expand 450ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes mesob-float {
            0%, 100% {
                transform: translateY(0px) rotate(0deg);
            }
            50% {
                transform: translateY(-1.5px) rotate(1.2deg);
            }
        }

        @keyframes mesob-steam-rise {
            0% {
                opacity: 0;
                transform: translateY(2px) scale(0.85);
            }
            45% {
                opacity: 0.9;
            }
            100% {
                opacity: 0;
                transform: translateY(-5px) scale(1.1);
            }
        }

        @keyframes mesob-ripple-expand {
            0% {
                opacity: 0.95;
                transform: scale(0.35);
            }
            100% {
                opacity: 0;
                transform: scale(1.75);
            }
        }

        @media (prefers-reduced-motion: reduce) {
            #mesob-cursor-float,
            #mesob-cursor.is-hovering .mesob-steam-wisp {
                animation: none !important;
            }
            .mesob-cursor-ripple {
                display: none !important;
            }
        }
    `;
    document.head.appendChild(style);

    const aura = document.createElement('div');
    aura.id = 'mesob-cursor-aura';
    aura.setAttribute('aria-hidden', 'true');

    const cursor = document.createElement('div');
    cursor.id = 'mesob-cursor';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = `
        <div id="mesob-cursor-inner">
            <svg width="36" height="42" viewBox="0 0 36 42" fill="none" xmlns="http://www.w3.org/2000/svg">
                <g id="mesob-cursor-float">
                    <!-- Woven Hourglass Pedestal Base -->
                    <g id="mesob-base">
                        <path d="M11 26 L25 26 L22.5 31.5 L26.5 38.5 C26.8 39.2 26.3 40 25.5 40 L10.5 40 C9.7 40 9.2 39.2 9.5 38.5 L13.5 31.5 Z"
                              fill="#f5e8cf" stroke="#3b261d" stroke-width="0.9"/>
                        <!-- Woven base stripes -->
                        <path d="M12.2 28.5 L23.8 28.5" stroke="#d94126" stroke-width="1.3" stroke-linecap="round"/>
                        <path d="M13.5 31.5 L22.5 31.5" stroke="#f4be55" stroke-width="1.4" stroke-linecap="round"/>
                        <path d="M11.8 34.8 L24.2 34.8" stroke="#229954" stroke-width="1.2" stroke-linecap="round"/>
                        <path d="M10.2 38 L25.8 38" stroke="#d94126" stroke-width="1.5" stroke-linecap="round"/>
                        <!-- Pedestal basket rim -->
                        <ellipse cx="18" cy="24.8" rx="12.5" ry="3.2" fill="#efe0c2" stroke="#d94126" stroke-width="1.3"/>
                        <ellipse cx="18" cy="24.6" rx="10.4" ry="2.2" fill="#2b1e18"/>
                    </g>

                    <!-- Injera & Colorful Wot Feast (revealed on hover) -->
                    <g id="mesob-feast">
                        <ellipse cx="18" cy="24.2" rx="9.5" ry="2.1" fill="#e6cfa3"/>
                        <circle cx="14.5" cy="24" r="1.25" fill="#d94126"/>
                        <circle cx="18" cy="23.6" r="1.35" fill="#f4be55"/>
                        <circle cx="21.4" cy="24.1" r="1.2" fill="#229954"/>
                        <circle cx="17.8" cy="24.8" r="1.05" fill="#fff6e5"/>
                    </g>

                    <!-- Rising Aroma Wisps (revealed on hover) -->
                    <g id="mesob-steam">
                        <path class="mesob-steam-wisp" d="M14.5 22.5 C13.7 20.8 15.2 19.6 14.4 18" stroke="#f4be55" stroke-width="1.1" stroke-linecap="round" fill="none"/>
                        <path class="mesob-steam-wisp delay-1" d="M18 22 C17.3 20.2 18.8 18.8 18 17" stroke="#ffdea7" stroke-width="1.15" stroke-linecap="round" fill="none"/>
                        <path class="mesob-steam-wisp delay-2" d="M21.4 22.6 C20.7 20.9 22.1 19.7 21.3 18.1" stroke="#ea6944" stroke-width="1.05" stroke-linecap="round" fill="none"/>
                    </g>

                    <!-- Conical Woven Lid (lifts on hover) -->
                    <g id="mesob-lid">
                        <!-- Main cone body -->
                        <path d="M15.2 8.2 L20.8 8.2 L30.2 23.6 C30.5 24.2 30.1 24.8 29.4 24.8 L6.6 24.8 C5.9 24.8 5.5 24.2 5.8 23.6 Z"
                              fill="#f5e8cf" stroke="#3b261d" stroke-width="0.9" stroke-linejoin="round"/>
                        <!-- Traditional vertical woven pattern bands -->
                        <path d="M16.6 8.6 L12.5 24.2" stroke="#d94126" stroke-width="1.6" stroke-linecap="round"/>
                        <path d="M18 8.6 L18 24.2" stroke="#f4be55" stroke-width="1.7" stroke-linecap="round"/>
                        <path d="M19.4 8.6 L23.5 24.2" stroke="#229954" stroke-width="1.6" stroke-linecap="round"/>
                        <!-- Concentric woven basket ridges -->
                        <path d="M13.2 12.2 Q18 13.2 22.8 12.2" stroke="#3b261d" stroke-opacity="0.35" stroke-width="0.8" fill="none"/>
                        <path d="M10.8 16.2 Q18 17.5 25.2 16.2" stroke="#3b261d" stroke-opacity="0.35" stroke-width="0.8" fill="none"/>
                        <path d="M8.3 20.2 Q18 21.8 27.7 20.2" stroke="#3b261d" stroke-opacity="0.35" stroke-width="0.8" fill="none"/>
                        <!-- Red woven rim trim -->
                        <path d="M6.2 24.1 Q18 26.2 29.8 24.1" stroke="#d94126" stroke-width="2" stroke-linecap="round" fill="none"/>
                        <!-- Top Finial Handle -->
                        <rect x="14.9" y="2.2" width="6.2" height="6.2" rx="1.5" fill="#f5e8cf" stroke="#3b261d" stroke-width="0.85"/>
                        <path d="M15.3 4.4 L20.7 4.4" stroke="#d94126" stroke-width="1.15"/>
                        <path d="M15.3 6.5 L20.7 6.5" stroke="#229954" stroke-width="1.05"/>
                        <!-- Pinpoint cursor apex -->
                        <circle cx="18" cy="2.3" r="1.45" fill="#f4be55" stroke="#181210" stroke-width="0.65"/>
                    </g>
                </g>
            </svg>
        </div>
    `;

    function mountCursor() {
        if (document.body.contains(cursor)) return;
        document.body.appendChild(aura);
        document.body.appendChild(cursor);
    }

    if (document.body) {
        mountCursor();
    } else {
        document.addEventListener('DOMContentLoaded', mountCursor, { once: true });
    }

    let isActivated = false;
    let isVisible = false;
    let isHiddenForTarget = false;
    let mouseX = -100;
    let mouseY = -100;
    let auraX = -100;
    let auraY = -100;
    let rafId = null;

    function updateCursorPosition() {
        cursor.style.transform = `translate3d(${mouseX - 18}px, ${mouseY - 2}px, 0)`;
    }

    function animateAura() {
        const dx = mouseX - auraX;
        const dy = mouseY - auraY;

        if (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2) {
            auraX = mouseX;
            auraY = mouseY;
            aura.style.transform = `translate3d(${auraX - 17}px, ${auraY - 17}px, 0)`;
            rafId = null;
            return;
        }

        auraX += dx * 0.22;
        auraY += dy * 0.22;
        aura.style.transform = `translate3d(${auraX - 17}px, ${auraY - 17}px, 0)`;
        rafId = window.requestAnimationFrame(animateAura);
    }

    function scheduleAura() {
        if (rafId === null) {
            rafId = window.requestAnimationFrame(animateAura);
        }
    }

    function setVisibility(visible) {
        isVisible = visible;
        cursor.classList.toggle('is-visible', visible);
        aura.classList.toggle('is-visible', visible);
    }

    function updateTargetState(target) {
        const el = target && target.nodeType === 1 ? target : null;
        const hideTarget = Boolean(el && (el.closest(TEXT_INPUT_SELECTOR) || el.tagName === 'IFRAME'));

        if (hideTarget !== isHiddenForTarget) {
            isHiddenForTarget = hideTarget;
            cursor.classList.toggle('is-hidden', hideTarget);
            aura.classList.toggle('is-hidden', hideTarget);
        }

        const isInteractive = !hideTarget && Boolean(el && el.closest(INTERACTIVE_SELECTOR));
        cursor.classList.toggle('is-hovering', isInteractive);
        aura.classList.toggle('is-hovering', isInteractive);
    }

    function spawnRipple(x, y) {
        if (reducedMotionQuery.matches || isHiddenForTarget || !isVisible || !document.body) return;
        const ripple = document.createElement('div');
        ripple.className = 'mesob-cursor-ripple';
        ripple.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        document.body.appendChild(ripple);

        const cleanup = () => {
            if (ripple.parentNode) ripple.parentNode.removeChild(ripple);
        };
        ripple.addEventListener('animationend', cleanup, { once: true });
        window.setTimeout(cleanup, 550);
    }

    document.addEventListener('pointermove', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;

        if (!isActivated) {
            isActivated = true;
            document.documentElement.classList.add('mesob-cursor-active');
            auraX = e.clientX;
            auraY = e.clientY;
        }

        mouseX = e.clientX;
        mouseY = e.clientY;
        updateCursorPosition();
        scheduleAura();

        if (!isVisible) setVisibility(true);
        updateTargetState(e.target);
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        if (!isActivated) return;
        cursor.classList.add('is-pressed');
        spawnRipple(e.clientX, e.clientY);
    }, { passive: true });

    document.addEventListener('pointerup', () => {
        cursor.classList.remove('is-pressed');
    }, { passive: true });

    document.addEventListener('mouseleave', () => {
        setVisibility(false);
        cursor.classList.remove('is-pressed', 'is-hovering');
        aura.classList.remove('is-hovering');
    });

    window.addEventListener('blur', () => {
        setVisibility(false);
        cursor.classList.remove('is-pressed', 'is-hovering');
        aura.classList.remove('is-hovering');
    });
})();
