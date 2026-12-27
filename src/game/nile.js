/* ============================================================
   قارب النيل — محرك اللعبة (نسخة ٢)
   Top-down Nile race. Everything drawn procedurally on canvas.
   ============================================================ */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const AR = "٠١٢٣٤٥٦٧٨٩";
const ar = (n) => String(Math.max(0, Math.round(n))).replace(/[0-9]/g, (d) => AR[+d]);

/* ---------- palette ---------- */
const P = {
    waterTop: "#2a7f83",
    waterMid: "#17666e",
    waterDeep: "#0b3f4e",
    waterInk: "#062733",
    foam: "#eaf6f2",
    gold: "#f0c060",
    goldDeep: "#a9752a",
    goldLight: "#ffe6a8",
    lapis: "#1b2f57",
    lapisDeep: "#0d1a33",
    cream: "#f7ecd6",
    sand: "#d3a066",
    sandLight: "#e8c092",
    sandDark: "#8d6034",
    wet: "#6f4a29",
    reed: "#2f6b45",
    reedLight: "#4f9a5a",
    reedDark: "#1d4530",
    croc: "#4a5c31",
    crocDark: "#2c3a1d",
    crocLight: "#7f9152",
    hippo: "#6d6470",
    hippoDark: "#443d4b",
    hippoLight: "#948a9b",
    lotus: "#f3a6c2",
    lotusDeep: "#c95d8c",
    wood: "#b9793c",
    woodDark: "#6d3f1c",
    woodLight: "#e0a25f",
};

/* ---------- offscreen sprite helpers ---------- */
function mkCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
}

/* soft radial glow, cached by colour */
const glowCache = new Map();
function glowSprite(color, size) {
    const key = color + "|" + size;
    let c = glowCache.get(key);
    if (c) return c;
    c = mkCanvas(size * 2, size * 2);
    const g = c.getContext("2d");
    const rg = g.createRadialGradient(size, size, 0, size, size, size);
    rg.addColorStop(0, color);
    rg.addColorStop(0.45, color.replace(/[\d.]+\)$/, "0.35)"));
    rg.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
    g.fillStyle = rg;
    g.fillRect(0, 0, size * 2, size * 2);
    glowCache.set(key, c);
    return c;
}

/* tileable water caustics */
function makeWaterTile(seed) {
    const S = 256;
    const c = mkCanvas(S, S);
    const g = c.getContext("2d");
    let s = seed || 1;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    g.clearRect(0, 0, S, S);
    for (let i = 0; i < 46; i++) {
        const x = rnd() * S, y = rnd() * S;
        const len = 22 + rnd() * 90, amp = 2 + rnd() * 5, thick = 0.6 + rnd() * 1.6;
        const a = 0.028 + rnd() * 0.05;
        g.strokeStyle = rnd() > 0.42 ? "rgba(224,255,247," + a + ")" : "rgba(3,34,44," + a + ")";
        g.lineWidth = thick;
        g.lineCap = "round";
        for (const oy of [0, -S, S]) {
            g.beginPath();
            for (let t = 0; t <= len; t += 6) {
                const px = x + t;
                const py = y + oy + Math.sin(t * 0.09 + i) * amp;
                t === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
            }
            g.stroke();
        }
    }
    /* a few soft caustic blobs */
    for (let i = 0; i < 12; i++) {
        const x = rnd() * S, y = rnd() * S, r = 10 + rnd() * 26;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, "rgba(190,255,240,0.05)");
        rg.addColorStop(1, "rgba(190,255,240,0)");
        g.fillStyle = rg;
        g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    return c;
}

/* sand grain tile */
function makeSandTile() {
    const S = 128;
    const c = mkCanvas(S, S);
    const g = c.getContext("2d");
    let s = 7;
    const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) {
        const x = rnd() * S, y = rnd() * S;
        const a = 0.03 + rnd() * 0.07;
        g.fillStyle = rnd() > 0.5 ? "rgba(255,238,200," + a + ")" : "rgba(80,46,20," + a + ")";
        g.fillRect(x, y, 1.2, 1.2);
    }
    return c;
}

/* papyrus cluster (top-down): thin stalks with feathery umbels */
function makeReedSprite(variant) {
    const S = 140;
    const c = mkCanvas(S, S);
    const g = c.getContext("2d");
    let s = 11 + variant * 37;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = 13 + Math.floor(rnd() * 8);
    /* a few short blades at the base */
    for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2;
        const len = 14 + rnd() * 18;
        g.strokeStyle = i % 2 ? "rgba(61,125,78,0.85)" : "rgba(29,69,48,0.85)";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(70, 120);
        g.quadraticCurveTo(70 + Math.cos(a) * len * 0.5, 120 + Math.sin(a) * len * 0.6,
                           70 + Math.cos(a) * len, 120 + Math.sin(a) * len);
        g.stroke();
    }
    for (let i = 0; i < n; i++) {
        const bx = 70 + (rnd() - 0.5) * 52;
        const by = 120 + (rnd() - 0.5) * 22;
        const len = 40 + rnd() * 54;
        const lean = (rnd() - 0.5) * 30;
        const tx = bx + lean, ty = by - len;
        g.strokeStyle = rnd() > 0.5 ? "#3d7d4e" : "#245a39";
        g.lineWidth = 1.1 + rnd() * 1.1;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(bx, by);
        g.quadraticCurveTo(bx + lean * 0.35, by - len * 0.55, tx, ty);
        g.stroke();
        /* umbel: small feathery tuft */
        const tuft = 5;
        for (let k = 0; k < tuft; k++) {
            const a2 = -Math.PI / 2 + (k / (tuft - 1) - 0.5) * 1.5;
            const r2 = 3.5 + rnd() * 4;
            g.strokeStyle = k % 2 ? "#6db37a" : "#3d7d4e";
            g.lineWidth = 0.9;
            g.beginPath();
            g.moveTo(tx, ty);
            g.lineTo(tx + Math.cos(a2) * r2, ty + Math.sin(a2) * r2);
            g.stroke();
        }
    }
    return c;
}

/* palm seen from above: crown of drooping fronds */
function makePalmSprite(variant) {
    const S = 180;
    const c = mkCanvas(S, S);
    const g = c.getContext("2d");
    let s = 23 + variant * 91;
    const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647);
    const cx = 90, cy = 90;
    g.fillStyle = "rgba(40,24,10,0.15)";
    g.beginPath(); g.ellipse(cx + 8, cy + 10, 52, 44, 0, 0, TAU); g.fill();
    const fronds = 8 + Math.floor(rnd() * 2);
    for (let i = 0; i < fronds; i++) {
        const a = (i / fronds) * TAU + rnd() * 0.10;
        const len = 46 + rnd() * 18;
        const droop = 0.42 + rnd() * 0.22;
        const ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len;
        const mx = cx + Math.cos(a + droop) * len * 0.55, my = cy + Math.sin(a + droop) * len * 0.55;
        const nx = -Math.sin(a), ny = Math.cos(a);
        const w0 = 9.5, w1 = 5.0;
        const grad = g.createLinearGradient(cx, cy, ex, ey);
        grad.addColorStop(0, "#14331f");
        grad.addColorStop(0.5, "#1f5230");
        grad.addColorStop(1, "#3f7f49");
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(cx + nx * w0, cy + ny * w0);
        g.quadraticCurveTo(mx + nx * w1, my + ny * w1, ex, ey);
        g.quadraticCurveTo(mx - nx * w1, my - ny * w1, cx - nx * w0, cy - ny * w0);
        g.quadraticCurveTo(cx, cy, cx + nx * w0, cy + ny * w0);
        g.fill();
        g.strokeStyle = "rgba(20,52,32,0.45)";
        g.lineWidth = 0.8;
        g.beginPath();
        g.moveTo(cx, cy);
        g.quadraticCurveTo(mx, my, ex, ey);
        g.stroke();
    }
    g.fillStyle = "rgba(30,20,10,0.5)";
    g.beginPath(); g.arc(cx, cy, 9, 0, TAU); g.fill();
    g.fillStyle = "#7a5128";
    g.beginPath(); g.arc(cx, cy, 5.5, 0, TAU); g.fill();
    return c;
}


/* ============================================================
   الصوت: موسيقى فرعونية مركّبة لحظياً + مؤثرات
   ============================================================ */
const SCALE = [0, 1, 4, 5, 7, 8, 11];       /* مقام حجاز على ري */
const ROOT = 146.83;                        /* D3 */
function noteFreq(deg) {
    const oct = Math.floor(deg / 7);
    const semi = SCALE[((deg % 7) + 7) % 7] + oct * 12;
    return ROOT * Math.pow(2, semi / 12);
}

class NileAudio {
    constructor() {
        this.ctx = null;
        this.ready = false;
        this.failed = false;
        this.muted = false;
        this.musicGain = 0.20;
        this.step = 0;
        this.bar = 0;
        this.section = 0;
        this.bpm = 82;
        this.nextTime = 0;
        this.timer = null;
        this.noise = null;
    }
    ensure() {
        if (this.ready) {
            if (this.ctx && this.ctx.state === "suspended") { try { this.ctx.resume(); } catch (e) { /* ignore */ } }
            return;
        }
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { this.failed = true; return; }
        try {
            const ctx = new AC();
            this.ctx = ctx;
            const master = ctx.createGain();
            master.gain.value = this.muted ? 0 : this.musicGain;
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = -12;
            comp.knee.value = 16;
            comp.ratio.value = 3.2;
            comp.attack.value = 0.004;
            comp.release.value = 0.25;
            master.connect(comp);
            comp.connect(ctx.destination);
            this.master = master;

            const sfx = ctx.createGain();
            sfx.gain.value = 0.5;
            sfx.connect(ctx.destination);
            this.sfxBus = sfx;

            const len = Math.floor(ctx.sampleRate * 1.2);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const d = buf.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
            this.noise = buf;

            this.ready = true;
            this.nextTime = ctx.currentTime + 0.12;
            this.step = 0;
            this.timer = setInterval(() => this.schedule(), 45);
            if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) { /* ignore */ } }
        } catch (e) {
            this.ready = false;
            this.failed = true;
        }
    }
    setMuted(m) {
        this.muted = m;
        if (this.master && this.ctx) {
            const t = this.ctx.currentTime;
            try {
                this.master.gain.cancelScheduledValues(t);
                this.master.gain.setTargetAtTime(m ? 0 : this.musicGain, t, 0.06);
            } catch (e) { /* ignore */ }
        }
    }
    stop() {
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        if (this.ctx) { try { this.ctx.close(); } catch (e) { /* ignore */ } }
        this.ctx = null;
        this.ready = false;
    }
    /* ---- instruments ---- */
    ney(t, freq, dur) {
        const ctx = this.ctx, g = ctx.createGain();
        const atk = Math.min(0.4, dur * 0.3), rel = 0.5;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + atk);
        g.gain.setValueAtTime(0.16, t + Math.max(atk + 0.04, dur - rel * 0.35));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass"; lp.frequency.value = 1750; lp.Q.value = 0.7;
        lp.connect(g); g.connect(this.master);
        const o1 = ctx.createOscillator(); o1.type = "sine";
        o1.frequency.setValueAtTime(freq * 0.945, t);
        o1.frequency.exponentialRampToValueAtTime(freq, t + 0.2);
        const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 1.004;
        const o2g = ctx.createGain(); o2g.gain.value = 0.3;
        const vib = ctx.createOscillator(); vib.type = "sine"; vib.frequency.value = 4.4;
        const va = ctx.createGain();
        va.gain.setValueAtTime(freq * 0.004, t);
        va.gain.linearRampToValueAtTime(freq * 0.012, t + Math.max(0.5, dur * 0.5));
        vib.connect(va); va.connect(o1.frequency); va.connect(o2.frequency);
        o1.connect(lp); o2.connect(o2g); o2g.connect(lp);
        const n = ctx.createBufferSource(); n.buffer = this.noise;
        const nf = ctx.createBiquadFilter(); nf.type = "bandpass"; nf.frequency.value = freq * 2.1; nf.Q.value = 1.4;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(0.0001, t);
        ng.gain.exponentialRampToValueAtTime(0.02, t + atk);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
        n.connect(nf); nf.connect(ng); ng.connect(g);
        o1.start(t); o2.start(t); vib.start(t); n.start(t);
        const end = t + dur + rel + 0.1;
        o1.stop(end); o2.stop(end); vib.stop(end); n.stop(end);
    }
    oud(t, freq, dur, vol) {
        const ctx = this.ctx;
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = freq;
        const o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.value = freq * 1.003;
        const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 1.1;
        f.frequency.setValueAtTime(2100, t);
        f.frequency.exponentialRampToValueAtTime(420, t + Math.min(0.5, dur));
        const g = ctx.createGain();
        const end = t + Math.max(0.35, dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.10, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
        o.start(t); o2.start(t); o.stop(end + 0.02); o2.stop(end + 0.02);
    }
    qanun(t, freq, vol) {
        const ctx = this.ctx, g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.07, t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        g.connect(this.master);
        [1, 2, 3.01, 4.02].forEach((h, i) => {
            const o = ctx.createOscillator();
            o.type = "sine"; o.frequency.value = freq * h;
            const og = ctx.createGain(); og.gain.value = 0.6 / (i + 1);
            o.connect(og); og.connect(g);
            o.start(t); o.stop(t + 1);
        });
    }
    doum(t, accent) {
        const ctx = this.ctx;
        const o = ctx.createOscillator(); o.type = "sine";
        o.frequency.setValueAtTime(accent ? 108 : 94, t);
        o.frequency.exponentialRampToValueAtTime(accent ? 46 : 54, t + 0.2);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(accent ? 0.42 : 0.26, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, t + (accent ? 0.5 : 0.3));
        const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 300;
        o.connect(lp); lp.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + 0.55);
        const n = ctx.createBufferSource(); n.buffer = this.noise;
        const nf = ctx.createBiquadFilter(); nf.type = "lowpass"; nf.frequency.value = 800;
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(accent ? 0.09 : 0.05, t);
        ng.gain.exponentialRampToValueAtTime(0.0008, t + 0.09);
        n.connect(nf); nf.connect(ng); ng.connect(this.master);
        n.start(t); n.stop(t + 0.11);
    }
    tek(t, vol) {
        const ctx = this.ctx;
        const s = ctx.createBufferSource(); s.buffer = this.noise;
        const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1900; bp.Q.value = 1.7;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol || 0.09, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + 0.06);
        s.connect(bp); bp.connect(g); g.connect(this.master);
        s.start(t); s.stop(t + 0.07);
    }
    sistrum(t, accent) {
        const ctx = this.ctx;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(accent ? 0.08 : 0.045, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0005, t + (accent ? 0.24 : 0.15));
        g.connect(this.master);
        [2430, 3190, 3970, 4880, 6140].forEach((f, i) => {
            const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f * (1 + (i % 2 ? 0.004 : -0.003));
            const og = ctx.createGain(); og.gain.value = 0.5 - i * 0.07;
            o.connect(og); og.connect(g);
            o.start(t); o.stop(t + 0.28);
        });
    }
    /* ---- pattern ---- */
    schedule() {
        if (!this.ready || !this.ctx) return;
        const ctx = this.ctx;
        const stepDur = 60 / this.bpm / 4;
        while (this.nextTime < ctx.currentTime + 0.28) {
            this.playStep(this.step, this.nextTime, stepDur);
            this.nextTime += stepDur;
            this.step++;
            if (this.step >= 32) {
                this.step = 0;
                this.bar++;
                if (this.bar % 4 === 0) this.section = (this.section + 1) % 3;
            }
        }
    }
    playStep(s, t, sd) {
        const sec = this.section;
        /* bass drum spine: shared, busier in section 2 */
        const doums = sec === 1 ? [0, 6, 10, 16, 22, 26] : [0, 6, 16, 22];
        if (doums.indexOf(s) >= 0) this.doum(t, s % 16 === 0);
        if (s % 4 === 2) this.tek(t, 0.06);
        if (sec >= 1 && (s === 12 || s === 28)) this.tek(t, 0.10);
        if (sec === 2 && (s === 8 || s === 24)) this.doum(t, false);
        /* sistrum shimmer */
        if (s % 4 === 0) this.sistrum(t, s === 0);

        if (sec === 0) {
            const NEY = [[0, 7, 10], [12, 9, 6], [18, 7, 6], [26, 5, 10]];
            for (const [st, dg, d] of NEY) if (st === s) this.ney(t, noteFreq(dg), d * sd);
            const OUD = [[20, 3], [22, 4], [24, 5]];
            for (const [st, dg] of OUD) if (st === s) this.oud(t, noteFreq(dg), 0.45, 0.075);
        } else if (sec === 1) {
            const OUD = [[0, 0], [2, 2], [4, 3], [6, 2], [8, 4], [10, 5], [12, 4], [14, 3], [16, 2], [18, 4], [20, 5], [22, 7], [24, 5], [26, 4], [28, 3], [30, 2]];
            for (const [st, dg] of OUD) if (st === s) this.oud(t, noteFreq(dg + 7), 0.22, 0.055);
            const NEY = [[0, 11, 8], [16, 9, 8], [24, 7, 8]];
            for (const [st, dg, d] of NEY) if (st === s) this.ney(t, noteFreq(dg), d * sd);
            if (s === 12 || s === 28) this.qanun(t, noteFreq(9), 0.05);
        } else {
            const NEY = [[0, 14, 8], [8, 12, 4], [12, 11, 4], [16, 9, 6], [22, 11, 4], [26, 9, 8]];
            for (const [st, dg, d] of NEY) if (st === s) this.ney(t, noteFreq(dg), d * sd);
            const OUD = [[4, 0], [6, 4], [14, 2], [20, 5], [24, 7], [30, 4]];
            for (const [st, dg] of OUD) if (st === s) this.oud(t, noteFreq(dg), 0.3, 0.06);
            if (s % 8 === 0) this.qanun(t, noteFreq(7), 0.04);
        }
    }
    /* ---- sfx ---- */
    burst(t, dur, freq, type, vol, q) {
        const ctx = this.ctx;
        const s = ctx.createBufferSource(); s.buffer = this.noise;
        const f = ctx.createBiquadFilter(); f.type = type || "bandpass"; f.frequency.value = freq; f.Q.value = q || 1;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol || 0.15, t);
        g.gain.exponentialRampToValueAtTime(0.0006, t + dur);
        s.connect(f); f.connect(g); g.connect(this.sfxBus);
        s.start(t); s.stop(t + dur + 0.02);
    }
    tone(t, freq, dur, type, vol) {
        const ctx = this.ctx;
        const o = ctx.createOscillator(); o.type = type || "sine"; o.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.16, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.sfxBus);
        o.start(t); o.stop(t + dur + 0.02);
        return o;
    }
    splash() {
        if (!this.ready) return;
        const t = this.ctx.currentTime;
        this.burst(t, 0.34, 900, "bandpass", 0.16, 0.7);
        this.burst(t + 0.03, 0.22, 2400, "highpass", 0.08, 0.6);
    }
    hit() {
        if (!this.ready) return;
        const t = this.ctx.currentTime;
        this.tone(t, 120, 0.4, "sine", 0.3);
        this.tone(t, 78, 0.5, "triangle", 0.22);
        this.burst(t, 0.26, 700, "lowpass", 0.2, 0.8);
    }
    chime() {
        if (!this.ready) return;
        const t = this.ctx.currentTime;
        this.tone(t, 1046, 0.28, "sine", 0.12);
        this.tone(t + 0.05, 1568, 0.34, "sine", 0.09);
    }
    fanfare() {
        if (!this.ready) return;
        const t = this.ctx.currentTime;
        [0, 4, 7, 11].forEach((d, i) => this.tone(t + i * 0.07, noteFreq(d + 7), 0.4, "triangle", 0.11));
    }
    over() {
        if (!this.ready) return;
        const t = this.ctx.currentTime;
        [7, 5, 3, 0].forEach((d, i) => this.tone(t + i * 0.16, noteFreq(d), 0.55, "triangle", 0.13));
    }
}

/* ============================================================
   حالة اللعبة
   ============================================================ */
const KIND = {
    croc: { r: 0.085, hit: true },
    hippo: { r: 0.105, hit: true },
    rock: { r: 0.095, hit: true },
    lotus: { r: 0.042, hit: false },
    ankh: { r: 0.046, hit: false },
};

class NileGame {
    constructor(canvas, hooks) {
        this.cv = canvas;
        this.ctx = canvas.getContext("2d");
        this.hooks = hooks || {};
        this.audio = new NileAudio();
        this.muted = false;
        this.state = "start";
        this.best = 0;
        try { const b = window.localStorage.getItem("nile.best"); if (b) this.best = parseInt(b, 10) || 0; } catch (e) { /* sandbox */ }
        this.t = 0;
        this.last = 0;
        this.raf = 0;
        this.W = 390; this.H = 760; this.dpr = 1;
        this.waterTiles = [makeWaterTile(3), makeWaterTile(19)];
        this.sandTile = makeSandTile();
        this.reeds = [makeReedSprite(0), makeReedSprite(1), makeReedSprite(2)];
        this.palms = [makePalmSprite(0), makePalmSprite(1)];
        this.sparkles = [];
        this.ripples = [];
        this.bank = [];
        this.particles = [];
        this.objects = [];
        this.player = { x: 0, y: 0, vx: 0, tilt: 0, row: 0, invuln: 0 };
        this.input = { touch: false, dir: 0, keys: {} };
        this.shake = 0;
        this.flash = 0;
        this.spawnT = 0;
        this.hudT = 0;
        this.resetWorld();
    }

    /* ---------- setup ---------- */
    resetWorld() {
        this.score = 0;
        this.bonus = 0;
        this.dist = 0;
        this.lives = 3;
        this.level = 0;
        this.objects.length = 0;
        this.particles.length = 0;
        this.bank.length = 0;
        this.spawnT = 0.6;
        this.speed = this.H * 0.30;
        this.scroll = 0;
        this.player.x = this.W / 2;
        this.player.vx = 0;
        this.player.tilt = 0;
        this.player.invuln = 0;
        this.player.row = 0;
        this.shake = 0;
        this.flash = 0;
        for (let i = 0; i < 40; i++) {
            this.bank.push(this.makeBankItem(rand(-this.H, this.H)));
        }
        this.buildSparkles();
    }
    buildSparkles() {
        this.sparkles = [];
        const n = Math.round(this.W * 0.14);
        for (let i = 0; i < n; i++) {
            this.sparkles.push({ x: Math.random(), y: Math.random(), p: Math.random() * TAU, s: 0.6 + Math.random() * 1.5, v: 0.4 + Math.random() });
        }
        this.flows = [];
        for (let i = 0; i < 7; i++) {
            this.flows.push({ x: Math.random(), y: Math.random(), len: 0.25 + Math.random() * 0.5, w: 0.03 + Math.random() * 0.07, a: 0.02 + Math.random() * 0.045, v: 0.35 + Math.random() * 0.5, p: Math.random() * TAU });
        }
        this.ripples = [];
        for (let i = 0; i < 16; i++) {
            this.ripples.push({ x: Math.random(), y: Math.random(), l: 14 + Math.random() * 46, a: 0.05 + Math.random() * 0.1, v: 0.5 + Math.random() });
        }
    }
    makeBankItem(y) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const r = Math.random();
        const kind = r < 0.68 ? "reed" : r < 0.9 ? "palm" : "stones";
        return { side, y, kind, s: kind === "palm" ? 0.55 + Math.random() * 0.55 : 0.7 + Math.random() * 0.6, v: (Math.random() * 3) | 0, ph: Math.random() * TAU };
    }
    buildGrads() {
        const c = this.ctx, W = this.W, H = this.H;
        const g = c.createLinearGradient(0, -20, 0, H + 20);
        g.addColorStop(0, "#54a39a");
        g.addColorStop(0.18, "#2f8a8a");
        g.addColorStop(0.45, "#1c717c");
        g.addColorStop(0.74, "#115a69");
        g.addColorStop(1, "#0a4152");
        this.gWater = g;
        const sky = c.createLinearGradient(0, -20, 0, H * 0.32);
        sky.addColorStop(0, "rgba(168,226,214,0.35)");
        sky.addColorStop(1, "rgba(168,226,214,0)");
        this.gSky = sky;
        const sun = c.createLinearGradient(W * 0.05, -H * 0.1, W * 0.75, H * 0.8);
        sun.addColorStop(0, "rgba(255,232,170,0.22)");
        sun.addColorStop(0.3, "rgba(255,220,150,0.09)");
        sun.addColorStop(1, "rgba(255,214,140,0)");
        this.gSun = sun;
        const vg = c.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.46, W / 2, H * 0.52, Math.max(W, H) * 0.82);
        vg.addColorStop(0, "rgba(0,0,0,0)");
        vg.addColorStop(1, "rgba(2,16,22,0.34)");
        this.gVig = vg;
        if (!this.sandPattern) this.sandPattern = c.createPattern(this.sandTile, "repeat");
        if (!this.grainTile) {
            const S = 180;
            const gc = mkCanvas(S, S);
            const g2 = gc.getContext("2d");
            const img = g2.createImageData(S, S);
            for (let i = 0; i < img.data.length; i += 4) {
                const v = 118 + Math.random() * 74;
                img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 26;
            }
            g2.putImageData(img, 0, 0);
            this.grainTile = gc;
            this.grainPattern = c.createPattern(gc, "repeat");
        }
    }
    resize(w, h, dpr) {
        this.W = w; this.H = h; this.dpr = dpr;
        this.cv.width = Math.round(w * dpr);
        this.cv.height = Math.round(h * dpr);
        this.cv.style.width = w + "px";
        this.cv.style.height = h + "px";
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.player.y = h * 0.74;
        this.buildGrads();
        this.buildSparkles();
    }
    /* ---------- geometry ---------- */
    cx() { return this.W / 2; }
    half(y) { return this.W * (0.315 + 0.165 * clamp(y / this.H, 0, 1)); }
    edgeL(y) { return this.cx() - this.half(y); }
    edgeR(y) { return this.cx() + this.half(y); }
    laneMin(y) { return this.edgeL(y) + this.W * 0.075; }
    laneMax(y) { return this.edgeR(y) - this.W * 0.075; }
    boatW() { return this.W * 0.128; }
    boatL() { return this.W * 0.345; }

    /* ---------- lifecycle ---------- */
    start() {
        this.audio.ensure();
        this.audio.setMuted(this.muted);
        this.state = "play";
        this.resetWorld();
        this.audio.splash();
        this.emit("state", "play");
    }
    gameOver() {
        this.state = "over";
        this.audio.over();
        const isBest = this.score > this.best;
        if (isBest) {
            this.best = this.score;
            try { window.localStorage.setItem("nile.best", String(this.best)); } catch (e) { /* sandbox */ }
        }
        this.emit("state", "over", { score: this.score, dist: this.dist, best: this.best, isBest });
    }
    emit(name, a, b) {
        const fn = this.hooks["on" + name.charAt(0).toUpperCase() + name.slice(1)];
        if (fn) fn(a, b);
    }
    setMuted(m) {
        this.muted = m;
        this.audio.setMuted(m);
        this.emit("mute", m);
    }
    pushHud() {
        this.emit("hud", { score: this.score, dist: this.dist, lives: this.lives });
    }

    /* ---------- input ---------- */
    pointerDown(x, y) {
        this.input.touch = true;
        this.input.dir = x < this.W / 2 ? -1 : 1;
    }
    pointerMove(x) {
        if (this.input.touch) this.input.dir = x < this.W / 2 ? -1 : 1;
    }
    pointerUp() {
        this.input.touch = false;
        this.input.dir = 0;
    }

    /* ---------- loop ---------- */
    frame(now) {
        this.raf = requestAnimationFrame((t) => this.frame(t));
        if (!this.last) this.last = now;
        if (this.paused) { this.last = now; this.draw(); return; }
        let dt = (now - this.last) / 1000;
        this.last = now;
        if (dt > 0.05) dt = 0.05;
        this.t += dt;
        this.update(dt);
        this.draw();
    }
    update(dt) {
        const playing = this.state === "play";
        /* speed */
        const targetSpeed = this.H * (0.30 + 0.30 * this.level);
        this.speed = lerp(this.speed, playing ? targetSpeed : this.H * 0.20, playing ? 1.2 * dt : 1);
        this.scroll += this.speed * dt;

        /* player */
        const p = this.player;
        const minX = this.laneMin(p.y), maxX = this.laneMax(p.y);
        if (playing) {
            /* lateral steering: full speed the instant the finger lands,
               no ramp, and the boat stops the instant the finger lifts */
            const lat = this.W * 2.0;
            let v = 0;
            if (this.input.dir !== 0) v = this.input.dir * lat;
            else if (this.input.keys.left) v = -lat;
            else if (this.input.keys.right) v = lat;
            p.x = clamp(p.x + v * dt, minX, maxX);
            p.vx = v;
            p.tilt = lerp(p.tilt, clamp((v / lat) * 0.34, -0.34, 0.34), Math.min(1, 20 * dt));
            p.row += dt * (4 + this.speed / this.H * 6);
            p.invuln = Math.max(0, p.invuln - dt);
        } else {
            p.tilt = lerp(p.tilt, Math.sin(this.t * 0.8) * 0.05, 0.06);
            p.row += dt * 1.6;
        }
        p.x = clamp(p.x, minX, maxX);

        /* difficulty */
        if (playing) {
            this.dist += this.speed * dt / 14;
            this.level = clamp(this.dist / 900, 0, 1);
            this.score = Math.round(this.dist) + this.bonus;
            this.spawnT -= dt;
            if (this.spawnT <= 0) {
                this.spawn();
                const gap = lerp(1.05, 0.52, this.level) * rand(0.85, 1.2);
                this.spawnT = gap;
            }
        }

        /* objects */
        const vy = this.speed;
        for (const o of this.objects) {
            o.y += vy * dt;
            o.ph += dt * (o.kind === "croc" ? 2.4 : 1.1);
            if (o.vx) {
                o.x += o.vx * dt;
                const lo = this.laneMin(o.y), hi = this.laneMax(o.y);
                if (o.x < lo || o.x > hi) { o.vx *= -1; o.x = clamp(o.x, lo, hi); }
            }
            if (o.y > this.H + this.W * 0.2) o.dead = true;
            if (playing && !o.dead) this.checkHit(o);
        }
        this.objects = this.objects.filter((o) => !o.dead);

        /* bank decor */
        for (const b of this.bank) {
            b.y += vy * (b.kind === "palm" ? 0.92 : 1.0) * dt;
            if (b.y > this.H + 160) {
                b.y = -160 - Math.random() * 120;
                const side = Math.random() < 0.5 ? -1 : 1;
                b.side = side;
                const r = Math.random();
                b.kind = r < 0.68 ? "reed" : r < 0.9 ? "palm" : "stones";
                b.s = b.kind === "palm" ? 0.55 + Math.random() * 0.55 : 0.7 + Math.random() * 0.6;
                b.v = (Math.random() * 3) | 0;
                b.ph = Math.random() * TAU;
            }
        }

        /* particles */
        for (const q of this.particles) {
            q.x += q.vx * dt;
            q.y += q.vy * dt;
            q.vy += (q.g || 0) * dt;
            q.life -= dt;
            q.rot += q.spin * dt;
        }
        this.particles = this.particles.filter((q) => q.life > 0);

        this.shake = Math.max(0, this.shake - dt * 3.2);
        this.flash = Math.max(0, this.flash - dt * 2.2);

        this.hudT += dt;
        if (this.hudT > 0.1) {
            this.hudT = 0;
            this.pushHud();
        }
    }

    spawn() {
        const roll = Math.random();
        let kind;
        if (roll < 0.30) kind = "croc";
        else if (roll < 0.52) kind = "hippo";
        else if (roll < 0.74) kind = "rock";
        else if (roll < 0.94) kind = "lotus";
        else kind = "ankh";

        const y = -this.W * 0.16;
        const lo = this.laneMin(y), hi = this.laneMax(y);
        let x = rand(lo, hi);
        /* avoid stacking on the same line as a recent object */
        for (let tries = 0; tries < 6; tries++) {
            const clash = this.objects.some((o) => o.y < this.H * 0.30 && Math.abs(o.x - x) < this.W * 0.20 && o.hit === (KIND[kind].hit));
            if (!clash) break;
            x = rand(lo, hi);
        }
        const base = { kind, x, y, r: KIND[kind].r * this.W, ph: Math.random() * TAU, hit: KIND[kind].hit, dead: false, s: 1 };
        if (kind === "croc") base.vx = rand(-1, 1) * this.W * (0.05 + 0.05 * this.level);
        if (kind === "hippo") base.vx = rand(-1, 1) * this.W * 0.02;
        if (kind === "lotus" || kind === "ankh") base.vx = rand(-1, 1) * this.W * 0.03;
        this.objects.push(base);

        /* a lotus escort sometimes */
        if (kind === "croc" || kind === "hippo") {
            if (Math.random() < 0.55) {
                const lx = clamp(x + rand(-1, 1) * this.W * 0.22, lo, hi);
                this.objects.push({ kind: Math.random() < 0.14 ? "ankh" : "lotus", x: lx, y: y - this.W * 0.30, r: KIND.lotus.r * this.W, ph: Math.random() * TAU, hit: false, dead: false, s: 1, vx: 0 });
            }
        }
    }

    checkHit(o) {
        const p = this.player;
        const dx = o.x - p.x;
        const dy = o.y - p.y;
        const pr = this.boatW() * 0.46;
        const rr = o.r * (0.86 + 0.3 * clamp(o.y / this.H, 0, 1));
        const d2 = dx * dx + dy * dy * 1.25;
        const reach = (pr + rr) * (pr + rr);
        if (d2 > reach) return;
        if (o.hit) {
            if (p.invuln > 0) return;
            o.dead = true;
            this.lives -= 1;
            p.invuln = 1.5;
            this.shake = 1;
            this.flash = 0.8;
            this.audio.hit();
            this.splashParticles(o.x, o.y, 16, "rgba(230,250,245,0.9)");
            if (this.lives <= 0) {
                this.lives = 0;
                this.gameOver();
            }
            this.pushHud();
        } else {
            o.dead = true;
            if (o.kind === "ankh") {
                this.lives = Math.min(5, this.lives + 1);
                this.bonus += 25;
                this.audio.fanfare();
                this.sparkleParticles(o.x, o.y, 22, "rgba(255,226,140,0.95)");
            } else {
                this.bonus += 10;
                this.audio.chime();
                this.sparkleParticles(o.x, o.y, 12, "rgba(255,190,220,0.95)");
            }
            this.pushHud();
        }
    }

    splashParticles(x, y, n, color) {
        for (let i = 0; i < n; i++) {
            const a = rand(-Math.PI, 0);
            const sp = rand(60, 260);
            this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 420, life: rand(0.4, 0.85), max: 0.85, size: rand(1.6, 3.6), color, rot: 0, spin: 0, type: "dot" });
        }
    }
    sparkleParticles(x, y, n, color) {
        for (let i = 0; i < n; i++) {
            const a = rand(0, TAU);
            const sp = rand(30, 190);
            this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 90, life: rand(0.5, 1.0), max: 1.0, size: rand(1.8, 4.2), color, rot: rand(0, TAU), spin: rand(-6, 6), type: "star" });
        }
    }
}

/* ============================================================
   الرسم
   ============================================================ */
NileGame.prototype.draw = function () {
    const c = this.ctx, W = this.W, H = this.H;
    const sh = this.shake;
    const ox = sh ? rand(-1, 1) * sh * 9 : 0;
    const oy = sh ? rand(-1, 1) * sh * 9 : 0;
    c.save();
    c.translate(ox, oy);
    this.drawWater(c);
    this.drawBanks(c);
    this.drawBankDecor(c);
    this.drawObjects(c);
    if (this.state !== "over") this.drawBoat(c);
    this.drawParticles(c);
    /* film grain + warm grade */
    c.save();
    c.globalAlpha = 0.55;
    c.fillStyle = this.grainPattern;
    c.fillRect(0, 0, W, H);
    c.restore();
    c.save();
    c.globalCompositeOperation = "overlay";
    c.fillStyle = "rgba(255,186,112,0.10)";
    c.fillRect(0, 0, W, H);
    c.restore();
    c.restore();
    this.drawOverlay(c);
};

NileGame.prototype.drawWater = function (c) {
    const W = this.W, H = this.H;
    c.fillStyle = this.gWater;
    c.fillRect(-20, -20, W + 40, H + 40);

    /* sky reflection at the far end */
    c.fillStyle = this.gSky;
    c.fillRect(0, -20, W, H * 0.32);

    /* warm sun sheen */
    c.fillStyle = this.gSun;
    c.fillRect(0, 0, W, H);

    /* caustic layers */
    const T = 256;
    for (let layer = 0; layer < 2; layer++) {
        const tile = this.waterTiles[layer];
        const off = (this.scroll * (layer ? 0.5 : 0.85)) % T;
        c.globalAlpha = layer ? 0.8 : 1.15;
        for (let x = -T; x < W + T; x += T) {
            for (let y = -T + off; y < H + T; y += T) c.drawImage(tile, x, y);
        }
        c.globalAlpha = 1;
    }

    /* long current streaks */
    for (const f of this.flows) {
        const y = ((f.y * H + this.scroll * f.v * 0.5) % (H + 300)) - 150;
        const x = f.x * W + Math.sin(this.t * 0.4 + f.p) * 10;
        const hh = f.len * H;
        const grad = c.createLinearGradient(x, y - hh / 2, x, y + hh / 2);
        grad.addColorStop(0, "rgba(220,255,246,0)");
        grad.addColorStop(0.5, "rgba(220,255,246," + f.a + ")");
        grad.addColorStop(1, "rgba(220,255,246,0)");
        c.fillStyle = grad;
        c.beginPath();
        c.ellipse(x, y, f.w * W, hh / 2, 0, 0, TAU);
        c.fill();
    }

    /* ripples */
    c.strokeStyle = "rgba(228,255,248,0.5)";
    c.lineCap = "round";
    for (const r of this.ripples) {
        const y = ((r.y * H + this.scroll * r.v * 0.6) % (H + 60)) - 30;
        const x = r.x * W;
        c.globalAlpha = r.a * (0.6 + 0.4 * Math.sin(this.t * 2 + r.x * 9));
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + r.l * 0.5, y + 2, x + r.l, y);
        c.stroke();
    }
    c.globalAlpha = 1;

    /* sparkles */
    for (const sp of this.sparkles) {
        const y = ((sp.y * H + this.scroll * sp.v * 0.5) % (H + 40)) - 20;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(this.t * 2.2 + sp.p));
        c.globalAlpha = tw * 0.8;
        c.fillStyle = "#fff6d8";
        const r = sp.s * 0.85;
        const x = sp.x * W;
        c.beginPath();
        c.moveTo(x, y - r * 2.6); c.lineTo(x + r, y); c.lineTo(x, y + r * 2.6); c.lineTo(x - r, y);
        c.closePath(); c.fill();
    }
    c.globalAlpha = 1;

    /* depth shading at the banks */
    for (const side of [-1, 1]) {
        const x0 = side < 0 ? 0 : W;
        const x1 = side < 0 ? W * 0.30 : W * 0.70;
        const sg = c.createLinearGradient(x0, 0, x1, 0);
        sg.addColorStop(0, "rgba(4,40,48,0.55)");
        sg.addColorStop(1, "rgba(4,40,48,0)");
        c.fillStyle = sg;
        c.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), H);
    }
};

NileGame.prototype.bankPath = function (c, side) {
    const W = this.W, H = this.H;
    c.beginPath();
    c.moveTo(side < 0 ? -40 : W + 40, -40);
    const step = 26;
    for (let y = -40; y <= H + 40; y += step) {
        const wob = Math.sin(y * 0.021 + (side < 0 ? 0 : 2.1)) * 4 + Math.sin(y * 0.006) * 6;
        const x = (side < 0 ? this.edgeL(y) : this.edgeR(y)) + side * wob;
        c.lineTo(x, y);
    }
    c.lineTo(side < 0 ? -40 : W + 40, H + 40);
    c.closePath();
};

NileGame.prototype.drawBanks = function (c) {
    const W = this.W, H = this.H;
    for (const side of [-1, 1]) {
        c.save();
        this.bankPath(c, side);
        c.clip();
        const x0 = side < 0 ? 0 : W, x1 = side < 0 ? W * 0.46 : W * 0.54;
        const sg = c.createLinearGradient(x0, 0, x1, 0);
        sg.addColorStop(0, "#7a4f2a");
        sg.addColorStop(0.35, "#b8834c");
        sg.addColorStop(0.75, "#d9a86e");
        sg.addColorStop(1, "#efc794");
        c.fillStyle = sg;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 0.5;
        c.fillStyle = this.sandPattern;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 1;
        /* inland vegetation band */
        c.beginPath();
        const outer = side < 0 ? -40 : W + 40;
        c.moveTo(outer, -40);
        let f2 = true;
        for (let y = -40; y <= H + 40; y += 24) {
            const wob = Math.sin(y * 0.021 + (side < 0 ? 0 : 2.1)) * 4 + Math.sin(y * 0.006) * 6;
            const edge = (side < 0 ? this.edgeL(y) : this.edgeR(y)) + side * wob;
            const x = edge - side * (52 + Math.sin(y * 0.017 + 1.3) * 10);
            f2 ? c.lineTo(x, y) : c.lineTo(x, y);
            f2 = false;
        }
        c.lineTo(outer, H + 40);
        c.closePath();
        const vg2 = c.createLinearGradient(side < 0 ? W * 0.18 : W * 0.82, 0, outer, 0);
        vg2.addColorStop(0, "rgba(96,146,86,0.94)");
        vg2.addColorStop(0.5, "rgba(66,116,66,0.97)");
        vg2.addColorStop(1, "rgba(44,86,52,1)");
        c.fillStyle = vg2;
        c.fill();
        /* grass texture */
        c.globalAlpha = 0.35;
        c.strokeStyle = "#7fb07a";
        c.lineWidth = 1;
        for (let i = 0; i < 26; i++) {
            const gy = (i * 97 + this.scroll * 0.8) % (H + 60) - 30;
            const gx = side < 0 ? (i * 53) % (W * 0.20) : W - ((i * 53) % (W * 0.20));
            c.beginPath();
            c.moveTo(gx, gy);
            c.lineTo(gx + side * 3, gy - 7);
            c.stroke();
        }
        c.globalAlpha = 1;
        /* dune shadows drifting with the river */
        for (let i = 0; i < 5; i++) {
            const y = ((i * 211 + this.scroll * 0.35) % (H + 240)) - 120;
            c.globalAlpha = 0.10;
            c.fillStyle = "#5c3a1c";
            c.beginPath();
            c.ellipse(side < 0 ? W * 0.05 : W * 0.95, y, W * 0.17, 46, 0.4 * side, 0, TAU);
            c.fill();
        }
        c.globalAlpha = 1;
        c.restore();

        /* wet sand band */
        c.beginPath();
        const step = 26;
        let first = true;
        for (let y = -40; y <= H + 40; y += step) {
            const wob = Math.sin(y * 0.021 + (side < 0 ? 0 : 2.1)) * 4 + Math.sin(y * 0.006) * 6;
            const x = (side < 0 ? this.edgeL(y) : this.edgeR(y)) + side * wob;
            first ? c.moveTo(x, y) : c.lineTo(x, y);
            first = false;
        }
        c.lineCap = "round";
        c.strokeStyle = "rgba(92,58,30,0.55)";
        c.lineWidth = 22;
        c.stroke();
        c.strokeStyle = "rgba(120,80,44,0.55)";
        c.lineWidth = 12;
        c.stroke();
        /* vegetation line just inland of the waterline */
        c.save();
        c.translate(side * 16, 0);
        c.strokeStyle = "rgba(38,88,56,0.55)";
        c.lineWidth = 9;
        c.stroke();
        c.strokeStyle = "rgba(70,130,80,0.35)";
        c.lineWidth = 4;
        c.stroke();
        c.restore();
        /* waterline foam */
        c.strokeStyle = "rgba(236,247,240,0.65)";
        c.lineWidth = 2.6;
        c.stroke();
        c.strokeStyle = "rgba(255,255,255,0.20)";
        c.lineWidth = 8;
        c.stroke();
    }
};

NileGame.prototype.drawBankDecor = function (c) {
    const items = this.bank.slice().sort((a, b) => a.y - b.y);
    for (const b of items) {
        const y = b.y;
        if (y < -180 || y > this.H + 180) continue;
        const edge = b.side < 0 ? this.edgeL(y) : this.edgeR(y);
        const inset = (b.side < 0 ? -1 : 1) * (16 + Math.sin(b.ph + y * 0.01) * 5);
        const x = edge + inset;
        c.save();
        c.translate(x, y);
        if (b.kind === "reed") {
            const spr = this.reeds[b.v % this.reeds.length];
            const s = b.s * 0.55;
            c.globalAlpha = 0.95;
            c.drawImage(spr, -64 * s, -96 * s, 128 * s, 128 * s);
        } else if (b.kind === "palm") {
            const spr = this.palms[b.v % this.palms.length];
            const s = b.s * 0.52;
            c.globalAlpha = 0.92;
            /* shadow */
            c.globalAlpha = 0.18;
            c.fillStyle = "#20140a";
            c.beginPath(); c.ellipse(6 * s, 8 * s, 30 * s, 16 * s, 0.5, 0, TAU); c.fill();
            c.globalAlpha = 0.95;
            c.drawImage(spr, -80 * s, -80 * s, 160 * s, 160 * s);
        } else {
            c.globalAlpha = 0.9;
            for (let i = 0; i < 4; i++) {
                const rx = (Math.sin(b.ph + i * 2.1) * 12) * b.s;
                const ry = (Math.cos(b.ph + i * 1.7) * 10) * b.s;
                const rr = (3.2 + (i % 3) * 1.6) * b.s;
                c.fillStyle = i % 2 ? "#9b7040" : "#7d5730";
                c.beginPath(); c.ellipse(rx, ry, rr, rr * 0.8, i, 0, TAU); c.fill();
            }
        }
        c.restore();
    }
    c.globalAlpha = 1;
};

NileGame.prototype.rim = function (c, path, w, alpha) {
    c.save();
    path();
    c.clip();
    const g = c.createLinearGradient(-w * 5, -w * 5, w * 5, w * 5);
    g.addColorStop(0, "rgba(255,238,186," + alpha + ")");
    g.addColorStop(0.5, "rgba(255,238,186,0)");
    path();
    c.strokeStyle = g;
    c.lineWidth = Math.max(1.4, w * 0.22);
    c.stroke();
    c.restore();
};

NileGame.prototype.foamRing = function (c, rx, ry, seed, alpha) {
    c.save();
    c.lineCap = "round";
    for (let k = 0; k < 2; k++) {
        c.strokeStyle = "rgba(228,250,244," + (alpha * (0.85 - k * 0.4)).toFixed(3) + ")";
        c.lineWidth = Math.max(1, rx * (0.05 - k * 0.012));
        c.beginPath();
        for (let i = 0; i <= 24; i++) {
            const a = (i / 24) * TAU;
            const rr = 1 + 0.16 * Math.sin(a * 2.7 + seed + k * 1.9) + 0.09 * Math.sin(a * 4.3 - seed * 1.3);
            const x = Math.cos(a) * rx * rr, y = Math.sin(a) * ry * rr;
            i ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.closePath();
        c.stroke();
    }
    c.restore();
};

NileGame.prototype.drawObjects = function (c) {
    const list = this.objects.slice().sort((a, b) => a.y - b.y);
    for (const o of list) {
        const sc = 0.88 + 0.30 * clamp(o.y / this.H, 0, 1);
        c.save();
        c.translate(o.x, o.y);
        /* shadow / water ring */
        c.globalAlpha = 0.22;
        c.fillStyle = "#04222c";
        c.beginPath();
        c.ellipse(0, o.r * 0.30, o.r * 1.15 * sc, o.r * 0.75 * sc, 0, 0, TAU);
        c.fill();
        c.globalAlpha = 1;
        if (o.kind === "croc") this.drawCroc(c, o, sc);
        else if (o.kind === "hippo") this.drawHippo(c, o, sc);
        else if (o.kind === "rock") this.drawRock(c, o, sc);
        else if (o.kind === "lotus") this.drawLotus(c, o, sc);
        else if (o.kind === "ankh") this.drawAnkh(c, o, sc);
        c.restore();
    }
};

NileGame.prototype.drawCroc = function (c, o, sc) {
    const r = o.r * sc;
    const L = r * 3.0, B = r * 0.80;
    const sway = Math.sin(o.ph) * 0.22;
    c.save();
    c.rotate(sway * 0.3 + (o.vx ? Math.sign(o.vx) * 0.10 : 0));
    /* tail: long tapered, sways */
    c.fillStyle = "#2b3a1c";
    c.beginPath();
    c.moveTo(-B * 0.40, L * 0.24);
    c.quadraticCurveTo(sway * r * 3.0, L * 0.62, sway * r * 6.5, L * 0.98);
    c.quadraticCurveTo(sway * r * 3.0 + B * 0.22, L * 0.62, B * 0.40, L * 0.24);
    c.closePath();
    c.fill();
    /* legs */
    for (const [lx, ly, a] of [[-B * 0.86, -L * 0.10, -0.8], [B * 0.86, -L * 0.10, 0.8], [-B * 0.92, L * 0.18, -0.5], [B * 0.92, L * 0.18, 0.5]]) {
        c.save(); c.translate(lx, ly); c.rotate(a);
        c.fillStyle = "#2b3a1c";
        c.beginPath(); c.ellipse(0, 0, r * 0.30, r * 0.13, 0, 0, TAU); c.fill();
        c.restore();
    }
    /* body: long and sleek */
    const g = c.createLinearGradient(-B, 0, B, 0);
    g.addColorStop(0, "#1f2b14");
    g.addColorStop(0.30, "#42542c");
    g.addColorStop(0.58, "#7c8f4e");
    g.addColorStop(1, "#33421f");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -L * 0.46);
    c.bezierCurveTo(B * 0.72, -L * 0.36, B * 0.92, L * 0.00, B * 0.52, L * 0.28);
    c.quadraticCurveTo(0, L * 0.36, -B * 0.52, L * 0.28);
    c.bezierCurveTo(-B * 0.92, L * 0.00, -B * 0.72, -L * 0.36, 0, -L * 0.46);
    c.closePath();
    c.fill();
    /* head: long snout with brow bumps */
    c.fillStyle = "#3d4f28";
    c.beginPath();
    c.moveTo(0, -L * 0.96);
    c.bezierCurveTo(B * 0.30, -L * 0.80, B * 0.34, -L * 0.62, B * 0.30, -L * 0.52);
    c.quadraticCurveTo(0, -L * 0.44, -B * 0.30, -L * 0.52);
    c.bezierCurveTo(-B * 0.34, -L * 0.62, -B * 0.30, -L * 0.80, 0, -L * 0.96);
    c.closePath();
    c.fill();
    /* brow bumps + eyes */
    for (const ex of [-B * 0.26, B * 0.26]) {
        c.fillStyle = "#3d4f28";
        c.beginPath(); c.arc(ex, -L * 0.52, r * 0.16, 0, TAU); c.fill();
        c.fillStyle = "#e8c25a";
        c.beginPath(); c.ellipse(ex, -L * 0.53, r * 0.075, r * 0.055, 0, 0, TAU); c.fill();
        c.fillStyle = "#191206";
        c.beginPath(); c.ellipse(ex, -L * 0.535, r * 0.030, r * 0.042, 0, 0, TAU); c.fill();
    }
    /* jaw line + teeth */
    c.strokeStyle = "rgba(16,22,8,0.6)";
    c.lineWidth = Math.max(1, r * 0.06);
    c.beginPath();
    c.moveTo(-B * 0.24, -L * 0.70);
    c.quadraticCurveTo(0, -L * 0.64, B * 0.24, -L * 0.70);
    c.stroke();
    c.strokeStyle = "rgba(20,26,10,0.35)";
    c.lineWidth = Math.max(0.7, r * 0.03);
    c.beginPath();
    c.moveTo(-B * 0.16, -L * 0.82);
    c.quadraticCurveTo(0, -L * 0.79, B * 0.16, -L * 0.82);
    c.stroke();
    /* spine shading + small scutes */
    c.fillStyle = "rgba(18,26,10,0.30)";
    c.beginPath();
    c.moveTo(-B * 0.26, -L * 0.30);
    c.quadraticCurveTo(0, -L * 0.22, B * 0.26, -L * 0.30);
    c.lineTo(B * 0.30, L * 0.26);
    c.quadraticCurveTo(0, L * 0.34, -B * 0.30, L * 0.26);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(14,20,8,0.42)";
    for (let i = 0; i < 5; i++) {
        const y = -L * 0.26 + i * L * 0.12;
        const w = B * (0.34 - i * 0.02);
        c.beginPath();
        c.moveTo(-w, y); c.lineTo(0, y - r * 0.10); c.lineTo(w, y); c.lineTo(0, y + r * 0.06);
        c.closePath(); c.fill();
    }
    c.restore();
    this.foamRing(c, B * 1.10, L * 0.50, o.ph, 0.26);
};

NileGame.prototype.drawHippo = function (c, o, sc) {
    const r = o.r * sc;
    const bob = Math.sin(o.ph) * r * 0.025;
    c.translate(0, bob);
    /* back / body */
    const g = c.createLinearGradient(-r * 0.9, -r, r * 0.9, r);
    g.addColorStop(0, "#8d8290");
    g.addColorStop(0.45, "#6a606e");
    g.addColorStop(1, "#3f3847");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -r * 0.95);
    c.bezierCurveTo(r * 0.95, -r * 0.85, r * 1.05, r * 0.35, r * 0.55, r * 0.92);
    c.quadraticCurveTo(0, r * 1.15, -r * 0.55, r * 0.92);
    c.bezierCurveTo(-r * 1.05, r * 0.35, -r * 0.95, -r * 0.85, 0, -r * 0.95);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(32,26,38,0.55)";
    c.lineWidth = Math.max(1.2, r * 0.06);
    c.stroke();
    /* sunlit top */
    c.fillStyle = "rgba(214,206,220,0.22)";
    c.beginPath();
    c.ellipse(-r * 0.12, -r * 0.42, r * 0.62, r * 0.34, 0, 0, TAU);
    c.fill();
    /* muzzle */
    const mg = c.createLinearGradient(0, -r * 1.5, 0, -r * 0.4);
    mg.addColorStop(0, "#b0a6b4");
    mg.addColorStop(1, "#7d7382");
    c.fillStyle = mg;
    c.beginPath();
    c.moveTo(-r * 0.72, -r * 0.62);
    c.bezierCurveTo(-r * 0.80, -r * 1.18, -r * 0.34, -r * 1.38, 0, -r * 1.38);
    c.bezierCurveTo(r * 0.34, -r * 1.38, r * 0.80, -r * 1.18, r * 0.72, -r * 0.62);
    c.bezierCurveTo(r * 0.40, -r * 0.46, -r * 0.40, -r * 0.46, -r * 0.72, -r * 0.62);
    c.closePath();
    c.fill();
    /* nostrils */
    c.fillStyle = "rgba(48,40,54,0.75)";
    for (const nx of [-r * 0.26, r * 0.26]) {
        c.beginPath(); c.ellipse(nx, -r * 1.20, r * 0.11, r * 0.08, 0, 0, TAU); c.fill();
    }
    /* ears */
    for (const ex of [-r * 0.72, r * 0.72]) {
        c.fillStyle = "#5a5164";
        c.beginPath(); c.ellipse(ex, -r * 0.94, r * 0.17, r * 0.13, 0, 0, TAU); c.fill();
        c.fillStyle = "rgba(214,200,214,0.45)";
        c.beginPath(); c.ellipse(ex, -r * 0.94, r * 0.08, r * 0.06, 0, 0, TAU); c.fill();
    }
    /* eyes: small, set back */
    for (const ex of [-r * 0.56, r * 0.56]) {
        c.fillStyle = "#2c2634";
        c.beginPath(); c.ellipse(ex, -r * 0.80, r * 0.13, r * 0.10, 0, 0, TAU); c.fill();
        c.fillStyle = "#e8dcc4";
        c.beginPath(); c.arc(ex, -r * 0.82, r * 0.045, 0, TAU); c.fill();
    }
    /* wrinkles */
    c.strokeStyle = "rgba(44,36,50,0.35)";
    c.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 2; i++) {
        c.beginPath();
        c.arc(0, r * 0.10 + i * r * 0.24, r * (0.66 - i * 0.14), 0.35, Math.PI - 0.35);
        c.stroke();
    }
    this.foamRing(c, r * 1.02, r * 1.16, o.ph, 0.26);
};

NileGame.prototype.drawRock = function (c, o, sc) {
    const r = o.r * sc;
    c.save();
    c.rotate(Math.sin(o.ph * 0.4) * 0.06);
    const pts = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const rr = r * (0.84 + 0.18 * Math.sin(i * 2.3 + o.ph * 0.15));
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.90]);
    }
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    const g = c.createLinearGradient(-r * 0.6, -r, r * 0.5, r);
    g.addColorStop(0, "#e7c497");
    g.addColorStop(0.42, "#c79a63");
    g.addColorStop(0.78, "#9a6d3c");
    g.addColorStop(1, "#6b4526");
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = "rgba(74,46,20,0.55)";
    c.lineWidth = Math.max(1, r * 0.055);
    c.stroke();
    /* wet rim */
    c.strokeStyle = "rgba(52,32,14,0.35)";
    c.lineWidth = Math.max(1.5, r * 0.12);
    c.beginPath();
    c.ellipse(0, r * 0.30, r * 0.80, r * 0.40, 0, 0.15, Math.PI - 0.15);
    c.stroke();
    /* cracks + speckles */
    c.strokeStyle = "rgba(86,54,24,0.35)";
    c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
        const a = o.ph + i * 2.1;
        c.beginPath();
        c.moveTo(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.14);
        c.lineTo(Math.cos(a + 0.5) * r * 0.55, Math.sin(a + 0.5) * r * 0.45);
        c.stroke();
    }
    /* grass tufts on top */
    for (let i = 0; i < 9; i++) {
        const a = o.ph * 1.3 + i * 1.7;
        const gx = Math.cos(a) * r * 0.42, gy = Math.sin(a) * r * 0.32 - r * 0.05;
        c.strokeStyle = i % 3 === 0 ? "#6cb072" : i % 3 === 1 ? "#3d7d4e" : "#245a39";
        c.lineWidth = Math.max(0.9, r * 0.05);
        c.beginPath();
        c.moveTo(gx, gy);
        c.quadraticCurveTo(gx + Math.sin(a) * r * 0.14, gy - r * 0.26, gx + Math.sin(a) * r * 0.26, gy - r * 0.40);
        c.stroke();
    }
    c.restore();
    this.foamRing(c, r * 1.06, r * 0.86, o.ph, 0.35);
};

NileGame.prototype.drawLotus = function (c, o, sc) {
    const r = o.r * sc;
    const bob = Math.sin(o.ph) * r * 0.12;
    c.translate(0, bob);
    c.rotate(Math.sin(o.ph * 0.6) * 0.12);
    c.globalAlpha = 0.45;
    c.drawImage(glowSprite("rgba(255,186,214,0.5)", Math.ceil(r * 2.2)), -r * 2.2, -r * 2.2, r * 4.4, r * 4.4);
    c.globalAlpha = 1;
    /* lily pad */
    c.fillStyle = "#2f6b45";
    c.beginPath();
    c.arc(0, r * 0.42, r * 0.95, 0.22, TAU - 0.22);
    c.lineTo(0, r * 0.42);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(24,58,34,0.6)";
    c.lineWidth = Math.max(0.8, r * 0.05);
    c.stroke();
    /* outer petals */
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.3;
        c.save();
        c.rotate(a);
        const pg = c.createLinearGradient(0, 0, 0, -r * 1.55);
        pg.addColorStop(0, P.lotusDeep);
        pg.addColorStop(0.55, P.lotus);
        pg.addColorStop(1, "#fff2f7");
        c.fillStyle = pg;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(r * 0.46, -r * 0.85, 0, -r * 1.52);
        c.quadraticCurveTo(-r * 0.46, -r * 0.85, 0, 0);
        c.fill();
        c.restore();
    }
    /* inner petals */
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.9;
        c.save();
        c.rotate(a);
        c.fillStyle = "#ffd7e6";
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(r * 0.30, -r * 0.55, 0, -r * 0.95);
        c.quadraticCurveTo(-r * 0.30, -r * 0.55, 0, 0);
        c.fill();
        c.restore();
    }
    c.fillStyle = P.gold;
    c.beginPath(); c.arc(0, 0, r * 0.30, 0, TAU); c.fill();
    c.fillStyle = "#fff2b8";
    c.beginPath(); c.arc(-r * 0.07, -r * 0.07, r * 0.12, 0, TAU); c.fill();
};

NileGame.prototype.drawAnkh = function (c, o, sc) {
    const r = o.r * sc;
    const pulse = 1 + Math.sin(o.ph * 2) * 0.06;
    c.scale(pulse, pulse);
    c.rotate(Math.sin(o.ph * 0.7) * 0.16);
    c.globalAlpha = 0.85;
    c.drawImage(glowSprite("rgba(255,214,120,0.6)", Math.ceil(r * 2.0)), -r * 2.0, -r * 2.0, r * 4.0, r * 4.0);
    c.globalAlpha = 1;
    c.strokeStyle = P.goldLight;
    c.lineWidth = r * 0.36;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, -r * 0.35);
    c.lineTo(0, r * 1.55);
    c.moveTo(-r * 0.85, r * 0.32);
    c.lineTo(r * 0.85, r * 0.32);
    c.stroke();
    c.beginPath();
    c.ellipse(0, -r * 0.85, r * 0.52, r * 0.62, 0, 0, TAU);
    c.stroke();
    c.strokeStyle = "rgba(255,255,255,0.55)";
    c.lineWidth = r * 0.10;
    c.beginPath();
    c.ellipse(-r * 0.14, -r * 0.95, r * 0.34, r * 0.42, 0, Math.PI * 0.9, Math.PI * 1.6);
    c.stroke();
};

NileGame.prototype.drawBoat = function (c) {
    const p = this.player;
    const L = this.boatL(), B = this.boatW();
    const blink = p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.tilt * 0.5);

    /* ---- wake ---- */
    const spread = 1 + 0.07 * Math.sin(this.t * 5);
    c.lineCap = "round";
    c.globalAlpha = 0.55;
    c.strokeStyle = "rgba(240,254,249,0.95)";
    c.lineWidth = Math.max(1.6, B * 0.075);
    for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(s * B * 0.36, L * 0.30);
        c.quadraticCurveTo(s * B * 0.80, L * 0.92, s * B * 1.45 * spread, L * 2.05);
        c.stroke();
    }
    c.globalAlpha = 0.18;
    c.lineWidth = B * 0.34;
    c.beginPath();
    c.moveTo(0, L * 0.32);
    c.lineTo(0, L * 1.5);
    c.stroke();
    /* churn right at the stern */
    c.globalAlpha = 0.45;
    c.fillStyle = "rgba(245,255,251,0.9)";
    for (let i = 0; i < 3; i++) {
        const yy = L * (0.42 + i * 0.10);
        c.beginPath();
        c.ellipse(0, yy, B * (0.34 - i * 0.06), L * 0.035, 0, 0, TAU);
        c.fill();
    }
    c.globalAlpha = 1;

    /* ---- shadow ---- */
    c.globalAlpha = 0.30;
    c.fillStyle = "#052730";
    c.beginPath();
    c.ellipse(0, L * 0.04, B * 0.60, L * 0.50, 0, 0, TAU);
    c.fill();
    c.globalAlpha = blink ? 0.35 : 1;

    /* ---- hull rim (dark wood) ---- */
    const hullPath = () => {
        c.beginPath();
        c.moveTo(0, -L * 0.54);
        c.bezierCurveTo(B * 0.46, -L * 0.40, B * 0.56, -L * 0.02, B * 0.42, L * 0.34);
        c.quadraticCurveTo(B * 0.32, L * 0.50, 0, L * 0.50);
        c.quadraticCurveTo(-B * 0.32, L * 0.50, -B * 0.42, L * 0.34);
        c.bezierCurveTo(-B * 0.56, -L * 0.02, -B * 0.46, -L * 0.40, 0, -L * 0.54);
        c.closePath();
    };
    hullPath();
    const rg = c.createLinearGradient(-B * 0.5, 0, B * 0.5, 0);
    rg.addColorStop(0, "#3d2110");
    rg.addColorStop(0.30, "#7a4a1e");
    rg.addColorStop(0.52, "#c07f37");
    rg.addColorStop(0.74, "#7d4a1e");
    rg.addColorStop(1, "#3d2110");
    c.fillStyle = rg;
    c.fill();
    c.strokeStyle = "rgba(28,14,4,0.85)";
    c.lineWidth = Math.max(1.2, B * 0.05);
    c.stroke();

    /* ---- deck ---- */
    const deckPath = () => {
        c.beginPath();
        c.moveTo(0, -L * 0.45);
        c.bezierCurveTo(B * 0.31, -L * 0.33, B * 0.38, -L * 0.02, B * 0.28, L * 0.30);
        c.quadraticCurveTo(B * 0.20, L * 0.42, 0, L * 0.42);
        c.quadraticCurveTo(-B * 0.20, L * 0.42, -B * 0.28, L * 0.30);
        c.bezierCurveTo(-B * 0.38, -L * 0.02, -B * 0.31, -L * 0.33, 0, -L * 0.45);
        c.closePath();
    };
    deckPath();
    const dg = c.createLinearGradient(-B * 0.3, 0, B * 0.3, 0);
    dg.addColorStop(0, "#c98a45");
    dg.addColorStop(0.35, "#f2c98d");
    dg.addColorStop(0.62, "#e2ac68");
    dg.addColorStop(1, "#a9702f");
    c.fillStyle = dg;
    c.fill();

    /* planks */
    c.strokeStyle = "rgba(112,64,24,0.30)";
    c.lineWidth = 1;
    for (let i = 1; i <= 5; i++) {
        const y = -L * 0.34 + i * L * 0.135;
        c.beginPath();
        c.moveTo(-B * 0.30, y);
        c.quadraticCurveTo(0, y + L * 0.025, B * 0.30, y);
        c.stroke();
    }
    /* sun highlight on the port side */
    c.strokeStyle = "rgba(255,246,214,0.35)";
    c.lineWidth = Math.max(1.2, B * 0.05);
    c.beginPath();
    c.moveTo(-B * 0.10, -L * 0.46);
    c.bezierCurveTo(-B * 0.34, -L * 0.30, -B * 0.40, L * 0.02, -B * 0.30, L * 0.32);
    c.stroke();

    /* gold gunwale */
    c.strokeStyle = P.gold;
    c.lineWidth = Math.max(1.4, B * 0.045);
    hullPath();
    c.stroke();

    /* ---- prow: papyrus curl + lotus bud ---- */
    c.save();
    c.translate(0, -L * 0.50);
    c.strokeStyle = P.goldLight;
    c.lineWidth = Math.max(1.4, B * 0.06);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-B * 0.10, L * 0.02);
    c.quadraticCurveTo(-B * 0.26, -L * 0.03, -B * 0.12, -L * 0.06);
    c.stroke();
    c.beginPath();
    c.moveTo(B * 0.10, L * 0.02);
    c.quadraticCurveTo(B * 0.26, -L * 0.03, B * 0.12, -L * 0.06);
    c.stroke();
    c.fillStyle = P.goldLight;
    c.beginPath();
    c.ellipse(0, -L * 0.02, B * 0.075, L * 0.028, 0, 0, TAU);
    c.fill();
    c.restore();

    /* ---- rower ---- */
    const bob = Math.sin(p.row * 2) * L * 0.005;
    c.save();
    c.translate(B * 0.02, -L * 0.02 + bob);
    /* paddle blade in the water */
    const swing = Math.sin(p.row) * 0.22;
    c.save();
    c.rotate(-0.62 + swing * 0.5);
    c.strokeStyle = "#8a5423";
    c.lineWidth = Math.max(1.6, B * 0.055);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(B * 1.15, L * 0.30);
    c.stroke();
    c.fillStyle = "#e9c98e";
    c.beginPath();
    c.ellipse(B * 1.22, L * 0.335, B * 0.10, L * 0.055, 0.55, 0, TAU);
    c.fill();
    c.restore();
    /* kilt */
    c.fillStyle = "#f7f2e4";
    c.beginPath(); c.ellipse(0, B * 0.17, B * 0.20, B * 0.15, 0, 0, TAU); c.fill();
    c.strokeStyle = "rgba(180,158,120,0.55)";
    c.lineWidth = 1;
    c.stroke();
    /* torso */
    c.fillStyle = "#c98a52";
    c.beginPath(); c.ellipse(0, B * 0.00, B * 0.17, B * 0.16, 0, 0, TAU); c.fill();
    /* head with wig, no face */
    c.fillStyle = "#221c18";
    c.beginPath(); c.ellipse(0, -B * 0.19, B * 0.115, B * 0.125, 0, 0, TAU); c.fill();
    c.fillStyle = "#b8793f";
    c.beginPath(); c.ellipse(0, -B * 0.15, B * 0.075, B * 0.065, 0, 0, TAU); c.fill();
    /* arms reaching to the paddle */
    c.strokeStyle = "#c98a52";
    c.lineWidth = Math.max(1.6, B * 0.075);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(B * 0.08, B * 0.02);
    c.lineTo(B * 0.44, B * 0.20);
    c.stroke();
    c.restore();

    /* ---- reed bundles at bow and stern ---- */
    for (const [yy, ww, hh] of [[-L * 0.44, B * 0.46, L * 0.075], [L * 0.40, B * 0.50, L * 0.065]]) {
        c.save();
        c.translate(0, yy);
        const bg = c.createLinearGradient(0, -hh, 0, hh);
        bg.addColorStop(0, "#e6c48c");
        bg.addColorStop(0.5, "#c79a58");
        bg.addColorStop(1, "#8a5f2c");
        c.fillStyle = bg;
        c.beginPath(); c.roundRect(-ww, -hh, ww * 2, hh * 2, hh); c.fill();
        c.strokeStyle = "rgba(96,60,24,0.55)";
        c.lineWidth = 1;
        for (let i = -2; i <= 2; i++) {
            c.beginPath();
            c.moveTo((i / 2.6) * ww, -hh);
            c.lineTo((i / 2.6) * ww, hh);
            c.stroke();
        }
        c.restore();
    }

    /* ---- bow wave ---- */
    c.globalAlpha = 0.5;
    c.strokeStyle = "rgba(246,255,251,0.95)";
    c.lineWidth = Math.max(1.4, B * 0.06);
    c.beginPath();
    c.moveTo(-B * 0.30, -L * 0.30);
    c.quadraticCurveTo(0, -L * 0.62, B * 0.30, -L * 0.30);
    c.stroke();
    c.restore();
    c.globalAlpha = 1;
};

NileGame.prototype.drawParticles = function (c) {
    for (const q of this.particles) {
        const a = clamp(q.life / q.max, 0, 1);
        c.globalAlpha = a;
        c.fillStyle = q.color;
        if (q.type === "star") {
            c.save();
            c.translate(q.x, q.y);
            c.rotate(q.rot);
            const s = q.size;
            c.beginPath();
            c.moveTo(0, -s * 2.2); c.lineTo(s * 0.6, -s * 0.6); c.lineTo(s * 2.2, 0);
            c.lineTo(s * 0.6, s * 0.6); c.lineTo(0, s * 2.2); c.lineTo(-s * 0.6, s * 0.6);
            c.lineTo(-s * 2.2, 0); c.lineTo(-s * 0.6, -s * 0.6);
            c.closePath(); c.fill();
            c.restore();
        } else {
            c.beginPath();
            c.arc(q.x, q.y, q.size * a, 0, TAU);
            c.fill();
        }
    }
    c.globalAlpha = 1;
};

NileGame.prototype.drawOverlay = function (c) {
    const W = this.W, H = this.H;
    /* vignette */
    c.fillStyle = this.gVig;
    c.fillRect(0, 0, W, H);
    /* top/bottom scrim for HUD legibility */
    const tg = c.createLinearGradient(0, 0, 0, H * 0.20);
    tg.addColorStop(0, "rgba(3,18,26,0.55)");
    tg.addColorStop(1, "rgba(3,18,26,0)");
    c.fillStyle = tg;
    c.fillRect(0, 0, W, H * 0.20);
    /* hit flash */
    if (this.flash > 0) {
        c.fillStyle = "rgba(214,58,58," + this.flash * 0.30 + ")";
        c.fillRect(0, 0, W, H);
    }
};

/* roundRect fallback for older WebViews */
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
        const rr = Math.min(typeof r === "number" ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
        this.moveTo(x + rr, y);
        this.arcTo(x + w, y, x + w, y + h, rr);
        this.arcTo(x + w, y + h, x, y + h, rr);
        this.arcTo(x, y + h, x, y, rr);
        this.arcTo(x, y, x + w, y, rr);
        this.closePath();
        return this;
    };
}

/* ============================================================
   التركيب والتحكم
   ============================================================ */
export function mountNileGame(root, hooks) {
    const canvas = root.querySelector("[data-canvas]");
    if (!canvas) return { destroy() {}, start() {}, setMuted() {}, setDir() {} };
    const game = new NileGame(canvas, hooks);
    game.bonus = 0;
    /* debug handle so the render can be inspected from outside */
    try { window.__nile = game; } catch (e) { /* ignore */ }

    const fit = () => {
        const r = root.getBoundingClientRect();
        const w = Math.max(240, Math.round(r.width));
        const h = Math.max(360, Math.round(r.height));
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        game.resize(w, h, dpr);
    };
    fit();
    let ro = null;
    if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(fit);
        ro.observe(root);
    }
    window.addEventListener("resize", fit);

    /* drag to steer */
    let dragId = null;
    const localX = (ev) => ev.clientX - canvas.getBoundingClientRect().left;
    const down = (ev) => {
        if (game.state !== "play") return;
        dragId = ev.pointerId;
        game.pointerDown(localX(ev), 0);
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        ev.preventDefault();
    };
    const move = (ev) => {
        if (dragId !== ev.pointerId) return;
        game.pointerMove(localX(ev));
        ev.preventDefault();
    };
    const up = (ev) => {
        if (dragId !== null && dragId !== ev.pointerId) return;
        dragId = null;
        game.pointerUp();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    /* keyboard */
    const kd = (e) => {
        if (e.key === "ArrowLeft" || e.key === "a") game.input.keys.left = true;
        if (e.key === "ArrowRight" || e.key === "d") game.input.keys.right = true;
    };
    const ku = (e) => {
        if (e.key === "ArrowLeft" || e.key === "a") game.input.keys.left = false;
        if (e.key === "ArrowRight" || e.key === "d") game.input.keys.right = false;
    };
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);

    /* safety net: a release anywhere clears held steering, so a missed
       pointerup can never leave the boat steering by itself */
    const releaseAll = () => {
        game.input.dir = 0;
        game.input.touch = false;
        game.input.keys.left = false;
        game.input.keys.right = false;
    };
    window.addEventListener("pointerup", releaseAll, true);
    window.addEventListener("pointercancel", releaseAll, true);
    window.addEventListener("blur", releaseAll);

    const onVis = () => { game.last = 0; };
    document.addEventListener("visibilitychange", onVis);

    game.last = 0;
    game.raf = requestAnimationFrame((t) => game.frame(t));

    return {
        start() { game.start(); },
        restart() { game.start(); },
        setMuted(m) { game.setMuted(m); },
        toggleMute() { game.setMuted(!game.muted); return game.muted; },
        setDir(d) { game.input.dir = d; },
        get state() { return game.state; },
        game,
        destroy() {
            cancelAnimationFrame(game.raf);
            if (ro) ro.disconnect();
            window.removeEventListener("resize", fit);
            window.removeEventListener("keydown", kd);
            window.removeEventListener("keyup", ku);
            window.removeEventListener("pointerup", releaseAll, true);
            window.removeEventListener("pointercancel", releaseAll, true);
            window.removeEventListener("blur", releaseAll);
            document.removeEventListener("visibilitychange", onVis);
            canvas.removeEventListener("pointerdown", down);
            canvas.removeEventListener("pointermove", move);
            canvas.removeEventListener("pointerup", up);
            canvas.removeEventListener("pointercancel", up);
            game.audio.stop();
        },
    };
}
