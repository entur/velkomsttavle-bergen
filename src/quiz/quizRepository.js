/**
 * Firestore-I/O for julekalender-quizen: fasit (`adventKeys`) og svar
 * (`adventAnswers`). Reglene i firestore.rules avgjør hvem som får lese og
 * skrive hva; her er det bare spørringene.
 */
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';

import { db } from '../alerts/firebase.js';
import { adventKeyId } from './quizModel.js';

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
 * Fasiter som allerede er hentet, per ID. Bare treff og «finnes ikke» caches:
 * en stengt luke endrer seg sjelden, og karusellen remonterer kalenderen hvert
 * bytte. En feil caches ikke — den prøves igjen neste gang.
 */
const revealedKeys = new Map();

/**
 * Fasiten for en stengt luke, eller `null`.
 *
 * Kiosken er ikke logget inn og får bare lese fasiten når luka er stengt.
 * Avvist lesing — luka er fortsatt åpen, eller dokumentet finnes ikke — gir
 * `null`, ikke en feil: da viser skjermen bare ikke gårsdagens svar.
 */
export async function fetchRevealedKey(boardId, date) {
    const id = adventKeyId(boardId, date);
    if (revealedKeys.has(id)) {
        return revealedKeys.get(id);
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
