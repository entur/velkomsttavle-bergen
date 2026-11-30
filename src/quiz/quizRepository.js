/**
 * Firestore-I/O for julekalender-quizen: fasit (`adventKeys`) og svar
 * (`adventAnswers`). Reglene i firestore.rules avgjør hvem som får lese og
 * skrive hva; her er det bare spørringene.
 */
import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from 'firebase/firestore';

import { db } from '../alerts/firebase.js';
import { adventAnswerId, adventKeyId, createExpiringCache, participantName } from './quizModel.js';

const KEYS = 'adventKeys';

/** Firestore gir Timestamp; resten av koden regner med Date. */
function keyFromDocument(data) {
    return {
        date: data.date,
        correct: data.correct,
        opensAt: data.opensAt.toDate(),
        closesAt: data.closesAt.toDate(),
    };
}

/**
 * Alle fasitene for en tavle. Bare for medlemmer av tavla — reglene slipper
 * spørringen gjennom fordi den er filtrert på `boardId`.
 */
export async function fetchAdventKeys(boardId) {
    const snapshot = await getDocs(query(collection(db, KEYS), where('boardId', '==', boardId)));
    return snapshot.docs.map((document) => keyFromDocument(document.data()));
}

/**
 * Fasiter som allerede er hentet, per ID, i en time. Karusellen remonterer
 * kalenderen hvert bytte, så uten cache ville skjermen lest fasiten hvert
 * minutt. Etter en time leses den på nytt, slik at en fasit admin har rettet
 * slår gjennom på skjermen samme dag. En feil caches ikke.
 */
const revealedKeys = createExpiringCache(60 * 60 * 1000, () => Date.now());

/**
 * Fasiten for en stengt luke, eller `null`.
 *
 * Kiosken er ikke logget inn og får bare lese fasiten når luka er stengt.
 * Avvist lesing — luka er fortsatt åpen, eller dokumentet finnes ikke — gir
 * `null`, ikke en feil: da viser skjermen bare ikke gårsdagens svar.
 */
export async function fetchRevealedKey(boardId, date) {
    const id = adventKeyId(boardId, date);
    const cached = revealedKeys.get(id);
    if (cached.hit) {
        return cached.value;
    }
    try {
        const snapshot = await getDoc(doc(db, KEYS, id));
        const key = snapshot.exists() ? keyFromDocument(snapshot.data()) : null;
        revealedKeys.set(id, key);
        return key;
    } catch (error) {
        if (error && error.code === 'permission-denied') {
            return null;
        }
        throw error;
    }
}

const ANSWERS = 'adventAnswers';

function answerFromDocument(data) {
    return { email: data.email, name: data.name, date: data.date, choice: data.choice };
}

/**
 * Sender et svar. Reglene avviser det om luka ikke er åpen, om man har svart
 * før, eller om det er i en annens navn — da kaster `setDoc` med
 * `permission-denied`, og svarsiden finner ut hvorfor.
 *
 * `answeredAt` er serverens tid; reglene godtar ikke klientens.
 */
export async function submitAnswer({ boardId, date, choice, user }) {
    const email = user.email.toLowerCase();
    await setDoc(doc(db, ANSWERS, adventAnswerId(boardId, date, email)), {
        boardId,
        date,
        email,
        name: participantName(user).slice(0, 100),
        choice,
        answeredAt: serverTimestamp(),
    });
}

/** Egne svar på en tavle. Reglene slipper spørringen gjennom fordi den er filtrert på egen e-post. */
export async function fetchMyAnswers(boardId, email) {
    const snapshot = await getDocs(query(collection(db, ANSWERS), where('email', '==', email.toLowerCase())));
    return snapshot.docs
        .map((document) => ({ ...answerFromDocument(document.data()), boardId: document.data().boardId }))
        .filter((answer) => answer.boardId === boardId);
}

/** Alle svar på en tavle, til poenglista i admin. Bare for medlemmer av tavla. */
export async function fetchAnswers(boardId) {
    const snapshot = await getDocs(query(collection(db, ANSWERS), where('boardId', '==', boardId)));
    return snapshot.docs.map((document) => answerFromDocument(document.data()));
}
