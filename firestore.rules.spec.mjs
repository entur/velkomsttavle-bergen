/**
 * Tester for firestore.rules.
 *
 * Kjøres med `yarn test:rules`, som starter Firestore-emulatoren rundt dem.
 * Ligger utenfor `yarn test` med vilje — de krever emulator og Java, mens
 * `yarn test` skal kunne kjøres hvor som helst. Filnavnet slutter derfor på
 * `.rules.spec.mjs`: `node --test` globber ikke `.spec.mjs`.
 *
 * Det som testes er grensene som faktisk kan misbrukes: mellom tavler, «før og
 * etter»-sjekken på meldinger, og at ingen kan gi seg selv tilgang.
 */
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { readFile } from 'node:fs/promises';
import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { normalizeBoardConfig, toFirestoreBoard } from './src/boards/boardConfig.js';
import { configFrom, draftFrom } from './src/boards/boardDraft.js';
import { ILLUSTRATIONS } from './src/illustrations/illustrations.js';

let testEnv;

/** Firestore-instans for en innlogget Entur-bruker. */
function as(email) {
    return testEnv.authenticatedContext(email, { email, email_verified: true }).firestore();
}

/** Firestore-instans uten pålogging — slik kiosken leser. */
function anonymous() {
    return testEnv.unauthenticatedContext().firestore();
}

function board(overrides = {}) {
    return {
        name: 'Bergen 3. etasje',
        placeName: 'Bergen',
        theme: 'dark',
        staffImage: true,
        top: { kind: 'video' },
        middle: [],
        carousel: [],
        createdBy: 'ola@entur.org',
        updatedBy: 'ola@entur.org',
        ...overrides,
    };
}

function alert(overrides = {}) {
    return {
        title: 'Tittel',
        body: 'Tekst',
        level: 'information',
        startsAt: new Date('2026-08-03T08:00:00Z'),
        endsAt: null,
        enabled: true,
        boardIds: ['bergen-3'],
        createdBy: 'ola@entur.org',
        updatedBy: 'ola@entur.org',
        ...overrides,
    };
}

before(async () => {
    testEnv = await initializeTestEnvironment({
        projectId: 'ent-tavleber-prd',
        firestore: {
            rules: await readFile('firestore.rules', 'utf8'),
            host: '127.0.0.1',
            port: 8080,
        },
    });
});

after(async () => {
    await testEnv.cleanup();
});

beforeEach(async () => {
    await testEnv.clearFirestore();
    // Utgangspunkt: ola eier bergen-3, kari eier oslo-1, ingen deler noe.
    await testEnv.withSecurityRulesDisabled(async (context) => {
        const db = context.firestore();
        await setDoc(doc(db, 'boards/bergen-3'), board());
        await setDoc(doc(db, 'boards/oslo-1'), board({ createdBy: 'kari@entur.org', updatedBy: 'kari@entur.org' }));
        await setDoc(doc(db, 'memberships/ola@entur.org'), { boards: ['bergen-3'] });
        await setDoc(doc(db, 'memberships/kari@entur.org'), { boards: ['oslo-1'] });
    });
});

describe('boards', () => {
    it('kan leses uten pålogging — kiosken har ingen', async () => {
        await assertSucceeds(getDoc(doc(anonymous(), 'boards/bergen-3')));
    });

    it('kan endres av den som har tilgang', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ placeName: 'Bergen sentrum' })));
    });

    it('kan ikke endres av noen uten tilgang', async () => {
        await assertFails(setDoc(doc(as('kari@entur.org'), 'boards/bergen-3'), board({ placeName: 'Kapret', updatedBy: 'kari@entur.org' })));
    });

    it('kan opprettes av enhver Entur-konto, med seg selv som createdBy', async () => {
        await assertSucceeds(setDoc(doc(as('ny@entur.org'), 'boards/ny-tavle'), board({ createdBy: 'ny@entur.org', updatedBy: 'ny@entur.org' })));
    });

    it('kan ikke opprettes i en annens navn', async () => {
        await assertFails(setDoc(doc(as('ny@entur.org'), 'boards/ny-tavle'), board({ createdBy: 'ola@entur.org', updatedBy: 'ny@entur.org' })));
    });

    it('kan ikke opprettes av en konto utenfor entur.org', async () => {
        await assertFails(setDoc(doc(as('utenfor@example.com'), 'boards/ny-tavle'), board({ createdBy: 'utenfor@example.com', updatedBy: 'utenfor@example.com' })));
    });

    it('kan ikke få createdBy overtatt ved en oppdatering', async () => {
        // Forsøk på å skrive om createdBy til en annen skal avvises …
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ createdBy: 'kari@entur.org', name: 'Nytt' })));
        // … mens den samme endringen med createdBy urørt skal gå gjennom.
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ name: 'Nytt' })));
    });

    it('kan ikke skrives i en annens navn', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ updatedBy: 'kari@entur.org' })));
    });

    it('avviser en tavle med ukjent tema', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ theme: 'lilla' })));
    });

    // theme er erstattet av topSurface/middleSurface. Feltet må være valgfritt:
    // createBoard skriver uten merge, så en ny tavle har det ikke.
    it('godtar en tavle uten tema', async () => {
        const { theme, ...utenTema } = board();
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/ny-tavle'), {
            ...utenTema,
            topSurface: 'morkebla',
            middleSurface: 'morkebla',
        }));
    });

    it('avviser en tavle der ansatt-illustrasjonen ikke er en boolean', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ staffImage: 'ja' })));
    });

    it('godtar alle de nye flatene', async () => {
        for (const surface of ['dyp-rod', 'graabla', 'mint', 'lys-gul']) {
            await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ carouselSurface: surface })));
        }
    });

    it('godtar juletema av og på, og en tavle uten feltet', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ christmas: true })));
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ christmas: false })));
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board()));
    });

    it('avviser et juletema som ikke er en boolean', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ christmas: 'ja' })));
    });

    it('godtar det lyse temaet', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ theme: 'light' })));
    });

    it('godtar begge karusell-temaene', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ carouselTheme: 'dark' })));
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ carouselTheme: 'light' })));
    });

    it('godtar en tavle uten carouselTheme — feltet er nytt i fase 3', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board()));
    });

    it('avviser et ukjent karusell-tema', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({ carouselTheme: 'lilla' })));
    });

    it('kan slettes av den som har tilgang, men ikke av andre', async () => {
        await assertFails(deleteDoc(doc(as('kari@entur.org'), 'boards/bergen-3')));
        await assertSucceeds(deleteDoc(doc(as('ola@entur.org'), 'boards/bergen-3')));
    });

    it('godtar en tavle med bunnstripe og begge flatefeltene', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            carouselSurface: 'fersken',
            bottomSurface: 'morkebla',
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        }), { merge: true }));
    });

    // Gamle dokumenter beholder carouselTheme fordi saveBoardConfig skriver med
    // merge. Klausulen for det feltet må derfor bli stående i reglene — uten
    // den avvises hver eneste lagring på en tavle som finnes fra før.
    it('godtar en tavle som fortsatt har det gamle carouselTheme', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            carouselTheme: 'dark',
            carouselSurface: 'morkebla',
        }), { merge: true }));
    });

    it('godtar en tavle helt uten de nye feltene', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board(), { merge: true }));
    });

    it('avviser ukjent flatenavn', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            carouselSurface: 'lilla',
        }), { merge: true }));
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            bottomSurface: 'lilla',
        }), { merge: true }));
    });

    it('godtar de to nye flatefeltene', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            topSurface: 'fersken',
            middleSurface: 'lys-lavendel',
        }), { merge: true }));
    });

    it('avviser ukjent flatenavn på toppen og i midten', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            topSurface: 'lilla',
        }), { merge: true }));
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            middleSurface: 'lilla',
        }), { merge: true }));
    });

    // Gamle dokumenter beholder theme fordi saveBoardConfig skriver med merge.
    // Klausulen for feltet må bli stående — men valgfri.
    it('godtar en tavle som har både theme og de nye flatene', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            theme: 'dark',
            topSurface: 'fersken',
            middleSurface: 'fersken',
        }), { merge: true }));
    });

    it('avviser bottom som ikke er en liste', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            bottom: 'vær',
        }), { merge: true }));
    });

    it('avviser en bottom-liste med for mange moduler', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), board({
            bottom: [1, 2, 3, 4, 5, 6],
        }), { merge: true }));
    });

    describe('screen', () => {
        const ola = () => as('ola@entur.org');
        const tomtScreen = { top: [], middle: [], bottom: [] };
        const elementer = (n) => Array.from({ length: n }, () => ({ type: 'text' }));

        it('godtar en tom screen', async () => {
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), board({ screen: tomtScreen }), { merge: true }));
        });

        it('avviser screen.middle med 13 elementer', async () => {
            await assertFails(setDoc(doc(ola(), 'boards/bergen-3'), board({
                screen: { ...tomtScreen, middle: elementer(13) },
            }), { merge: true }));
        });

        it('avviser screen.bottom med 2 elementer', async () => {
            await assertFails(setDoc(doc(ola(), 'boards/bergen-3'), board({
                screen: { ...tomtScreen, bottom: elementer(2) },
            }), { merge: true }));
        });

        it('avviser screen som ikke er et objekt', async () => {
            await assertFails(setDoc(doc(ola(), 'boards/bergen-3'), board({ screen: 'tull' }), { merge: true }));
        });
    });

    // Et admin-faner lastet før utrullingen kjører gammel kode som bare skriver
    // de gamle feltene. Reglene må stoppe det, ellers står screen igjen
    // utdatert og nye kiosker viser feil skjerm.
    describe('gammel admin-fane mot tavle med screen', () => {
        const ola = () => as('ola@entur.org');
        const screen = { top: [], middle: [], bottom: [] };

        async function seed(medScreen) {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'boards/bergen-3'), board(medScreen ? { screen } : {}));
            });
        }

        it('avviser en gammeldags lagring som endrer carousel uten screen', async () => {
            await seed(true);
            await assertFails(setDoc(doc(ola(), 'boards/bergen-3'), board({
                carousel: [{ type: 'greeting' }],
            }), { merge: true }));
        });

        it('godtar den samme lagringen på en tavle uten screen', async () => {
            await seed(false);
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), board({
                carousel: [{ type: 'greeting' }],
            }), { merge: true }));
        });

        it('godtar en ny lagring via toFirestoreBoard som endrer både carousel og screen', async () => {
            await seed(true);
            const config = normalizeBoardConfig('bergen-3', {
                name: 'Bergen 3. etasje',
                placeName: 'Bergen',
                carousel: [{ type: 'floorplan', plan: 'bergen-3' }],
            });
            const payload = toFirestoreBoard(config, 'ola@entur.org');
            assert.ok(payload.screen, 'nyttelasten må ha screen');
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), payload, { merge: true }));
        });

        it('godtar en lagring som bare endrer navnet', async () => {
            await seed(true);
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), board({ name: 'Nytt navn' }), { merge: true }));
        });

        // De gamle feltene kan skli fra screen: en redigering i konsollet, eller
        // en senere endring i hvordan de avledes. Ny admin skriver dem da riktig
        // på nytt, men med samme screen som før. Uten en endring i screen ville
        // regelen tatt det for en gammel fane, og «last siden på nytt» hjelper
        // aldri.
        function lagretAvNyAdmin(endringer) {
            const config = normalizeBoardConfig('bergen-3', {
                name: 'Bergen 3. etasje',
                placeName: 'Bergen',
                screen: {
                    top: [{ id: 'velkomst', type: 'welcome', greeting: 'auto', showAnimal: true }],
                    middle: [{ id: 'plan', type: 'floorplan', plan: 'bergen-3' }],
                    bottom: [],
                },
            });
            return { config, stored: { ...toFirestoreBoard(config, 'ola@entur.org'), createdBy: 'ola@entur.org', ...endringer } };
        }

        async function seedDoc(data) {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'boards/bergen-3'), data);
            });
        }

        it('(e) godtar en ny lagring når de gamle feltene har sklidd fra screen', async () => {
            const { config, stored } = lagretAvNyAdmin({ carousel: [] });
            await seedDoc(stored);
            const payload = toFirestoreBoard(config, 'ola@entur.org');
            assert.notDeepEqual(payload.carousel, stored.carousel, 'lagringen skal rette opp carousel');
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), payload, { merge: true }));
        });

        it('(f) godtar en ny lagring som bare endrer topSurface', async () => {
            // staffImage har sklidd i konsollet; brukeren endret bare flaten.
            const { config, stored } = lagretAvNyAdmin({ staffImage: false });
            await seedDoc(stored);
            const payload = toFirestoreBoard({ ...config, topSurface: 'fersken' }, 'ola@entur.org');
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), payload, { merge: true }));
        });

        it('(f) godtar en ny lagring som bare endrer topSurface, uten sklidde felt', async () => {
            const { config, stored } = lagretAvNyAdmin({});
            await seedDoc(stored);
            const payload = toFirestoreBoard({ ...config, topSurface: 'fersken' }, 'ola@entur.org');
            await assertSucceeds(setDoc(doc(ola(), 'boards/bergen-3'), payload, { merge: true }));
        });
    });

    // En admin-fane fra en tidligere versjon av ny admin skriver screen, så
    // staleSave slipper den gjennom, men den har kastet elementtypene den ikke
    // kjenner. Alle lagringer her er med merge, slik admin lagrer: en full
    // overskriving ville skjult om noe fra den forrige lagringen ble stående.
    describe('admin-fane med eldre modellversjon', () => {
        const ola = () => as('ola@entur.org');
        const config = normalizeBoardConfig('bergen-3', board());
        const payload = (rev) => toFirestoreBoard(config, 'ola@entur.org', rev);

        async function lagretMed(rev) {
            await testEnv.withSecurityRulesDisabled(async (context) => {
                await setDoc(doc(context.firestore(), 'boards/bergen-3'), payload(rev), { merge: true });
            });
        }

        const lagre = (rev) => setDoc(doc(ola(), 'boards/bergen-3'), payload(rev), { merge: true });

        it('avviser en fane fra del 1', async () => {
            await lagretMed('2-aaaaaaaa');
            await assertFails(lagre('bbbbbbbb'));
        });

        // Kjenner driftsstatusen, men ikke Looker-sider og driftsmeldinger.
        it('avviser en fane fra del 2 på en tavle lagret av del 3', async () => {
            await lagretMed('3-aaaaaaaa');
            await assertFails(lagre('2-bbbbbbbb'));
        });

        it('godtar samme versjon', async () => {
            await lagretMed('2-aaaaaaaa');
            await assertSucceeds(lagre('2-bbbbbbbb'));
        });

        it('godtar første lagring fra del 2', async () => {
            await lagretMed('aaaaaaaa');
            await assertSucceeds(lagre('2-bbbbbbbb'));
        });

        // Sammenligner tall, ikke tekst: som tekst er «10» mindre enn «2».
        it('godtar en senere versjon', async () => {
            await lagretMed('2-aaaaaaaa');
            await assertSucceeds(lagre('10-bbbbbbbb'));
        });

        // Håndredigert i konsollet. Admin må kunne lagre over det og dermed
        // reparere tavla.
        for (const [navn, verdi] of [['null', null], ['en tekst', 'tull']]) {
            it(`godtar lagring når lagret screen er ${navn}`, async () => {
                await testEnv.withSecurityRulesDisabled(async (context) => {
                    await setDoc(doc(context.firestore(), 'boards/bergen-3'), board({ screen: verdi }));
                });
                await assertSucceeds(setDoc(
                    doc(ola(), 'boards/bergen-3'),
                    toFirestoreBoard(config, 'ola@entur.org'),
                    { merge: true },
                ));
            });
        }

        it('godtar del 2 på en tavle uten screen', async () => {
            await assertSucceeds(lagre('2-bbbbbbbb'));
        });
    });
});

// De to sidene av skjemaet er hver for seg testet — configFrom/draftFrom har
// rundturtester i boardDraft.test.mjs, og reglene ovenfor skriver
// topSurface/middleSurface direkte. Ingen test har til nå kjørt dem i
// rekkefølge: en nyttelast admin-skjemaet faktisk kan produsere, godtatt av de
// faktiske reglene. Det er bare det at to filer endres sammen (skjemaet og
// firestore.rules) som har holdt dem enige — denne testen fester det, ikke
// vanen.
describe('skjemaets nyttelast og reglene er enige', () => {
    it('en tavle normalisert, rundtrippet gjennom skjemaets draft og skrevet med de ekte funksjonene, godtas', async () => {
        // Alle fire flatene satt til noe annet enn standarden, og moduler i
        // både karusellen og bunnstripa, slik at rundturen faktisk beveger noe.
        const config = normalizeBoardConfig('bergen-3', {
            name: 'Bergen 3. etasje',
            placeName: 'Bergen',
            topSurface: 'fersken',
            middleSurface: 'hvit',
            staffImage: true,
            top: { kind: 'logo' },
            carouselSurface: 'morkebla-lys',
            bottomSurface: 'lavendel',
            middle: [{ type: 'greeting', text: 'auto' }],
            carousel: [
                { type: 'floorplan', plan: 'bergen-3' },
                { type: 'departures', stopPlaceId: 'NSR:StopPlace:548', stopPlaceName: 'Bergen stasjon' },
            ],
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        const draft = draftFrom(config);
        const payload = toFirestoreBoard(configFrom(draft), 'ola@entur.org');

        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), payload, { merge: true }));
    });

    // Skjemaet bygger `screen` rett fra elementene. En tavle med alle typene,
    // visningstider og egne årstider skal gi en nyttelast reglene godtar, og
    // de gamle feltene avledet fra den skal holde seg innenfor grensene.
    it('en tavle med alle elementtypene i screen, rundtrippet gjennom draften, godtas', async () => {
        const config = normalizeBoardConfig('bergen-3', {
            name: 'Teamskjerm',
            placeName: 'Bergen',
            topSurface: 'fersken',
            middleSurface: 'hvit',
            top: { kind: 'video' },
            carouselSurface: 'morkebla-lys',
            bottomSurface: 'lavendel',
            screen: {
                top: [
                    {
                        id: 'velkomst', type: 'welcome', schedule: null, greeting: 'auto', openingHours: null,
                        showAnimal: true, seasons: { christmas: { from: '11-20', to: '01-06' } },
                    },
                    {
                        id: 'fokus', type: 'text', schedule: { days: [3, 4], time: { from: '12:00', to: '14:00' } },
                        title: 'Fokustid', body: 'Ro, takk.', illustration: ILLUSTRATIONS[0].id,
                    },
                ],
                middle: [
                    { id: 'refleks', type: 'text', schedule: { period: { from: '12-01', to: '02-28' } }, title: 'Husk refleks', body: '', illustration: null },
                    { id: 'plan', type: 'floorplan', schedule: null, plan: 'bergen-3' },
                    { id: 'avganger', type: 'departures', schedule: null, stopPlaceId: 'NSR:StopPlace:548', stopPlaceName: 'Bergen stasjon' },
                    { id: 'jul', type: 'advent', schedule: null, year: 2026, doors: ['Gløgg'] },
                ],
                bottom: [{ id: 'vaer', type: 'weather', schedule: null, name: 'Bergen', lat: 60.4, lng: 5.3 }],
            },
        });
        const payload = toFirestoreBoard(configFrom(draftFrom(config)), 'ola@entur.org');
        const { rev, ...screen } = payload.screen;
        assert.deepEqual(screen, config.screen);

        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'boards/bergen-3'), payload, { merge: true }));
    });
});

describe('memberships', () => {
    it('lar deg lese din egen oppføring', async () => {
        await assertSucceeds(getDoc(doc(as('ola@entur.org'), 'memberships/ola@entur.org')));
    });

    it('lar deg lese din egen oppføring selv om den ikke finnes', async () => {
        await assertSucceeds(getDoc(doc(as('ny@entur.org'), 'memberships/ny@entur.org')));
    });

    it('lar deg ikke lese oppføringen til en du ikke deler tavle med', async () => {
        await assertFails(getDoc(doc(as('ola@entur.org'), 'memberships/kari@entur.org')));
    });

    it('lar deg finne hvem som deler en tavle med deg', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'memberships/per@entur.org'), { boards: ['bergen-3'] });
        });
        const db = as('ola@entur.org');
        const treff = query(collection(db, 'memberships'), where('boards', 'array-contains', 'bergen-3'));
        await assertSucceeds(getDocs(treff));
    });

    it('lar deg ikke liste ut alle oppføringer', async () => {
        await assertFails(getDocs(collection(as('ola@entur.org'), 'memberships')));
    });

    it('lar deg gi bort en tavle du har', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'memberships/per@entur.org'), { boards: ['bergen-3'] }));
    });

    it('lar deg ikke gi bort en tavle du ikke har', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'memberships/per@entur.org'), { boards: ['oslo-1'] }));
    });

    it('lar deg ikke gi deg selv tilgang til en fremmed tavle', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'memberships/ola@entur.org'), { boards: ['bergen-3', 'oslo-1'] }));
    });

    it('lar deg ikke fjerne en tavle du ikke har fra en annens liste', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'memberships/per@entur.org'), { boards: ['bergen-3', 'oslo-1'] });
        });
        // ola har bare bergen-3; å skrive lista uten oslo-1 fjerner en tilgang han ikke rår over
        await assertFails(setDoc(doc(as('ola@entur.org'), 'memberships/per@entur.org'), { boards: ['bergen-3'] }));
        // men å fjerne bergen-3 og la oslo-1 stå er lov
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'memberships/per@entur.org'), { boards: ['oslo-1'] }));
    });

    it('lar deg ikke slette en oppføring', async () => {
        await assertFails(deleteDoc(doc(as('ola@entur.org'), 'memberships/ola@entur.org')));
    });

    it('lar deg gjøre krav på en tavle du selv har opprettet', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'boards/min-nye'), board({ createdBy: 'ny@entur.org', updatedBy: 'ny@entur.org' }));
        });
        await assertSucceeds(setDoc(doc(as('ny@entur.org'), 'memberships/ny@entur.org'), {
            boards: ['min-nye'], claiming: 'min-nye',
        }));
    });

    it('lar deg ikke gjøre krav på en tavle du ikke har opprettet', async () => {
        await assertFails(setDoc(doc(as('ny@entur.org'), 'memberships/ny@entur.org'), {
            boards: ['bergen-3'], claiming: 'bergen-3',
        }));
    });

    it('lar deg ikke smugle en ekstra tavle inn sammen med et gyldig krav', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'boards/min-nye'), board({ createdBy: 'ny@entur.org', updatedBy: 'ny@entur.org' }));
        });
        await assertFails(setDoc(doc(as('ny@entur.org'), 'memberships/ny@entur.org'), {
            boards: ['min-nye', 'bergen-3'], claiming: 'min-nye',
        }));
    });

    it('lar deg ikke gjøre krav i en annens navn', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'boards/min-nye'), board({ createdBy: 'ny@entur.org', updatedBy: 'ny@entur.org' }));
        });
        await assertFails(setDoc(doc(as('ny@entur.org'), 'memberships/per@entur.org'), {
            boards: ['min-nye'], claiming: 'min-nye',
        }));
    });

    it('lar deg ikke gjøre krav på en tavle som ikke finnes', async () => {
        await assertFails(setDoc(doc(as('ny@entur.org'), 'memberships/ny@entur.org'), {
            boards: ['finnes-ikke'], claiming: 'finnes-ikke',
        }));
    });
});

describe('alerts', () => {
    it('kan leses uten pålogging', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'alerts/a1'), alert());
        });
        await assertSucceeds(getDoc(doc(anonymous(), 'alerts/a1')));
    });

    it('kan opprettes på en tavle du har', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), 'alerts/a1'), alert()));
    });

    it('kan ikke opprettes på en tavle du ikke har', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'alerts/a1'), alert({ boardIds: ['oslo-1'] })));
    });

    it('kan ikke opprettes med en blanding av dine og andres tavler', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'alerts/a1'), alert({ boardIds: ['bergen-3', 'oslo-1'] })));
    });

    it('kan ikke opprettes uten tavle', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'alerts/a1'), alert({ boardIds: [] })));
    });

    it('kan ikke avpubliseres fra en tavle du ikke har', async () => {
        // Meldinga står på begge tavler. ola har bare bergen-3.
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'alerts/delt'), alert({ boardIds: ['bergen-3', 'oslo-1'] }));
        });
        // Å skrive den om til bare bergen-3 ville tatt den ned fra oslo-1.
        await assertFails(setDoc(doc(as('ola@entur.org'), 'alerts/delt'), alert({ boardIds: ['bergen-3'] })));
    });

    it('kan ikke endres når den står på en tavle du ikke har', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'alerts/delt'), alert({ boardIds: ['bergen-3', 'oslo-1'] }));
        });
        await assertFails(setDoc(doc(as('ola@entur.org'), 'alerts/delt'), alert({ boardIds: ['bergen-3', 'oslo-1'], title: 'Kapret' })));
    });

    it('kan slettes bare når alle tavlene er dine', async () => {
        await testEnv.withSecurityRulesDisabled(async (context) => {
            await setDoc(doc(context.firestore(), 'alerts/min'), alert());
            await setDoc(doc(context.firestore(), 'alerts/delt'), alert({ boardIds: ['bergen-3', 'oslo-1'] }));
        });
        await assertFails(deleteDoc(doc(as('ola@entur.org'), 'alerts/delt')));
        await assertSucceeds(deleteDoc(doc(as('ola@entur.org'), 'alerts/min')));
    });

    it('kan ikke skrives i en annens navn', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'alerts/a1'), alert({ updatedBy: 'kari@entur.org' })));
    });

    it('krever verifisert e-post', async () => {
        const uverifisert = testEnv.authenticatedContext('ola@entur.org', {
            email: 'ola@entur.org', email_verified: false,
        }).firestore();
        await assertFails(setDoc(doc(uverifisert, 'alerts/a1'), alert()));
    });
});

describe('admins-collectionen er borte', () => {
    it('kan verken leses eller skrives', async () => {
        await assertFails(getDoc(doc(as('ola@entur.org'), 'admins/ola@entur.org')));
        await assertFails(setDoc(doc(as('ola@entur.org'), 'admins/ola@entur.org'), { addedBy: 'meg' }));
    });
});

/**
 * Julekalenderens fasit og svar.
 *
 * Vinduet legges rundt «nå» fordi reglene sammenligner med emulatorens
 * `request.time`, som er ekte tid. Grensene testes med ett sekunds margin.
 */
const HOUR = 3600 * 1000;
const KEY_ID = 'bergen-3_2026-12-14';

function adventKey(overrides = {}) {
    return {
        boardId: 'bergen-3',
        date: '2026-12-14',
        correct: 1,
        opensAt: new Date(Date.now() - HOUR),
        closesAt: new Date(Date.now() + HOUR),
        ...overrides,
    };
}

function answer(email, overrides = {}) {
    return {
        boardId: 'bergen-3',
        date: '2026-12-14',
        email,
        name: 'Navn Navnesen',
        choice: 1,
        answeredAt: serverTimestamp(),
        ...overrides,
    };
}

async function seedKey(overrides = {}) {
    await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), `adventKeys/${KEY_ID}`), adventKey(overrides));
    });
}

async function seedAnswer(email, overrides = {}) {
    await testEnv.withSecurityRulesDisabled(async (context) => {
        await setDoc(doc(context.firestore(), `adventAnswers/${KEY_ID}_${email}`), { ...answer(email), answeredAt: new Date(), ...overrides });
    });
}

describe('adventKeys', () => {
    it('kan skrives og leses av medlem av tavla', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), `adventKeys/${KEY_ID}`), adventKey()));
        await assertSucceeds(getDoc(doc(as('ola@entur.org'), `adventKeys/${KEY_ID}`)));
    });

    it('kan ikke skrives av noen uten tilgang til tavla', async () => {
        await assertFails(setDoc(doc(as('kari@entur.org'), `adventKeys/${KEY_ID}`), adventKey()));
    });

    it('kan ikke leses av andre mens luka er åpen — heller ikke av kiosken', async () => {
        await seedKey();
        await assertFails(getDoc(doc(anonymous(), `adventKeys/${KEY_ID}`)));
        await assertFails(getDoc(doc(as('kari@entur.org'), `adventKeys/${KEY_ID}`)));
    });

    it('kan leses av alle når luka er stengt, slik at skjermen kan vise gårsdagens svar', async () => {
        await seedKey({ opensAt: new Date(Date.now() - 25 * HOUR), closesAt: new Date(Date.now() - 1000) });
        await assertSucceeds(getDoc(doc(anonymous(), `adventKeys/${KEY_ID}`)));
    });

    it('kan listes av medlem for egen tavle', async () => {
        await seedKey();
        await assertSucceeds(getDocs(query(collection(as('ola@entur.org'), 'adventKeys'), where('boardId', '==', 'bergen-3'))));
    });

    it('kan slettes av medlem, ikke av andre', async () => {
        await seedKey();
        await assertFails(deleteDoc(doc(as('kari@entur.org'), `adventKeys/${KEY_ID}`)));
        await assertSucceeds(deleteDoc(doc(as('ola@entur.org'), `adventKeys/${KEY_ID}`)));
    });

    // Admin-skjemaet sletter fasiten for alle luker som ikke er quiz, også de
    // som aldri har hatt en. Et dokument som ikke finnes, har ingen
    // resource.data å slå opp tavla i.
    it('lar medlem slette en fasit som ikke finnes', async () => {
        await assertSucceeds(deleteDoc(doc(as('ola@entur.org'), 'adventKeys/bergen-3_2026-12-01')));
        await assertFails(deleteDoc(doc(as('kari@entur.org'), 'adventKeys/bergen-3_2026-12-01')));
    });

    it('godtar admin-skjemaets lagring: tavle, fasit og slettinger i én batch', async () => {
        const db = as('ola@entur.org');
        const batch = writeBatch(db);
        batch.set(doc(db, 'boards/bergen-3'), board(), { merge: true });
        batch.set(doc(db, `adventKeys/${KEY_ID}`), adventKey());
        batch.delete(doc(db, 'adventKeys/bergen-3_2026-12-01'));
        await assertSucceeds(batch.commit());
    });

    it('avviser feil ID, ugyldig fasit og ekstra felt', async () => {
        const db = as('ola@entur.org');
        await assertFails(setDoc(doc(db, 'adventKeys/bergen-3_2026-12-15'), adventKey()));
        await assertFails(setDoc(doc(db, `adventKeys/${KEY_ID}`), adventKey({ correct: 4 })));
        await assertFails(setDoc(doc(db, `adventKeys/${KEY_ID}`), adventKey({ correct: '1' })));
        await assertFails(setDoc(doc(db, `adventKeys/${KEY_ID}`), adventKey({ hint: 'x' })));
        await assertFails(setDoc(doc(db, `adventKeys/${KEY_ID}`), adventKey({ closesAt: new Date(Date.now() - 2 * HOUR) })));
    });

    it('kan ikke flyttes til en tavle man ikke har tilgang til', async () => {
        await assertFails(setDoc(doc(as('ola@entur.org'), 'adventKeys/oslo-1_2026-12-14'), adventKey({ boardId: 'oslo-1' })));
    });
});

describe('adventAnswers', () => {
    beforeEach(async () => {
        await seedKey();
    });

    const OLA = `adventAnswers/${KEY_ID}_ola@entur.org`;

    it('kan opprettes av en Entur-bruker i eget navn mens luka er åpen', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), OLA), answer('ola@entur.org')));
    });

    it('kan ikke opprettes i en annens navn', async () => {
        await assertFails(setDoc(doc(as('kari@entur.org'), OLA), answer('ola@entur.org')));
        await assertFails(setDoc(doc(as('kari@entur.org'), `adventAnswers/${KEY_ID}_kari@entur.org`), answer('ola@entur.org')));
    });

    it('kan ikke sendes to ganger', async () => {
        await assertSucceeds(setDoc(doc(as('ola@entur.org'), OLA), answer('ola@entur.org')));
        await assertFails(setDoc(doc(as('ola@entur.org'), OLA), answer('ola@entur.org', { choice: 2 })));
    });

    it('kan ikke sendes etter at luka har stengt', async () => {
        await seedKey({ opensAt: new Date(Date.now() - 25 * HOUR), closesAt: new Date(Date.now() - 1000) });
        await assertFails(setDoc(doc(as('ola@entur.org'), OLA), answer('ola@entur.org')));
    });

    it('kan ikke sendes før luka har åpnet', async () => {
        await seedKey({ opensAt: new Date(Date.now() + 1000), closesAt: new Date(Date.now() + 25 * HOUR) });
        await assertFails(setDoc(doc(as('ola@entur.org'), OLA), answer('ola@entur.org')));
    });

    it('kan ikke sendes til en luke uten fasit', async () => {
        await assertFails(setDoc(
            doc(as('ola@entur.org'), 'adventAnswers/bergen-3_2026-12-15_ola@entur.org'),
            answer('ola@entur.org', { date: '2026-12-15' }),
        ));
    });

    it('avviser ugyldig valg, klientens tidspunkt og ekstra felt', async () => {
        const db = as('ola@entur.org');
        await assertFails(setDoc(doc(db, OLA), answer('ola@entur.org', { choice: 4 })));
        await assertFails(setDoc(doc(db, OLA), answer('ola@entur.org', { choice: '1' })));
        await assertFails(setDoc(doc(db, OLA), answer('ola@entur.org', { answeredAt: new Date() })));
        await assertFails(setDoc(doc(db, OLA), answer('ola@entur.org', { points: 24 })));
    });

    it('krever innlogget, verifisert Entur-bruker', async () => {
        await assertFails(setDoc(doc(anonymous(), OLA), answer('ola@entur.org')));
        const uverifisert = testEnv.authenticatedContext('ola@entur.org', { email: 'ola@entur.org', email_verified: false }).firestore();
        await assertFails(setDoc(doc(uverifisert, OLA), answer('ola@entur.org')));
    });

    it('kan leses av eieren og av medlem av tavla, ikke av andre', async () => {
        await seedAnswer('per@entur.org');
        const PER = `adventAnswers/${KEY_ID}_per@entur.org`;
        await assertSucceeds(getDoc(doc(as('per@entur.org'), PER)));
        await assertSucceeds(getDoc(doc(as('ola@entur.org'), PER)));
        await assertFails(getDoc(doc(as('kari@entur.org'), PER)));
        await assertFails(getDoc(doc(anonymous(), PER)));
    });

    it('kan listes av medlem for tavla, og av eieren for egne svar', async () => {
        await seedAnswer('per@entur.org');
        await assertSucceeds(getDocs(query(collection(as('ola@entur.org'), 'adventAnswers'), where('boardId', '==', 'bergen-3'))));
        await assertSucceeds(getDocs(query(collection(as('per@entur.org'), 'adventAnswers'), where('email', '==', 'per@entur.org'))));
        await assertFails(getDocs(query(collection(as('kari@entur.org'), 'adventAnswers'), where('boardId', '==', 'bergen-3'))));
    });

    it('kan verken endres eller slettes, heller ikke av medlem', async () => {
        await seedAnswer('per@entur.org');
        const PER = `adventAnswers/${KEY_ID}_per@entur.org`;
        await assertFails(updateDoc(doc(as('per@entur.org'), PER), { choice: 2 }));
        await assertFails(updateDoc(doc(as('ola@entur.org'), PER), { choice: 2 }));
        await assertFails(deleteDoc(doc(as('ola@entur.org'), PER)));
    });
});
