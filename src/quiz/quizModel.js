/**
 * Quizen i julekalenderen: ID-er, poeng og trekning.
 *
 * Uten JSX og uten Firebase-import, slik at reglene for poeng og trekning kan
 * testes med `node --test`. Firestore-reglene håndhever hvem som kan svare og
 * når; her regnes det bare ut hva svarene er verdt.
 */
import { adventDate, isQuizDoor, osloDateParts } from '../boards/advent.js';
import { findElement } from '../boards/boardConfig.js';

/** ID-en til fasiten for én luke: `{tavle}_{YYYY-MM-DD}`. Samme form som reglene krever. */
export function adventKeyId(boardId, date) {
    return `${boardId}_${date}`;
}

/**
 * ID-en til ett svar: `{tavle}_{YYYY-MM-DD}_{e-post}`.
 *
 * ID-en er hele grunnen til at man bare kan svare én gang: reglene tillater
 * bare `create`, og et andre svar på samme luke ville vært en `update`.
 * E-posten med små bokstaver, som `callerEmail()` i reglene.
 */
export function adventAnswerId(boardId, date, email) {
    return `${boardId}_${date}_${email.toLowerCase()}`;
}

/** Navnet som står i poenglista og på vinneren. Uten Google-navn: e-posten. */
export function participantName(user) {
    const name = typeof user.displayName === 'string' ? user.displayName.trim() : '';
    return name || user.email;
}

/**
 * Poeng per deltaker: ett for hvert riktige svar på en luke som er stengt.
 *
 * Bare stengte luker teller, slik at poenglista i admin ikke røper hvem som har
 * svart riktig i dag mens luka er åpen. Et svar på en dato uten fasit — luka er
 * gjort om til tekst etterpå — er et svar, men gir ikke poeng.
 *
 * Poengene regnes alltid ut på nytt fra svar og fasit, så en rettet fasit slår
 * gjennom for alle uten at noe lagret må endres.
 */
export function scoreParticipants(answers, keys, now) {
    const closedKeys = new Map();
    for (const key of keys) {
        if (key.closesAt.getTime() <= now.getTime()) {
            closedKeys.set(key.date, key.correct);
        }
    }

    const people = new Map();
    for (const answer of answers) {
        const person = people.get(answer.email) ?? { email: answer.email, name: answer.name, answered: 0, points: 0 };
        person.answered += 1;
        if (closedKeys.has(answer.date) && closedKeys.get(answer.date) === answer.choice) {
            person.points += 1;
        }
        people.set(answer.email, person);
    }

    return [...people.values()].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'nb'));
}

/**
 * Vektet trekning: ett lodd per poeng. `randomInt(n)` gir et heltall 0..n-1.
 *
 * Tilfeldigheten kommer utenfra slik at fordelingen kan testes med faste tall.
 * Uten noen poeng finnes det ingen lodd, og ingen vinner.
 */
export function drawWinner(participants, randomInt) {
    const total = participants.reduce((sum, person) => sum + person.points, 0);
    if (total === 0) {
        return null;
    }
    let ticket = randomInt(total);
    for (const person of participants) {
        if (ticket < person.points) {
            return person;
        }
        ticket -= person.points;
    }
    return null;
}

/**
 * Et tilfeldig heltall 0..n-1 fra `crypto.getRandomValues`, ikke `Math.random`.
 *
 * Verdier i den ufullstendige siste «runden» av 2³² forkastes, ellers ville de
 * laveste tallene vært en anelse mer sannsynlige — og dette trekker en premie.
 */
export function secureRandomInt(n) {
    const range = 0x100000000;
    const limit = range - (range % n);
    const buffer = new Uint32Array(1);
    for (;;) {
        globalThis.crypto.getRandomValues(buffer);
        if (buffer[0] < limit) {
            return buffer[0] % n;
        }
    }
}

/**
 * En enkel cache der hver verdi går ut etter `ttlMs`. `get` gir `{ hit, value }`,
 * slik at `null` («finnes ikke») kan caches som et treff.
 *
 * Klokka kommer utenfra slik at utløpet kan testes uten å vente.
 */
export function createExpiringCache(ttlMs, clock) {
    const entries = new Map();
    return {
        get(id) {
            const entry = entries.get(id);
            if (!entry || clock() - entry.at >= ttlMs) {
                return { hit: false, value: undefined };
            }
            return { hit: true, value: entry.value };
        },
        set(id, value) {
            entries.set(id, { value, at: clock() });
        },
    };
}

/**
 * Hva svarsiden skal vise akkurat nå.
 *
 * Datoen leses i norsk tid: svarsiden kjører på telefoner, og en telefon som
 * står i en annen tidssone skal ikke få feil luke. Reglene avgjør uansett om
 * et svar godtas; dette er bare for å vise riktig side.
 */
export function quizStatus(board, now) {
    const advent = findElement(board.screen.middle, 'advent');
    if (!advent) {
        return { kind: 'noCalendar' };
    }
    const today = osloDateParts(now);
    const year = advent.year ?? today.year;
    if (today.year === year && today.month === 12 && today.day <= advent.doors.length) {
        const door = today.day;
        return isQuizDoor(advent.doors[door - 1])
            ? { kind: 'open', door, date: adventDate(year, door) }
            : { kind: 'textDoor', door };
    }
    if (today.year > year || (today.year === year && today.month === 12)) {
        return { kind: 'after' };
    }
    return { kind: 'before' };
}
