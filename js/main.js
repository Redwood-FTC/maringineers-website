// Maringineers - scroll animation
//
// The idea: the hero stays pinned while you scroll. A pile of game balls
// sits at the bottom of the screen. As you scroll, the balls roll up and one
// green "pebble" grows from the bottom until it fills the screen. The next
// section is the same green, so the hand-off is seamless.
//
// Libraries (all in /vendor): GSAP for animation, ScrollTrigger to tie it
// to the scrollbar, Lenis for smooth scrolling.

gsap.registerPlugin(ScrollTrigger);

// On phones the browser's address bar slides away as you scroll, which changes
// the screen height. Without this, the pinned hero would jump when that happens.
ScrollTrigger.config({ ignoreMobileResize: true });

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Smooth scrolling ----------
// Lenis smooths the wheel, and tells ScrollTrigger every time the page moves.
if (!prefersReducedMotion) {
    const lenis = new Lenis();
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);

    // Make the in-page links (About, Join...) glide too.
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
        link.addEventListener("click", (event) => {
            const hash = link.getAttribute("href");
            // The hero is pinned while the pebble grows, so scrolling "to the hero"
            // would stop partway. Going to the top means scroll position 0.
            const target = hash === "#top" ? 0 : document.querySelector(hash);
            if (target !== null) {
                event.preventDefault();
                lenis.scrollTo(target);
            }
        });
    });
}

// ---------- The pebble ----------
const hero = document.querySelector(".hero");
const pebble = document.querySelector(".pebble");
const balls = gsap.utils.toArray(".ball");

// How far the pebble has grown: 0 = a ball at the bottom, 1 = fills the screen.
const pebbleState = { grow: 0 };

function drawPebble() {
    const width = hero.clientWidth;
    const height = hero.clientHeight;

    const startRadius = Math.min(width, height) * 0.14; // about the size of the biggest ball
    // The distance from the bottom-middle to the far top corner: the circle must reach it.
    const endRadius = Math.hypot(width / 2, height) + 20;

    const radius = gsap.utils.interpolate(startRadius, endRadius, pebbleState.grow);
    // The center starts a little above the floor (a ball sitting down)
    // and slides to the bottom edge as it grows.
    const centerY = height - startRadius * 0.62 * (1 - pebbleState.grow);

    pebble.style.clipPath = `circle(${radius}px at 50% ${centerY}px)`;
    // The ball holes disappear over the first half of the growth.
    pebble.style.setProperty("--holes", String(1 - Math.min(1, pebbleState.grow * 2)));
}

drawPebble();
window.addEventListener("resize", drawPebble);

if (!prefersReducedMotion) {
    const motion = gsap.matchMedia();

    motion.add("(min-width: 0px)", () => {
        // 1. On load: the balls drop in from above and bounce into the pile.
        if (window.scrollY < 50) {
            gsap.from(balls, {
                y: () => -window.innerHeight * 1.2,
                duration: 1.2,
                ease: "bounce.out",
                stagger: { each: 0.09, from: "random" },
            });
        }

        // 2. On scroll: the hero is pinned, and this timeline is tied to the scrollbar.
        const timeline = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
                trigger: hero,
                start: "top top",
                end: "+=160%", // the animation lasts 1.6 screens of scrolling
                pin: true,
                scrub: 0.6,
            },
        });

        timeline
            // The balls roll up and spin.
            .to(
                balls,
                {
                    yPercent: -60,
                    rotation: (index) => (index % 2 ? 140 : -140),
                    stagger: 0.03,
                    duration: 0.5,
                    ease: "power1.out",
                },
                0
            )
            // The pebble grows over most of the scroll, slow at first and fast at the end.
            .to(pebbleState, { grow: 1, duration: 1, ease: "power2.in", onUpdate: drawPebble }, 0.1)
            // The headline and video get out of the way before the green reaches them.
            .to(".hero-copy", { yPercent: -18, opacity: 0, duration: 0.5 }, 0.2)
            .to(".hero-video", { yPercent: -10, scale: 0.9, opacity: 0, duration: 0.5 }, 0.2);
    });
}

// ---------- Video: respect reduced motion ----------
const video = document.querySelector(".hero-video video");
if (prefersReducedMotion && video) {
    video.removeAttribute("autoplay");
    video.pause();
}

// ---------- Join form ----------
// First try to send the form in the background so the visitor stays on the page.
// If that doesn't work, send it the normal way (the same as the previous site did),
// which opens the form service's own page in a new tab.
const form = document.getElementById("join-form");
const status = document.getElementById("form-status");

form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Sending...";

    try {
        const response = await fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" },
        });

        if (response.ok) {
            form.reset();
            status.textContent = "Sent. We'll be in touch soon.";
            return;
        }
    } catch (error) {
        // Fall through to the normal form submit below.
    }

    status.textContent = "Opening the form in a new tab to finish sending...";
    form.target = "_blank";
    form.submit(); // form.submit() skips this handler, so it can't loop
});
