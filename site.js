// Sine Grand, the web site: one middle C put together from sine waves, picking a sound for the piano at the top, and parts that come in as they are reached.
{
const $ = id => document.getElementById(id), root = document.documentElement, frame = $("piano"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
root.classList.add("js");

// ── the piano: the keys of the computer belong to it while it is in sight, and to the page when it is not
let seen = true; const arm = () => { if (seen && document.activeElement === document.body) frame.focus({ preventScroll: true }); };
new IntersectionObserver(([e]) => { seen = e.intersectionRatio > .35; root.classList.toggle("past", !seen); if (!seen && document.activeElement === frame) frame.blur(); }, { threshold: [0, .35, .6] }).observe(frame);
frame.addEventListener("load", arm); frame.addEventListener("pointerenter", arm);
for (const b of document.querySelectorAll(".styles button")) b.onclick = () => { pause(); frame.contentWindow.postMessage({ sound: +b.value }, "*"); scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); };

// ── the video: YouTube comes in only when it is asked for. A page opened from the disk may not hold its player, there the link opens YouTube itself.
// One thing sounds at a time: the video stops the piano's own demonstration and the single note, and playing stops the video
const video = $("video"); let film = null; const inside = () => { try { return frame.contentDocument; } catch { return null; } };
const pause = () => film?.contentWindow.postMessage('{"event":"command","func":"pauseVideo","args":""}', "https://www.youtube-nocookie.com");
video.onclick = e => {
  const demo = inside()?.getElementById("demo"); if (demo?.getAttribute("aria-pressed") === "true") demo.click(); stop();
  if (!location.protocol.startsWith("http") || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault();
  film = document.createElement("iframe"); film.title = video.getAttribute("aria-label"); film.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture"; film.referrerPolicy = "strict-origin-when-cross-origin";
  film.src = `https://www.youtube-nocookie.com/embed/${video.dataset.id}?autoplay=1&rel=0&playsinline=1&enablejsapi=1&hl=${root.lang}&origin=${encodeURIComponent(location.origin)}`; video.replaceWith(film); film.focus();
};
const listen = () => { for (const what of ["pointerdown", "keydown"]) inside()?.addEventListener(what, pause, true); }; frame.addEventListener("load", listen); listen();

// ── one middle C. Each sine: pitch, decay, left level and phase, right level and phase, when it starts, how long it takes to come in (a start of -1: with the hammer)
const data = JSON.parse($("data").textContent), raw = Uint8Array.from(atob(data.sines), c => c.charCodeAt(0)), F = new Float32Array(raw.buffer), M = data.marks, LEAD = .0015, SECONDS = 4.5, slider = $("amount");
const amount = () => { const x = slider.value / 100, i = Math.min(2, Math.floor(x)), a = i ? M[i - 1] : 1; return Math.round(a + (M[i] - a) * (x - i)); };
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : Math.sin(Math.PI / 2 * x) ** 2;
function add(from, to, sr, L, R) {                                      // adds sines from..to into L and R
  for (let k = from; k < to; k++) {
    const o = 8 * k, [f, d, l, pl, r, pr, a, b] = F.subarray(o, o + 8), knock = a < 0, t0 = knock ? 0 : -LEAD, w = 2 * Math.PI * f / sr, e = Math.exp(-d / sr), c = e * Math.cos(w), s = e * Math.sin(w), g = Math.exp(-d * t0), p = 2 * Math.PI * f * t0;
    let x = l * g * Math.cos(p + pl), y = l * g * Math.sin(p + pl), u = r * g * Math.cos(p + pr), v = r * g * Math.sin(p + pr); const n = Math.min(L.length, Math.ceil(Math.log(Math.max(l, r) / 1e-5 + 1e-9) / d * sr)), start = knock ? .0005 : LEAD + a, len = knock ? .0016 : b, full = Math.ceil((start + len) * sr);
    for (let i = 0; i < n; i++) { const h = i < full ? ease((i / sr - start) / len) : 1; L[i] += x * h; if (R) R[i] += u * h; let q = x * c - y * s; y = x * s + y * c; x = q; q = u * c - v * s; v = u * s + v * c; u = q; }
  }
}
let top = 0; { const l = new Float32Array(1600); add(0, M[2], 44100, l); for (const x of l) top = Math.max(top, Math.abs(x)); }        // the finished note sets the scale, for the eye and for the ear

// the picture: its first 30 ms. It glides from one shape to the next
const canvas = $("wave"), pen = canvas.getContext("2d"), SHOW = .03, POINTS = 1324; let shape = new Float32Array(POINTS), goal = shape, sums = new Map(), moving = 0;
function sum(n) { if (!sums.has(n)) { const l = new Float32Array(POINTS); add(0, n, (POINTS - 1) / SHOW, l); if (sums.size > 40) sums.clear(); sums.set(n, l); } return sums.get(n); }
function paint() {
  const w = canvas.clientWidth, h = canvas.clientHeight, s = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * s)) { canvas.width = Math.round(w * s); canvas.height = Math.round(h * s); }
  pen.setTransform(s, 0, 0, s, 0, 0); pen.clearRect(0, 0, w, h); pen.lineWidth = w < 700 ? 3 : 5; pen.lineJoin = "round"; pen.strokeStyle = "#15120f"; pen.beginPath();
  for (let i = 0; i < POINTS; i++) pen.lineTo(i / (POINTS - 1) * w, h / 2 - shape[i] / top * h * .47); pen.stroke();
}
function glide() { let far = 0; for (let i = 0; i < POINTS; i++) { const d = goal[i] - shape[i]; far = Math.max(far, Math.abs(d)); shape[i] += d * .28; } paint(); moving = far > top * .002 ? requestAnimationFrame(glide) : 0; }
function show() {
  const n = amount(); goal = sum(n); $("n").textContent = n; $("unit").textContent = n === 1 ? WORDS.sine : WORDS.sines; slider.style.setProperty("--at", slider.value / 3 + "%"); slider.setAttribute("aria-valuetext", `${n} ${$("unit").textContent}`);
  document.querySelectorAll(".parts li").forEach((e, i) => e.classList.toggle("on", n > (i ? M[i - 1] : 0))); if (calm) { shape = goal.slice(); paint(); } else if (!moving) moving = requestAnimationFrame(glide);
}

// the sound
let audio = null, playing = null;
function hear() {
  pause();  audio ??= new AudioContext(); audio.resume(); const sr = audio.sampleRate, buf = audio.createBuffer(2, SECONDS * sr, sr), L = buf.getChannelData(0), R = buf.getChannelData(1), n = amount(); add(0, n, sr, L, R);
  for (let i = 0, fade = .6 * sr, z = L.length; i < z; i++) { const g = .5 / top * Math.min(1, (z - i) / fade); L[i] *= g; R[i] *= g; }
  stop(); const node = audio.createBufferSource(), gain = audio.createGain(); node.buffer = buf; node.connect(gain).connect(audio.destination); node.start(); playing = { node, gain }; node.onended = () => { if (playing?.node === node) playing = null; };
  globalThis.lastNote = { n, peak: L.reduce((a, x) => Math.max(a, Math.abs(x)), 0) };
}
function stop() { if (!playing) return; const t = audio.currentTime; playing.gain.gain.setTargetAtTime(0, t, .015); playing.node.stop(t + .1); playing = null; }
slider.addEventListener("input", show); slider.addEventListener("change", hear); $("hear").onclick = hear; new ResizeObserver(paint).observe(canvas); show();

// ── parts come in as they are reached
const io = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px" });
for (const s of document.querySelectorAll("main section, footer")) s.querySelectorAll(".rise, .strings").forEach((e, i) => { e.style.setProperty("--wait", Math.min(i, 8) * .07 + "s"); io.observe(e); });

// ── before the shop is connected the button only says so
const note = document.querySelector("dialog"); if (note) $("buy").onclick = e => { e.preventDefault(); note.showModal(); };
}
