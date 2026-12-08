// js/taskflow.js — delat ramverk för flerdelade uppgifter a) b) c) …
// En uppgift = ett scenario som lever kvar medan frågorna trappas.
// Tre uppgifter = ett pass, som avslutas med ett firande — en äkta
// pauspunkt i det annars oändliga flödet.
//
// Modulerna ansvarar själva för att bygga deluppgifterna och montera
// dem; det här ramverket sköter progression, chips, belöningar och
// passlogik. Förväntade element-id:n i vyn: `${view}-task-progress`,
// `${view}-feedback`, `${view}-next-wrap`, `${view}-next-btn` samt
// en visuell container (visual/svg-container) för passfirandet.
import { addReward, state } from './core.js';
import { showFeedback } from './utils.js';

export const PASS_LENGTH = 3;
export const PART_LETTERS = ['a', 'b', 'c', 'd', 'e'];

function visualContainerId(view) {
    for (const suffix of ['visual-container', 'svg-container']) {
        if (document.getElementById(`${view}-${suffix}`)) return `${view}-${suffix}`;
    }
    return null;
}

// Chips-raden: uppgiftsräknare + bokstavs-chips som grönskas.
export function renderTaskProgress(view, task) {
    const el = document.getElementById(`${view}-task-progress`);
    if (!el) return;
    if (!task || task.parts.length < 2) {
        el.classList.add('hidden');
        el.innerHTML = '';
        return;
    }
    el.classList.remove('hidden');
    const passKey = `${view}PassDone`;
    const taskNum = Math.min((state[passKey] || 0) + 1, PASS_LENGTH);
    const chips = task.parts.map((pt, i) => {
        const letter = PART_LETTERS[i];
        if (i < task.partIdx || task.done) {
            return `<span class="w-7 h-7 rounded-full bg-emerald-500 text-white font-display font-bold text-sm flex items-center justify-center" title="Del ${letter}) — klar!">✓</span>`;
        }
        if (i === task.partIdx) {
            return `<span class="w-7 h-7 rounded-full bg-purple-600 text-white font-display font-bold text-sm flex items-center justify-center ring-2 ring-purple-300" title="Del ${letter}) — nu">${letter}</span>`;
        }
        return `<span class="w-7 h-7 rounded-full bg-white border-2 border-slate-300 text-slate-400 font-display font-bold text-sm flex items-center justify-center" title="Del ${letter})">${letter}</span>`;
    }).join('');
    el.innerHTML = `
        <span class="text-xs font-extrabold text-purple-800 bg-purple-50 border border-purple-200 rounded-full px-2.5 py-1 mr-1">Uppgift ${taskNum} av ${PASS_LENGTH}</span>
        ${chips}`;
}

export function hideTaskProgress(view) {
    const el = document.getElementById(`${view}-task-progress`);
    if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
}

function setNextLabel(view, html) {
    const btn = document.getElementById(`${view}-next-btn`);
    if (btn) btn.innerHTML = html;
}

// Anropas när eleven svarat rätt på aktuell del. Sköter belöning,
// feedback, nästa-knappens etikett, passräknare och passfirande.
// singleCorrectText: feedback för enkeluppgifter (1 del). Om modulen
// saknar uppgift (task=null) behandlas frågan som enkelfråga.
export function taskPartCorrect(view, task, singleCorrectText) {
    const isMulti = task && task.parts.length >= 2;
    const isLastPart = !task || task.partIdx >= task.parts.length - 1;
    const passKey = `${view}PassDone`;

    if (!isLastPart) {
        addReward(1);
        const nextLetter = PART_LETTERS[task.partIdx + 1];
        showFeedback(`${view}-feedback`, true,
            `🎉 Rätt! Del <strong>${PART_LETTERS[task.partIdx]})</strong> är klar — fortsätt på samma uppgift!`);
        setNextLabel(view, `Vidare till ${nextLetter}) ➔`);
    } else if (isMulti) {
        task.done = true;
        renderTaskProgress(view, task);
        state[passKey] = (state[passKey] || 0) + 1;
        if (state[passKey] >= PASS_LENGTH) {
            addReward(6); // 1 för svaret + 5 passbonus — en enda stor celebering
            showFeedback(`${view}-feedback`, true,
                `🏆 <strong>PASSET KLART!</strong> Du har löst ${PASS_LENGTH} hela uppgifter! <span class="text-amber-600">+5 bonusstjärnor ⭐</span>`);
            const visId = visualContainerId(view);
            if (visId) {
                document.getElementById(visId).innerHTML = `
                    <div class="py-6 px-4 demo-pop">
                        <div class="text-6xl mb-2">🦉🎉</div>
                        <div class="font-display font-bold text-2xl sm:text-3xl text-purple-900 mb-1">PASSET KLART!</div>
                        <p class="font-bold text-slate-700">${PASS_LENGTH} uppgifter avklarade — Olle är jätterstolt!<br>
                        <span class="text-amber-600">+5 bonusstjärnor ⭐</span></p>
                        <p class="mt-2 text-sm font-bold text-slate-500">Bra jobbat! Vill du fortsätta finns ett nytt pass — eller ta en paus, du är värd det.</p>
                    </div>`;
            }
            setNextLabel(view, '🎉 Nytt pass ➔');
        } else {
            addReward(3); // 1 för svaret + 2 uppgiftsbonus
            showFeedback(`${view}-feedback`, true,
                `🎉 Rätt — och <strong>hela uppgiften är klar!</strong> Alla ${task.parts.length} delar! <span class="text-amber-600">+2 bonusstjärnor ⭐</span>`);
            setNextLabel(view, `Nästa uppgift ➔ <span class="text-xs opacity-80">(${state[passKey]} av ${PASS_LENGTH} i passet)</span>`);
        }
    } else {
        addReward(1);
        showFeedback(`${view}-feedback`, true, singleCorrectText);
        setNextLabel(view, 'Nästa uppgift ➔');
    }
    document.getElementById(`${view}-next-wrap`).classList.remove('hidden');
}

// Nästa-knappen: vidare i uppgiften om delar finns kvar, annars ny
// uppgift via genFn (och nytt pass när passet är avklarat).
export function taskNext(view, genFn) {
    const taskKey = `${view}Task`;
    const task = state[taskKey];
    if (task && task.partIdx < task.parts.length - 1) {
        task.partIdx++;
        // delbyte inom samma uppgift — kortet ska inte animera om som
        // om det vore en ny uppgift (setHintSteps läser flaggan)
        state[`_suppressCardIn_${view}`] = true;
        document.getElementById(`${view}-feedback`).classList.add('hidden');
        document.getElementById(`${view}-next-wrap`).classList.add('hidden');
        return 'advance';
    }
    const passKey = `${view}PassDone`;
    if ((state[passKey] || 0) >= PASS_LENGTH) state[passKey] = 0;
    genFn();
    return 'new';
}
