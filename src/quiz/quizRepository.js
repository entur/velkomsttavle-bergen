/**
 * Firestore-I/O for julekalender-quizen: fasit (`adventKeys`) og svar
 * (`adventAnswers`). Reglene i firestore.rules avgjør hvem som får lese og
 * skrive hva; her er det bare spørringene.
 */
import { collection, getDocs, query, where } from 'firebase/firestore';

import { db } from '../alerts/firebase.js';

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
