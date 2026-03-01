/* ============================================
   CHILLZONE — JavaScript Physics & Interactions
   Features: Anti-gravity physics, drag system,
   scroll animations, particle effects
   ============================================ */

'use strict';

// ── Configuration ──
const CONFIG = {
    physics: {
        gravity: 0.3,
        friction: 0.98,
        bounce: 0.65,
        dragSmoothing: 0.15,
        floatAmplitude: 2,
        floatSpeed: 0.02,
    },
    animation: {
        scrollRevealThreshold: 0.15,
        counterSpeed: 40,
        parallaxFactor: 0.3,
    },
    preloader: {
        minDuration: 1800,
    },
};

// ── Utility Functions ──
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const clamp = (val, min, max) => Math.min(Math.max(val, min), max);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (min, max) => Math.random() * (max - min) + min;

// ── STATE ──
const state = {
    mouse: { x: 0, y: 0 },
    scroll: 0,
    isAntiGravity: false,
    isDragging: false,
    dragTarget: null,
    dragOffset: { x: 0, y: 0 },
    physicsObjects: [],
    animationFrame: null,
    time: 0,
};

// ══════════════════════════════════
//  PRELOADER
// ══════════════════════════════════
function initPreloader() {
    const preloader = $('#preloader');
    const startTime = Date.now();

    window.addEventListener('load', () => {
        const elapsed = Date.now() - startTime;
        const remaining = Math.max(0, CONFIG.preloader.minDuration - elapsed);

        setTimeout(() => {
            preloader.classList.add('hidden');
            // Start entrance animations after preloader
            setTimeout(() => initEntranceAnimations(), 300);
        }, remaining);
    });
}

// ══════════════════════════════════
//  CURSOR GLOW EFFECT
// ══════════════════════════════════
function initCursorGlow() {
    const glow = $('#cursor-glow');
    let isVisible = false;

    document.addEventListener('mousemove', (e) => {
        state.mouse.x = e.clientX;
        state.mouse.y = e.clientY;

        if (!isVisible) {
            glow.classList.add('active');
            isVisible = true;
        }

        requestAnimationFrame(() => {
            glow.style.left = e.clientX + 'px';
            glow.style.top = e.clientY + 'px';
        });
    });

    document.addEventListener('mouseleave', () => {
        glow.classList.remove('active');
        isVisible = false;
    });
}

// ══════════════════════════════════
//  NAVIGATION
// ══════════════════════════════════
function initNavigation() {
    const navbar = $('#navbar');
    const hamburger = $('#hamburger');
    const navLinks = $('#nav-links');
    const links = $$('.nav-link');

    // Scroll behavior for navbar
    let lastScroll = 0;
    window.addEventListener('scroll', () => {
        state.scroll = window.scrollY;

        if (state.scroll > 80) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }

        lastScroll = state.scroll;
    });

    // Active section tracking
    const sections = $$('section[id]');
    const observerOptions = {
        rootMargin: '-30% 0px -70% 0px',
        threshold: 0,
    };

    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                links.forEach((link) => link.classList.remove('active'));
                const activeLink = $(`.nav-link[data-section="${entry.target.id}"]`);
                if (activeLink) activeLink.classList.add('active');
            }
        });
    }, observerOptions);

    sections.forEach((section) => sectionObserver.observe(section));

    // Hamburger toggle
    hamburger.addEventListener('click', () => {
        hamburger.classList.toggle('active');
        navLinks.classList.toggle('active');
    });

    // Close menu on link click
    links.forEach((link) => {
        link.addEventListener('click', () => {
            hamburger.classList.remove('active');
            navLinks.classList.remove('active');
        });
    });
}

// ══════════════════════════════════
//  ANTI-GRAVITY PHYSICS ENGINE
// ══════════════════════════════════

class PhysicsBody {
    constructor(element) {
        this.el = element;
        this.mass = parseFloat(element.dataset.mass) || 1;

        // Position - get from CSS custom properties
        const rect = element.getBoundingClientRect();
        this.x = rect.left + rect.width / 2;
        this.y = rect.top + rect.height / 2;
        this.width = rect.width;
        this.height = rect.height;

        // Velocity
        this.vx = rand(-2, 2);
        this.vy = rand(-1, -4);

        // Float animation offset
        this.floatOffset = rand(0, Math.PI * 2);
        this.floatAmpX = rand(1, 3);
        this.floatAmpY = rand(1, 3);

        // State
        this.isDragged = false;
        this.isPhysicsActive = false;

        // Store original position
        this.originalX = this.x;
        this.originalY = this.y;
    }

    updateBounds() {
        const rect = this.el.getBoundingClientRect();
        this.width = rect.width;
        this.height = rect.height;
    }

    applyPhysics(dt) {
        if (this.isDragged || !this.isPhysicsActive) return;

        const { gravity, friction, bounce } = CONFIG.physics;
        const heroSection = $('#hero');
        const heroRect = heroSection.getBoundingClientRect();

        // Apply gravity
        this.vy += gravity * this.mass;

        // Apply friction
        this.vx *= friction;
        this.vy *= friction;

        // Update position
        this.x += this.vx;
        this.y += this.vy;

        // Boundary collisions (within hero section)
        const minX = heroRect.left + this.width / 2;
        const maxX = heroRect.right - this.width / 2;
        const minY = heroRect.top + this.height / 2;
        const maxY = heroRect.bottom - this.height / 2;

        if (this.x <= minX) {
            this.x = minX;
            this.vx = Math.abs(this.vx) * bounce;
        }
        if (this.x >= maxX) {
            this.x = maxX;
            this.vx = -Math.abs(this.vx) * bounce;
        }
        if (this.y <= minY) {
            this.y = minY;
            this.vy = Math.abs(this.vy) * bounce;
        }
        if (this.y >= maxY) {
            this.y = maxY;
            this.vy = -Math.abs(this.vy) * bounce;

            // Damping when hitting the ground
            if (Math.abs(this.vy) < 0.5) {
                this.vy = 0;
            }
        }
    }

    applyFloat(time) {
        if (this.isDragged || this.isPhysicsActive) return;

        const { floatAmplitude, floatSpeed } = CONFIG.physics;
        const dx = Math.sin(time * floatSpeed + this.floatOffset) * this.floatAmpX * floatAmplitude;
        const dy = Math.cos(time * floatSpeed * 0.7 + this.floatOffset) * this.floatAmpY * floatAmplitude;

        this.x = this.originalX + dx;
        this.y = this.originalY + dy;
    }

    render() {
        this.el.style.position = 'fixed';
        this.el.style.left = (this.x - this.width / 2) + 'px';
        this.el.style.top = (this.y - this.height / 2) + 'px';
        this.el.style.transition = 'none';
    }
}

function initPhysics() {
    const draggables = $$('.draggable');

    // Wait a moment for elements to be positioned by CSS
    setTimeout(() => {
        draggables.forEach((el) => {
            const body = new PhysicsBody(el);
            state.physicsObjects.push(body);
        });

        // Start the physics loop
        physicsLoop();
    }, 2500);
}

function physicsLoop() {
    state.time++;

    state.physicsObjects.forEach((body) => {
        if (state.isAntiGravity) {
            body.isPhysicsActive = true;
            body.applyPhysics(1);
        } else {
            body.isPhysicsActive = false;
            body.applyFloat(state.time);
        }
        body.render();
    });

    state.animationFrame = requestAnimationFrame(physicsLoop);
}

// ══════════════════════════════════
//  DRAG SYSTEM
// ══════════════════════════════════
function initDragSystem() {
    const draggables = $$('.draggable');

    const getEventPos = (e) => {
        if (e.touches) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
        return { x: e.clientX, y: e.clientY };
    };

    const onDragStart = (e) => {
        e.preventDefault();
        const pos = getEventPos(e);

        // Find the physics body for this element
        const target = e.target.closest('.draggable');
        if (!target) return;

        const body = state.physicsObjects.find((b) => b.el === target);
        if (!body) return;

        state.isDragging = true;
        state.dragTarget = body;
        body.isDragged = true;
        body.vx = 0;
        body.vy = 0;

        state.dragOffset.x = pos.x - body.x;
        state.dragOffset.y = pos.y - body.y;

        target.style.zIndex = '100';
        target.style.transform = 'scale(1.15)';
        target.style.filter = 'drop-shadow(0 0 25px rgba(168, 85, 247, 0.8))';
    };

    const onDragMove = (e) => {
        if (!state.isDragging || !state.dragTarget) return;
        e.preventDefault();

        const pos = getEventPos(e);
        const body = state.dragTarget;

        // Track velocity for throw effect
        const prevX = body.x;
        const prevY = body.y;

        body.x = pos.x - state.dragOffset.x;
        body.y = pos.y - state.dragOffset.y;

        body.vx = (body.x - prevX) * 0.4;
        body.vy = (body.y - prevY) * 0.4;
    };

    const onDragEnd = () => {
        if (!state.isDragging || !state.dragTarget) return;

        const body = state.dragTarget;
        body.isDragged = false;
        body.el.style.zIndex = '3';
        body.el.style.transform = 'scale(1)';
        body.el.style.filter = 'drop-shadow(0 0 15px rgba(168, 85, 247, 0.4))';

        // If not in anti-gravity mode, snap back
        if (!state.isAntiGravity) {
            body.originalX = body.x;
            body.originalY = body.y;
        }

        state.isDragging = false;
        state.dragTarget = null;
    };

    // Mouse events
    draggables.forEach((el) => {
        el.addEventListener('mousedown', onDragStart);
        el.addEventListener('touchstart', onDragStart, { passive: false });
    });

    document.addEventListener('mousemove', onDragMove);
    document.addEventListener('touchmove', onDragMove, { passive: false });
    document.addEventListener('mouseup', onDragEnd);
    document.addEventListener('touchend', onDragEnd);
}

// ══════════════════════════════════
//  ANTI-GRAVITY TOGGLE
// ══════════════════════════════════
function initAntiGravityToggle() {
    const toggle = $('#antigravity-toggle');

    toggle.addEventListener('click', () => {
        state.isAntiGravity = !state.isAntiGravity;
        toggle.classList.toggle('active');

        if (state.isAntiGravity) {
            // Activate physics - give objects random upward velocity
            state.physicsObjects.forEach((body) => {
                body.isPhysicsActive = true;
                body.vx = rand(-5, 5);
                body.vy = rand(-8, -3);
            });
        } else {
            // Deactivate physics - start floating again
            state.physicsObjects.forEach((body) => {
                body.isPhysicsActive = false;
                body.originalX = body.x;
                body.originalY = body.y;
            });
        }
    });
}

// ══════════════════════════════════
//  SCROLL REVEAL ANIMATIONS
// ══════════════════════════════════
function initScrollReveal() {
    const elements = $$('.scroll-reveal');

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry, index) => {
                if (entry.isIntersecting) {
                    // Add stagger delay
                    const siblings = entry.target.parentElement
                        ? $$('.scroll-reveal', entry.target.parentElement)
                        : [];
                    const siblingIndex = siblings.indexOf(entry.target);
                    const delay = siblingIndex * 100;

                    setTimeout(() => {
                        entry.target.classList.add('revealed');
                    }, delay);

                    observer.unobserve(entry.target);
                }
            });
        },
        {
            threshold: CONFIG.animation.scrollRevealThreshold,
            rootMargin: '0px 0px -50px 0px',
        }
    );

    elements.forEach((el) => observer.observe(el));
}

// ══════════════════════════════════
//  COUNTER ANIMATION
// ══════════════════════════════════
function initCounters() {
    const counters = $$('.stat-number[data-target]');

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    animateCounter(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.5 }
    );

    counters.forEach((counter) => observer.observe(counter));
}

function animateCounter(element) {
    const target = parseInt(element.dataset.target);
    const duration = 2000;
    const start = performance.now();
    const startVal = 0;

    function update(currentTime) {
        const elapsed = currentTime - start;
        const progress = Math.min(elapsed / duration, 1);

        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(startVal + (target - startVal) * eased);

        element.textContent = current;

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

// ══════════════════════════════════
//  PARALLAX SCROLLING
// ══════════════════════════════════
function initParallax() {
    const ambienceSection = $('#ambience');
    const layers = $$('.parallax-layer');

    window.addEventListener('scroll', () => {
        if (!ambienceSection) return;

        const rect = ambienceSection.getBoundingClientRect();
        const sectionTop = rect.top;
        const windowHeight = window.innerHeight;

        // Only apply parallax when section is near viewport
        if (sectionTop < windowHeight && sectionTop > -rect.height) {
            const scrollProgress = (windowHeight - sectionTop) / (windowHeight + rect.height);

            layers.forEach((layer, index) => {
                const speed = (index + 1) * CONFIG.animation.parallaxFactor;
                const yOffset = (scrollProgress - 0.5) * 100 * speed;
                layer.style.transform = `translateY(${yOffset}px)`;
            });
        }
    });
}

// ══════════════════════════════════
//  MENU FILTER
// ══════════════════════════════════
function initMenuFilter() {
    const filterBtns = $$('.filter-btn');
    const menuCards = $$('.menu-card');

    filterBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
            // Update active button
            filterBtns.forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');

            const filter = btn.dataset.filter;

            menuCards.forEach((card, index) => {
                const categories = card.dataset.category || '';

                if (filter === 'all' || categories.includes(filter)) {
                    card.classList.remove('hidden-card');
                    card.style.animation = `fadeInCard 0.5s var(--ease-out) ${index * 0.08}s both`;
                } else {
                    card.classList.add('hidden-card');
                }
            });
        });
    });
}

// Inject filter animation keyframes
const filterStyle = document.createElement('style');
filterStyle.textContent = `
    @keyframes fadeInCard {
        from { opacity: 0; transform: translateY(20px) scale(0.95); }
        to { opacity: 1; transform: translateY(0) scale(1); }
    }
`;
document.head.appendChild(filterStyle);

// ══════════════════════════════════
//  CONTACT FORM
// ══════════════════════════════════
function initContactForm() {
    const form = $('#contact-form');
    const success = $('#form-success');

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        // Simulate submit (would be API call in production)
        const submitBtn = $('#submit-btn');
        submitBtn.querySelector('.btn-text').textContent = 'Sending...';
        submitBtn.disabled = true;

        setTimeout(() => {
            form.reset();
            submitBtn.querySelector('.btn-text').textContent = 'Send Message';
            submitBtn.disabled = false;
            success.classList.add('show');

            setTimeout(() => {
                success.classList.remove('show');
            }, 4000);
        }, 1500);
    });
}

// ══════════════════════════════════
//  SMOOTH SCROLL LINKS
// ══════════════════════════════════
function initSmoothScroll() {
    $$('a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
            const targetId = link.getAttribute('href');
            if (targetId === '#') return;

            const target = $(targetId);
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });

    // Explore Menu button
    const exploreBtn = $('#hero-explore-btn');
    if (exploreBtn) {
        exploreBtn.addEventListener('click', () => {
            $('#menu').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }
}

// ══════════════════════════════════
//  ENTRANCE ANIMATIONS
// ══════════════════════════════════
function initEntranceAnimations() {
    // Trigger hero animations after preloader
    const heroElements = $$('.hero-content .animate-reveal');
    heroElements.forEach((el, i) => {
        el.style.animationDelay = `${0.2 + i * 0.15}s`;
    });
}

// ══════════════════════════════════
//  PARTICLE TRAIL ON CANVAS
// ══════════════════════════════════
function initParticleTrail() {
    const canvas = $('#physics-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let particles = [];
    let canvasWidth, canvasHeight;

    function resizeCanvas() {
        const hero = $('#hero');
        canvasWidth = hero.offsetWidth;
        canvasHeight = hero.offsetHeight;
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    class Particle {
        constructor(x, y) {
            this.x = x;
            this.y = y;
            this.size = rand(2, 5);
            this.speedX = rand(-1, 1);
            this.speedY = rand(-1, 1);
            this.life = 1;
            this.decay = rand(0.01, 0.03);
            this.hue = rand(260, 300); // Purple range
        }

        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            this.life -= this.decay;
            this.size *= 0.98;
        }

        draw() {
            ctx.save();
            ctx.globalAlpha = this.life;
            ctx.fillStyle = `hsla(${this.hue}, 80%, 60%, ${this.life})`;
            ctx.shadowBlur = 15;
            ctx.shadowColor = `hsla(${this.hue}, 80%, 60%, 0.5)`;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    // Ambient floating particles
    function createAmbientParticle() {
        const x = rand(0, canvasWidth);
        const y = rand(0, canvasHeight);
        const p = new Particle(x, y);
        p.size = rand(1, 3);
        p.speedX = rand(-0.3, 0.3);
        p.speedY = rand(-0.5, -0.1);
        p.decay = rand(0.003, 0.008);
        p.hue = rand(220, 310);
        particles.push(p);
    }

    function animate() {
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);

        // Create ambient particles
        if (particles.length < 50 && Math.random() < 0.3) {
            createAmbientParticle();
        }

        // Update and draw
        particles = particles.filter((p) => {
            p.update();
            p.draw();
            return p.life > 0 && p.size > 0.2;
        });

        requestAnimationFrame(animate);
    }

    animate();

    // Add particles on mouse move in hero
    const hero = $('#hero');
    hero.addEventListener('mousemove', (e) => {
        const rect = hero.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        if (Math.random() < 0.3) {
            particles.push(new Particle(x, y));
        }
    });
}

// ══════════════════════════════════
//  BUTTON INTERACTIONS
// ══════════════════════════════════
function initButtonEffects() {
    const glowBtns = $$('.glow-btn');

    glowBtns.forEach((btn) => {
        btn.addEventListener('mouseenter', () => {
            btn.style.transform = 'translateY(-3px) scale(1.02)';
        });

        btn.addEventListener('mouseleave', () => {
            btn.style.transform = '';
        });

        // Ripple effect on click
        btn.addEventListener('click', (e) => {
            const ripple = document.createElement('span');
            const rect = btn.getBoundingClientRect();
            const size = Math.max(rect.width, rect.height);
            const x = e.clientX - rect.left - size / 2;
            const y = e.clientY - rect.top - size / 2;

            ripple.style.cssText = `
                position: absolute;
                width: ${size}px;
                height: ${size}px;
                left: ${x}px;
                top: ${y}px;
                border-radius: 50%;
                background: rgba(255, 255, 255, 0.2);
                transform: scale(0);
                animation: rippleEffect 0.6s ease-out forwards;
                pointer-events: none;
            `;

            btn.appendChild(ripple);
            setTimeout(() => ripple.remove(), 600);
        });
    });

    // Add ripple keyframe
    const rippleStyle = document.createElement('style');
    rippleStyle.textContent = `
        @keyframes rippleEffect {
            to { transform: scale(4); opacity: 0; }
        }
    `;
    document.head.appendChild(rippleStyle);
}

// ══════════════════════════════════
//  MAGNETIC EFFECT ON CARDS
// ══════════════════════════════════
function initMagneticCards() {
    const cards = $$('.menu-card, .ambience-card');

    cards.forEach((card) => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;

            const rotateX = ((y - centerY) / centerY) * -5;
            const rotateY = ((x - centerX) / centerX) * 5;

            card.style.transform = `perspective(600px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-8px)`;

            // Move card glow
            const glowEl = card.querySelector('.card-glow');
            if (glowEl) {
                glowEl.style.left = `${x - rect.width}px`;
                glowEl.style.top = `${y - rect.height}px`;
            }
        });

        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });
}

// ══════════════════════════════════
//  TEXT SCRAMBLE EFFECT (for headings)
// ══════════════════════════════════
class TextScramble {
    constructor(el) {
        this.el = el;
        this.chars = '!<>-_\\/[]{}—=+*^?#_';
        this.queue = [];
        this.frame = 0;
        this.frameRequest = null;
        this.resolve = null;
    }

    setText(newText) {
        const oldText = this.el.innerText;
        const length = Math.max(oldText.length, newText.length);
        const promise = new Promise((resolve) => (this.resolve = resolve));
        this.queue = [];

        for (let i = 0; i < length; i++) {
            const from = oldText[i] || '';
            const to = newText[i] || '';
            const start = Math.floor(Math.random() * 40);
            const end = start + Math.floor(Math.random() * 40);
            this.queue.push({ from, to, start, end });
        }

        cancelAnimationFrame(this.frameRequest);
        this.frame = 0;
        this.update();
        return promise;
    }

    update() {
        let output = '';
        let complete = 0;

        for (let i = 0; i < this.queue.length; i++) {
            let { from, to, start, end, char } = this.queue[i];

            if (this.frame >= end) {
                complete++;
                output += to;
            } else if (this.frame >= start) {
                if (!char || Math.random() < 0.28) {
                    char = this.chars[Math.floor(Math.random() * this.chars.length)];
                    this.queue[i].char = char;
                }
                output += `<span style="color: var(--neon-purple); opacity: 0.6;">${char}</span>`;
            } else {
                output += from;
            }
        }

        this.el.innerHTML = output;

        if (complete === this.queue.length) {
            this.resolve();
        } else {
            this.frameRequest = requestAnimationFrame(() => this.update());
            this.frame++;
        }
    }
}

// ══════════════════════════════════
//  SCROLL INDICATOR HIDE
// ══════════════════════════════════
function initScrollIndicator() {
    const indicator = $('#scroll-indicator');

    window.addEventListener('scroll', () => {
        if (window.scrollY > 100) {
            indicator.style.opacity = '0';
            indicator.style.pointerEvents = 'none';
        } else {
            indicator.style.opacity = '1';
            indicator.style.pointerEvents = 'auto';
        }
    });
}

// ══════════════════════════════════
//  NAVBAR LINK SMOOTH UNDERLINE
// ══════════════════════════════════
function initNavHoverEffects() {
    const navLinks = $$('.nav-link');

    navLinks.forEach((link) => {
        link.addEventListener('mouseenter', () => {
            link.style.transition = 'all 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
        });
    });
}

// ══════════════════════════════════
//  INITIALIZE EVERYTHING
// ══════════════════════════════════
function init() {
    initPreloader();
    initCursorGlow();
    initNavigation();
    initSmoothScroll();
    initScrollReveal();
    initCounters();
    initParallax();
    initMenuFilter();
    initContactForm();
    initButtonEffects();
    initMagneticCards();
    initScrollIndicator();
    initNavHoverEffects();
    initParticleTrail();

    // Delay physics to let CSS animations finish
    setTimeout(() => {
        initPhysics();
        initDragSystem();
        initAntiGravityToggle();
    }, 500);
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Log for developer reference
console.log(
    '%c☕ CHILLZONE %c— Coffee. Vibes. Energy.',
    'background: linear-gradient(135deg, #a855f7, #3b82f6); color: white; padding: 8px 16px; border-radius: 4px; font-size: 14px; font-weight: bold;',
    'color: #a855f7; padding: 8px; font-size: 12px;'
);
