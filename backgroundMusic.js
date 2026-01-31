// --- Hintergrundmusik (ruhig, Jeopardy-ähnlich) ---
let bg = null;

let noiseNode = null;

function startOceanNoise(ctx, target) {
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.6;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    // Tiefpass → "Meer" statt Zischen
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 600;

    // Gain für sanftes Ein- & Ausblenden
    const g = ctx.createGain();
    g.gain.value = 0;

    src.connect(lp).connect(g).connect(target);
    src.start();

    // langsames Anschwellen
    const t = ctx.currentTime;
    // Lautstärke ist hier der erste Wert
    g.gain.linearRampToValueAtTime(0.06, t + 3.5);

    noiseNode = { src, gain: g };
}


function startBgm() {
    if (bg) return; // läuft schon

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();

    // Master leise
    const master = ctx.createGain();
    master.gain.value = 0.10; // Gesamtlautstärke
    master.connect(ctx.destination);

    // Ozean-Geräusch im Hintergrund
    startOceanNoise(ctx, master);


    // Etwas "wärmer" (Lowpass)
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    lp.connect(master);

    // Tempo & Pattern (8 Schritte)
    const bpm = 40; // im Original 80
    const stepDur = 60 / bpm / 2; // Achtelnoten
    const base = 196; // G3

    // Moll/“mystery” Tonfolge (Achtel)
    const melodySemis = [0, 3, 5, 7, 5, 3, 0, -2]; // g-bb-c-d-c-bb-g-f
    // Leiser "Bass-Puls" (Viertel)
    const bassSemis = [0, 0, -2, -2]; // g g f f

    function f(semi) { return base * Math.pow(2, semi / 12); }

    function blip(t0, freq, dur, type = "triangle", amp = 0.35) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);

        // weiche Hüllkurve
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(amp, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

        osc.connect(g).connect(lp);
        osc.start(t0);
        osc.stop(t0 + dur);
    }

    function bass(t0, freq, dur) {
        // Bass: sine + sehr kurz, super dezent
        blip(t0, freq, dur, "sine", 0.20);
    }

    let step = 0;
    let bassStep = 0;
    let nextT = ctx.currentTime + 0.05;

    // Scheduler (klein & stabil)
    const lookahead = 0.12;     // wie weit vorplanen
    const tickMs = 25;

    const timer = setInterval(() => {
        const now = ctx.currentTime;

        while (nextT < now + lookahead) {
            // Melody (jede Achtel)
            const mSemi = melodySemis[step % melodySemis.length];
            blip(nextT, f(mSemi), stepDur * 2.2, "triangle", 0.28); // der Faktor nach stepDur steuert die Notenlänge, z.B. 0.9

            // Bass (jede Viertel = jeder 2. Step)
            if (step % 2 === 0) {
                const bSemi = bassSemis[bassStep % bassSemis.length];
                bass(nextT, f(bSemi) / 2, stepDur * 2.2); // der Faktor nach stepDur steuert die Notenlänge, z.B. 1.8
                bassStep++;
            }

            step++;
            nextT += stepDur;
        }
    }, tickMs);

    bg = { ctx, master, timer };
}

function stopBgm() {
    if (!bg) return;
    clearInterval(bg.timer);
    try { bg.ctx.close(); } catch { }
    noiseNode = null;
    bg = null;
}

function fadeOutBgm(ms = 800) {
    if (!bg) return;

    if (noiseNode) {
        const t = bg.ctx.currentTime;
        noiseNode.gain.gain.cancelScheduledValues(t);
        noiseNode.gain.gain.linearRampToValueAtTime(0, t + 1.2);
    }


    const { ctx, master } = bg;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(0.0, t + ms / 1000);
    setTimeout(stopBgm, ms + 50);
}

const btnMusic = document.getElementById("btnMusic");
let musicOn = false;

btnMusic.addEventListener("click", () => {
    if (!musicOn) {
        startBgm();                 // aus backgroundMusic.js
        btnMusic.textContent = "⏹";
    } else {
        fadeOutBgm(600);            // oder stopBgm();
        btnMusic.textContent = "🎵";
    }
    musicOn = !musicOn;
});
