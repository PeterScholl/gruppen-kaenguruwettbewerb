(() => {
    // ====== Parameter ======
    const LOCK_MS = 120000;            // Sperrzeit nach falscher Antwort [ms]
    const SHOW_WRONG_FLASH_MS = 2000; // wie lange "rot" sichtbar bleibt (optisch)
    // =======================

    const $ = (sel) => document.querySelector(sel);
    const solutionInput = $("#solution");
    const btnInit = $("#btnInit");
    const btnStart = $("#btnStart");
    const btnReset = $("#btnReset");
    const grid = $("#grid");

    const timeEl = $("#time");
    const correctCountEl = $("#correctCount");
    const totalCountEl = $("#totalCount");
    const runStateEl = $("#runState");

    const letters = ["A", "B", "C", "D", "E"];

    const solutions = window.KAENGURU_SOLUTIONS || {};

    const selYear = $("#selYear");
    const selGrade = $("#selGrade");
    const btnUsePreset = $("#btnUsePreset");



    let solution = "";          // normalized string
    let tasks = [];             // [{id, correctLetter, solved, lockedUntil}]
    let running = false;
    let startTs = 0;
    let rafId = 0;


    function fillYearOptions() {
        selYear.innerHTML = "";
        const years = Object.keys(solutions).sort((a, b) => Number(b) - Number(a));

        selYear.append(new Option("Jahr wählen…", "", true, true));
        years.forEach(y => selYear.append(new Option(y, y)));

        selYear.disabled = false;
        selGrade.disabled = true;
        btnUsePreset.disabled = true;
    }

    function fillGradeOptions(year) {
        selGrade.innerHTML = "";
        selGrade.append(new Option("Klassenstufe…", "", true, true));

        const grades = Object.keys(solutions[year] || {});
        grades.forEach(g => selGrade.append(new Option(g, g)));

        selGrade.disabled = false;
        btnUsePreset.disabled = true;
    }

    function usePreset() {
        const y = selYear.value;
        const g = selGrade.value;
        if (!y || !g) return;

        const code = solutions[y][g];
        solutionInput.value = code;
        // optional: direkt initialisieren
        initFromInput();
    }


    function normalizeSolution(raw) {
        return (raw || "")
            .toUpperCase()
            .replace(/\s+/g, "")
            .replace(/[^A-E]/g, "");
    }

    function formatTime(ms) {
        const total = Math.max(0, ms);
        const m = Math.floor(total / 60000);
        const s = Math.floor((total % 60000) / 1000);
        const d = Math.floor((total % 1000) / 100); // tenths
        return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    function setRunState(text) {
        runStateEl.textContent = text;
    }

    function updateCounters() {
        const correct = tasks.filter(t => t.solved).length;
        correctCountEl.textContent = String(correct);
        totalCountEl.textContent = String(tasks.length);
    }

    function stopTimer() {
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
        setRunState("fertig");
    }

    function tick() {
        if (!running) return;
        const now = performance.now();
        timeEl.textContent = formatTime(now - startTs);

        // Auto-stop if all solved
        if (tasks.length && tasks.every(t => t.solved)) {
            stopTimer();
            return;
        }
        rafId = requestAnimationFrame(tick);
    }

    function startTimer() {
        if (running) return;
        running = true;
        startTs = performance.now();
        setRunState("läuft");
        rafId = requestAnimationFrame(tick);
    }

    function buildTaskIds(n) {
        // 24 => A1..A8,B1..B8,C1..C8
        // 30 => A1..A10,B1..B10,C1..C10
        const perGroup = n / 3;
        const groups = ["A", "B", "C"];
        const ids = [];
        for (const g of groups) {
            for (let i = 1; i <= perGroup; i++) {
                ids.push(`${g}${i}`);
            }
        }
        return ids;
    }

    function clearGrid() {
        grid.innerHTML = "";
    }

    function render() {
        clearGrid();
        const frag = document.createDocumentFragment();

        tasks.forEach((t, idx) => {
            const row = document.createElement("div");
            row.className = "row";
            row.dataset.taskIndex = String(idx);

            const label = document.createElement("div");
            label.className = "label";
            label.textContent = t.id;

            const choices = document.createElement("div");
            choices.className = "choices";

            letters.forEach(letter => {
                const b = document.createElement("button");
                b.className = "choice";
                b.type = "button";
                b.textContent = letter;
                b.disabled = !running || t.solved || (performance.now() < t.lockedUntil);

                b.addEventListener("click", () => handleAnswer(idx, letter));
                choices.appendChild(b);
            });

            row.appendChild(label);
            row.appendChild(choices);
            frag.appendChild(row);
        });

        grid.appendChild(frag);
        updateCounters();
    }

    function updateRowState(idx, stateClass) {
        const row = grid.querySelector(`.row[data-task-index="${idx}"]`);
        if (!row) return;
        row.classList.remove("ok", "bad");
        if (stateClass) row.classList.add(stateClass);
    }

    function refreshRowButtons(idx) {
        const t = tasks[idx];
        const row = grid.querySelector(`.row[data-task-index="${idx}"]`);
        if (!row) return;
        const now = performance.now();
        row.querySelectorAll("button.choice").forEach(btn => {
            btn.disabled = !running || t.solved || (now < t.lockedUntil);
        });
    }

    function handleAnswer(idx, letter) {
        if (!running) return;
        const t = tasks[idx];
        const now = performance.now();
        if (t.solved) return;
        if (now < t.lockedUntil) return;

        // Angeklickten Button ermitteln
        const row = grid.querySelector(`.row[data-task-index="${idx}"]`);
        const clickedBtn = [...row.querySelectorAll(".choice")]
            .find(b => b.textContent === letter);


        if (letter === t.correctLetter) {
            t.solved = true;
            clickedBtn.classList.add("correct"); //Button grün färben
            playWinMelody();

            updateRowState(idx, "ok");
            refreshRowButtons(idx);
            updateCounters();

            if (tasks.every(x => x.solved)) {
                // final time update right before stop
                timeEl.textContent = formatTime(performance.now() - startTs);
                stopTimer();
                playKangarooCheer();

                // lock all
                tasks.forEach((_, i) => refreshRowButtons(i));
            }
        } else {
            updateRowState(idx, "bad");
            clickedBtn.classList.add("wrong");
            t.lockedUntil = now + LOCK_MS;
            refreshRowButtons(idx);
            setTimeout(() => {
                // row back to neutral if not solved
                if (!t.solved) updateRowState(idx, "");
                refreshRowButtons(idx);
            }, Math.max(SHOW_WRONG_FLASH_MS, 50));
            // also re-enable after lock
            setTimeout(() => refreshRowButtons(idx), LOCK_MS + 20);
        }
    }

    function initFromInput() {
        const raw = solutionInput.value;
        const norm = normalizeSolution(raw);

        if (!(norm.length === 24 || norm.length === 30)) {
            alert("Bitte genau 24 oder 30 gültige Zeichen (A–E) eingeben. Leerzeichen werden ignoriert.");
            return;
        }

        solution = norm;
        // Lösung verbergen & sperren
        solutionInput.type = "password";
        solutionInput.disabled = true;

        const ids = buildTaskIds(solution.length);

        tasks = ids.map((id, i) => ({
            id,
            correctLetter: solution[i],
            solved: false,
            lockedUntil: 0
        }));

        // Reset state
        running = false;
        cancelAnimationFrame(rafId);
        rafId = 0;
        timeEl.textContent = "00:00";
        setRunState("bereit");

        btnStart.disabled = false;
        btnReset.disabled = false;
        btnStart.classList.add("btn-start-attention");

        render();
    }

    function resetAll() {
        if (!solution) return;
        tasks.forEach(t => { t.solved = false; t.lockedUntil = 0; });
        running = false;
        solutionInput.type = "text";
        solutionInput.disabled = false;

        cancelAnimationFrame(rafId);
        rafId = 0;
        timeEl.textContent = "00:00";
        setRunState("bereit");
        render();
    }

    function playWinMelody() {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const notes = [
            [880, 0.15], // didi
            [988, 0.15],
            [1047, 0.15], // di
            [0, 0.1],     // kurze Pause
            [784, 0.25],  // da
            [1047, 0.4]   // daaa
        ];

        let t = ctx.currentTime;

        notes.forEach(([freq, dur]) => {
            if (freq > 0) {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.frequency.value = freq;
                osc.type = "triangle"; // klingt freundlich
                gain.gain.setValueAtTime(0.15, t);
                osc.connect(gain).connect(ctx.destination);
                osc.start(t);
                osc.stop(t + dur);
            }
            t += dur;
        });
    }


    function playKangarooCheer() {
        const audio = document.getElementById("cheerSound");
        if (!audio) return;

        audio.currentTime = 0; // immer von vorne
        audio.play().catch(() => {
            // falls Browser blockt (selten nach User-Interaktion)
        });
    }

    // Events
    selYear.addEventListener("change", () => {
        const y = selYear.value;
        if (!y) {
            selGrade.disabled = true;
            btnUsePreset.disabled = true;
            return;
        }
        fillGradeOptions(y);
    });

    selGrade.addEventListener("change", () => {
        btnUsePreset.disabled = !selGrade.value;
    });

    btnUsePreset.addEventListener("click", usePreset);
    // einmal initial befüllen
    fillYearOptions();


    // Buttons
    btnInit.addEventListener("click", initFromInput);
    btnStart.addEventListener("click", () => {
        if (!tasks.length) return;
        startTimer();
        btnStart.classList.remove("btn-start-attention");
        // enable buttons
        tasks.forEach((_, i) => refreshRowButtons(i));
    });
    btnReset.addEventListener("click", resetAll);

    // Enter key = Initialisieren
    solutionInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") initFromInput();
    });
})();
