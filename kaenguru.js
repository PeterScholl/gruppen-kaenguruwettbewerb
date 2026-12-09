(() => {
    // ====== Parameter ======
    const DEFAULT_LOCK_MS = 120000;    // Standard-Sperrzeit nach falscher Antwort [ms]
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

    const lockSecInput = $("#lockSec");
    const selectBar = $("#selectBar");
    const btnInfo = $("#btnInfo");
    const infoDialog = $("#infoDialog");

    let solution = null;        // [["A"], ["B","D"], ...] – richtige Antworten je Aufgabe
    let tasks = [];             // [{id, correctLetters, solved, lockedUntil, excluded}]
    let running = false;
    let finished = false;
    let startTs = 0;
    let rafId = 0;
    let lockMs = DEFAULT_LOCK_MS;

    // Auswahl nur vor dem Start möglich
    const canEditSelection = () => tasks.length > 0 && !running && !finished;
    const activeTasks = () => tasks.filter(t => !t.excluded);
    const allActiveSolved = () => {
        const a = activeTasks();
        return a.length > 0 && a.every(t => t.solved);
    };

    function readLockMs() {
        const sec = Number(lockSecInput.value);
        if (!Number.isFinite(sec) || sec < 0) {
            lockSecInput.value = String(DEFAULT_LOCK_MS / 1000);
            return DEFAULT_LOCK_MS;
        }
        return Math.round(sec * 1000);
    }

    function updateControls() {
        const editable = canEditSelection();
        selectBar.hidden = !editable;
        lockSecInput.disabled = running;
        grid.classList.toggle("running", running || finished);
    }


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


    // Zerlegt den Lösungscode in eine Liste von Antwortmengen.
    // "AB[CD]E" => [["A"], ["B"], ["C","D"], ["E"]]  – [..] = mehrere richtige Antworten
    // Leerzeichen und ungültige Zeichen werden ignoriert.
    function parseSolution(raw) {
        const cleaned = (raw || "").toUpperCase().replace(/[^A-E\[\]]/g, "");
        const result = [];
        let group = null;
        for (const ch of cleaned) {
            if (ch === "[") {
                group = [];
            } else if (ch === "]") {
                if (group && group.length) result.push([...new Set(group)]);
                group = null;
            } else if (group) {
                group.push(ch);
            } else {
                result.push([ch]);
            }
        }
        if (group && group.length) result.push([...new Set(group)]); // nicht geschlossene Klammer
        return result;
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
        const active = activeTasks();
        const correct = active.filter(t => t.solved).length;
        correctCountEl.textContent = String(correct);
        totalCountEl.textContent = String(active.length);
    }

    function stopTimer() {
        running = false;
        finished = true;
        cancelAnimationFrame(rafId);
        rafId = 0;
        setRunState("fertig");
        updateControls();
    }

    function tick() {
        if (!running) return;
        const now = performance.now();
        timeEl.textContent = formatTime(now - startTs);

        // Auto-stop if all solved
        if (allActiveSolved()) {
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
        updateControls();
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
        const editable = canEditSelection();

        tasks.forEach((t, idx) => {
            const row = document.createElement("div");
            row.className = "row";
            if (t.excluded) row.classList.add("excluded");
            row.dataset.taskIndex = String(idx);

            const label = document.createElement(editable ? "label" : "div");
            label.className = "label";
            if (editable) {
                const cb = document.createElement("input");
                cb.type = "checkbox";
                cb.checked = !t.excluded;
                cb.title = "Aufgabe im Wettbewerb verwenden";
                cb.addEventListener("change", () => {
                    t.excluded = !cb.checked;
                    row.classList.toggle("excluded", t.excluded);
                    updateCounters();
                    updateGroupToggles();
                });
                label.appendChild(cb);
            }
            label.appendChild(document.createTextNode(t.id));

            const choices = document.createElement("div");
            choices.className = "choices";

            letters.forEach(letter => {
                const b = document.createElement("button");
                b.className = "choice";
                b.type = "button";
                b.textContent = letter;
                b.disabled = !running || t.solved || t.excluded || (performance.now() < t.lockedUntil);

                b.addEventListener("click", () => handleAnswer(idx, letter));
                choices.appendChild(b);
            });

            row.appendChild(label);
            row.appendChild(choices);
            frag.appendChild(row);
        });

        grid.appendChild(frag);
        updateCounters();
        updateControls();
        updateGroupToggles();
    }

    // Block-Checkboxen: an / aus / teilweise (indeterminate)
    function updateGroupToggles() {
        selectBar.querySelectorAll("input[data-group]").forEach(cb => {
            const groupTasks = tasks.filter(t => t.id.startsWith(cb.dataset.group));
            const active = groupTasks.filter(t => !t.excluded).length;
            cb.checked = groupTasks.length > 0 && active === groupTasks.length;
            cb.indeterminate = active > 0 && active < groupTasks.length;
        });
    }

    function setGroup(group, enabled) {
        if (!canEditSelection()) return;
        tasks.forEach(t => {
            if (t.id.startsWith(group)) t.excluded = !enabled;
        });
        render();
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
            btn.disabled = !running || t.solved || t.excluded || (now < t.lockedUntil);
        });
    }

    function handleAnswer(idx, letter) {
        if (!running) return;
        const t = tasks[idx];
        const now = performance.now();
        if (t.solved || t.excluded) return;
        if (now < t.lockedUntil) return;

        // Angeklickten Button ermitteln
        const row = grid.querySelector(`.row[data-task-index="${idx}"]`);
        const clickedBtn = [...row.querySelectorAll(".choice")]
            .find(b => b.textContent === letter);


        if (t.correctLetters.includes(letter)) {
            t.solved = true;
            clickedBtn.classList.add("correct"); //Button grün färben
            playWinMelody();

            updateRowState(idx, "ok");
            refreshRowButtons(idx);
            updateCounters();

            if (allActiveSolved()) {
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
            t.lockedUntil = now + lockMs;
            refreshRowButtons(idx);
            setTimeout(() => {
                // row back to neutral if not solved
                if (!t.solved) updateRowState(idx, "");
                refreshRowButtons(idx);
            }, Math.max(SHOW_WRONG_FLASH_MS, 50));
            // also re-enable after lock
            setTimeout(() => refreshRowButtons(idx), lockMs + 20);
        }
    }

    function initFromInput() {
        const raw = solutionInput.value;
        const parsed = parseSolution(raw);

        if (!(parsed.length === 24 || parsed.length === 30)) {
            alert("Bitte genau 24 oder 30 Antworten (A–E) eingeben. Leerzeichen werden ignoriert.\n" +
                "Mehrere richtige Antworten für eine Aufgabe in eckige Klammern setzen, z. B. [BA].\n" +
                `Erkannt: ${parsed.length} Antworten.`);
            return;
        }

        solution = parsed;
        // Lösung verbergen & sperren
        solutionInput.type = "password";
        solutionInput.disabled = true;

        const ids = buildTaskIds(solution.length);

        tasks = ids.map((id, i) => ({
            id,
            correctLetters: solution[i],
            solved: false,
            lockedUntil: 0,
            excluded: false
        }));

        // Reset state
        running = false;
        finished = false;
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
        finished = false;
        solutionInput.type = "text";
        solutionInput.disabled = false;

        cancelAnimationFrame(rafId);
        rafId = 0;
        timeEl.textContent = "00:00";
        setRunState("bereit");
        btnStart.disabled = false;
        btnStart.classList.add("btn-start-attention");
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
        if (!tasks.length || running || finished) return;
        if (!activeTasks().length) {
            alert("Bitte mindestens eine Aufgabe auswählen.");
            return;
        }
        lockMs = readLockMs();
        startTimer();
        btnStart.disabled = true;
        btnStart.classList.remove("btn-start-attention");
        // Auswahl-Häkchen ausblenden, Antwort-Buttons freigeben
        render();
    });
    btnReset.addEventListener("click", resetAll);

    // Aufgabenauswahl
    selectBar.addEventListener("change", (e) => {
        const cb = e.target.closest("input[data-group]");
        if (cb) setGroup(cb.dataset.group, cb.checked);
    });

    // Info-Dialog
    btnInfo.addEventListener("click", () => infoDialog.showModal());
    infoDialog.addEventListener("click", (e) => {
        // Klick auf den Hintergrund schließt den Dialog
        if (e.target === infoDialog) infoDialog.close();
    });

    // Enter key = Initialisieren
    solutionInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") initFromInput();
    });
})();
