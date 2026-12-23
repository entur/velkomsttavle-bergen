import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    BOTTOM_TYPES,
    ELEMENT_ID_PATTERN,
    ELEMENT_TYPES,
    FIELDS,
    FIELD_LIMITS,
    MODULE_LABELS,
    STATUS_CHECKS_MAX,
    STATUS_NAME_MAX_LENGTH,
    STATUS_TITLE_MAX_LENGTH,
    TEXT_BODY_MAX_LENGTH,
    TEXT_TITLE_MAX_LENGTH,
    boardHeading,
    findElement,
    findModule,
    legacyFieldsFrom,
    legacyScreen,
    normalizeBoardConfig,
    toFirestoreBoard,
} from './boardConfig.js';
import { DEFAULT_SEASONS } from './season.js';
import { ILLUSTRATIONS } from '../illustrations/illustrations.js';

// En id fra den ekte katalogen, ikke en bokstavelig: katalogen synkes ukentlig,
// og en omdøpt illustrasjon skal ikke gjøre testene røde.
const ILLUSTRATION_ID = ILLUSTRATIONS[0].id;

/**
 * Et dokument slik det ser ut i Firestore for dagens Bergen-tavle. `staffImage`
 * ligger her bevisst inne i greeting-modulen, på formen fra før migreringen
 * til toppnivå — det gjør at mange tester treffer migreringsveien gratis.
 */
function bergenDocument() {
    return {
        name: 'Bergen 3. etasje',
        placeName: 'Bergen',
        top: { kind: 'video' },
        middle: [{ type: 'greeting', text: 'auto', staffImage: true }],
        carousel: [
            { type: 'weather', name: 'Bergen', lat: 60.39299, lng: 5.32415 },
            { type: 'floorplan', plan: 'bergen-3' },
        ],
    };
}

/** Elementene uten id og visningstid, så forventningene fra modulene kan gjenbrukes. */
function modules(list) {
    return list.map(({ id, schedule, ...module }) => module);
}

function welcomeOf(config) {
    return findElement(config.screen.top, 'welcome');
}

function text(title, extra = {}) {
    return { type: 'text', title, ...extra };
}

describe('katalogen over felt og elementtyper', () => {
    it('har tre felt med hver sin grense', () => {
        assert.deepEqual(FIELDS, ['top', 'middle', 'bottom']);
        assert.deepEqual(FIELD_LIMITS, { top: 12, middle: 12, bottom: 1 });
    });

    it('sier hvor hver type kan stå, og om den kan stå flere ganger', () => {
        assert.deepEqual(ELEMENT_TYPES.welcome, { fields: ['top'], multiple: false });
        assert.deepEqual(ELEMENT_TYPES.text, { fields: ['top', 'middle'], multiple: true });
        assert.deepEqual(ELEMENT_TYPES.weather, { fields: ['middle', 'bottom'], multiple: false });
        for (const type of ['floorplan', 'departures', 'advent']) {
            assert.deepEqual(ELEMENT_TYPES[type], { fields: ['middle'], multiple: false }, type);
        }
    });

    it('har grensene for tekstsiden og id-ene', () => {
        assert.equal(TEXT_TITLE_MAX_LENGTH, 60);
        assert.equal(TEXT_BODY_MAX_LENGTH, 280);
        assert.ok(ELEMENT_ID_PATTERN.test('k3f9-a'));
        assert.equal(ELEMENT_ID_PATTERN.test('Stor'), false);
        assert.equal(ELEMENT_ID_PATTERN.test('a'.repeat(41)), false);
    });
});

describe('normalizeBoardConfig', () => {
    it('beholder et gyldig dokument', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        assert.equal(config.id, 'bergen-3');
        assert.equal(config.name, 'Bergen 3. etasje');
        assert.equal(config.placeName, 'Bergen');
        assert.equal(config.top.kind, 'video');
        assert.equal(welcomeOf(config).greeting, 'auto');
        assert.equal(config.screen.middle.length, 2);
    });

    it('eksponerer ikke lenger de gamle listene', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        for (const field of ['middle', 'carousel', 'bottom', 'staffImage']) {
            assert.equal(field in config, false, field);
        }
    });

    it('hopper over modultyper den ikke kjenner', () => {
        // Typen her må være en som IKKE står i katalogen. Testen brukte
        // opprinnelig `departures`, men den finnes fra fase 3 — poenget er at en
        // kiosk som ikke er lastet på nytt skal tåle en modultype fra framtida.
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [{ type: 'kantinemeny', rett: 'fiskesuppe' }, { type: 'floorplan', plan: 'bergen-3' }],
        });
        assert.deepEqual(config.screen.middle, [
            { id: 'floorplan', type: 'floorplan', schedule: null, plan: 'bergen-3' },
        ]);
    });

    it('beholder bare den første modulen av hver type', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [
                { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
                { type: 'weather', name: 'Oslo', lat: 59.9, lng: 10.7 },
            ],
        });
        assert.equal(config.screen.middle.length, 1);
        assert.equal(config.screen.middle[0].name, 'Bergen');
    });

    // Et gammelt dokument skal gi nøyaktig samme skjerm som før, og den gamle
    // koden satte katalogens rekkefølge. Bare `screen` styrer rekkefølgen selv.
    it('tvinger rekkefølgen fra katalogen for et gammelt dokument', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [{ type: 'floorplan', plan: 'bergen-3' }, { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        assert.deepEqual(config.screen.middle.map((m) => m.type), ['weather', 'floorplan']);
    });

    it('dropper vær uten brukbare koordinater', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [{ type: 'weather', name: 'Bergen', lat: 'nord', lng: 5.3 }],
        });
        assert.deepEqual(config.screen.middle, []);
    });

    it('dropper plantegning med ukjent plan', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [{ type: 'floorplan', plan: 'oslo-7' }],
        });
        assert.deepEqual(config.screen.middle, []);
    });

    it('faller tilbake til video når toppen er ukjent eller mangler', () => {
        assert.equal(normalizeBoardConfig('x', { ...bergenDocument(), top: { kind: 'banner' } }).top.kind, 'video');
        assert.equal(normalizeBoardConfig('x', { ...bergenDocument(), top: undefined }).top.kind, 'video');
    });

    it('godtar logo som topp', () => {
        assert.equal(normalizeBoardConfig('x', { ...bergenDocument(), top: { kind: 'logo' } }).top.kind, 'logo');
    });

    it('leser ansatt-illustrasjonen fra toppnivå', () => {
        assert.equal(welcomeOf(normalizeBoardConfig('x', { ...bergenDocument(), staffImage: false })).showAnimal, false);
        assert.equal(welcomeOf(normalizeBoardConfig('x', { ...bergenDocument(), staffImage: true })).showAnimal, true);
    });

    it('arver ansatt-illustrasjonen fra en gammel hilsen-modul', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            middle: [{ type: 'greeting', text: 'auto', staffImage: false }],
        });
        assert.equal(welcomeOf(config).showAnimal, false);
        assert.equal(welcomeOf(config).greeting, 'auto');
    });

    it('lar toppnivået vinne over den gamle plasseringen', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            staffImage: true,
            middle: [{ type: 'greeting', text: 'auto', staffImage: false }],
        });
        assert.equal(welcomeOf(config).showAnimal, true);
    });

    it('viser ansatt-illustrasjonen når ingen av plassene sier noe', () => {
        assert.equal(welcomeOf(normalizeBoardConfig('x', {})).showAnimal, true);
        assert.equal(welcomeOf(normalizeBoardConfig('x', {
            ...bergenDocument(),
            middle: [{ type: 'openingHours', days: [] }],
        })).showAnimal, true);
    });

    it('gir hilsenen forsvarlige verdier', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            middle: [{ type: 'greeting' }],
        });
        assert.equal(welcomeOf(config).greeting, 'auto');
        assert.equal(welcomeOf(config).showAnimal, true);
    });

    it('trimmer og beholder en fast hilsen-tekst', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            middle: [{ type: 'greeting', text: '  Hei og velkommen  ', staffImage: false }],
        });
        assert.equal(welcomeOf(config).greeting, 'Hei og velkommen');
    });

    it('normaliserer åpningstidene til sju dager', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            middle: [{ type: 'openingHours', days: [{ day: 'mon', opens: '08:00', closes: '16:00' }] }],
        });
        const welcome = welcomeOf(config);
        assert.equal(welcome.openingHours.length, 7);
        assert.equal(welcome.openingHours[0].closed, false);
        // Ingen hilsen-modul betyr ingen hilsen, ikke en automatisk.
        assert.equal(welcome.greeting, null);
    });

    it('beholder en gyldig avgangsmodul', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [{ type: 'departures', stopPlaceId: 'NSR:StopPlace:59983', stopPlaceName: 'Bergen stasjon' }],
        });
        assert.deepEqual(config.screen.middle, [{
            id: 'departures',
            type: 'departures',
            schedule: null,
            stopPlaceId: 'NSR:StopPlace:59983',
            stopPlaceName: 'Bergen stasjon',
        }]);
    });

    it('dropper avgangsmodul med ubrukelig stoppested', () => {
        for (const stopPlaceId of ['59983', 'NSR:Quay:1', 'NSR:StopPlace:', undefined]) {
            const config = normalizeBoardConfig('x', {
                ...bergenDocument(),
                carousel: [{ type: 'departures', stopPlaceId, stopPlaceName: 'Noe' }],
            });
            assert.deepEqual(config.screen.middle, [], String(stopPlaceId));
        }
    });

    it('setter avganger etter vær og plantegning i katalogrekkefølgen', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [
                { type: 'departures', stopPlaceId: 'NSR:StopPlace:59983', stopPlaceName: 'Bergen stasjon' },
                { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
            ],
        });
        assert.deepEqual(config.screen.middle.map((m) => m.type), ['weather', 'departures']);
    });

    it('godtar tomme felt', () => {
        const config = normalizeBoardConfig('x', { name: 'Tom', placeName: 'Bergen', middle: [], carousel: [] });
        const welcome = welcomeOf(config);
        assert.equal(welcome.greeting, null);
        assert.equal(welcome.openingHours, null);
        assert.deepEqual(config.screen.middle, []);
    });

    it('tåler et dokument med hull i', () => {
        const config = normalizeBoardConfig('x', {});
        assert.equal(config.name, '');
        assert.equal(config.placeName, '');
        assert.equal(config.top.kind, 'video');
        assert.deepEqual(config.screen.top.map((e) => e.type), ['welcome']);
        assert.deepEqual(config.screen.middle, []);
        assert.deepEqual(config.screen.bottom, []);
    });

    it('tåler null som dokument', () => {
        assert.deepEqual(normalizeBoardConfig('x', null).screen.middle, []);
    });
});

describe('et gammelt dokument blir til en skjerm', () => {
    it('gir velkomstbildet i toppen og modulene i midten', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        assert.deepEqual(config.screen.top, [{
            id: 'velkomst',
            type: 'welcome',
            schedule: null,
            greeting: 'auto',
            openingHours: null,
            showAnimal: true,
            seasons: DEFAULT_SEASONS,
        }]);
        assert.deepEqual(config.screen.middle.map((e) => e.type), ['weather', 'floorplan']);
        assert.deepEqual(config.screen.bottom, []);
    });

    it('gir elementene typen som id', () => {
        const config = normalizeBoardConfig('bergen-3', {
            ...bergenDocument(),
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        assert.deepEqual(config.screen.middle.map((e) => e.id), ['floorplan']);
        assert.deepEqual(config.screen.bottom.map((e) => e.id), ['weather']);
    });

    it('legacyScreen bygger det samme som normaliseringen', () => {
        assert.deepEqual(legacyScreen(bergenDocument()), normalizeBoardConfig('x', bergenDocument()).screen);
    });
});

describe('et dokument med screen', () => {
    it('leser screen og ignorerer de gamle feltene', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            screen: { top: [text('Fokustid')], middle: [], bottom: [] },
        });
        assert.deepEqual(config.screen.top.map((e) => e.type), ['text']);
        assert.deepEqual(config.screen.middle, []);
    });

    it('rydder tekstsiden', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                top: [
                    text('  Fokustid  ', { id: 'fokus', body: '  Ro mellom 12 og 14.  ', illustration: 'finnes-ikke' }),
                    text('Lang', { body: 'b'.repeat(300), illustration: ILLUSTRATION_ID }),
                    text('t'.repeat(70)),
                ],
            },
        });
        assert.deepEqual(config.screen.top[0], {
            id: 'fokus',
            type: 'text',
            schedule: null,
            title: 'Fokustid',
            body: 'Ro mellom 12 og 14.',
            illustration: null,
        });
        assert.equal(config.screen.top[1].body.length, 280);
        assert.equal(config.screen.top[1].illustration, ILLUSTRATION_ID);
        assert.equal(config.screen.top[2].title.length, 60);
        assert.equal(config.screen.top[2].body, '');
    });

    it('dropper en tekstside uten tittel', () => {
        const config = normalizeBoardConfig('x', {
            screen: { middle: [text(''), text('   '), { type: 'text', body: 'Bare tekst' }, text('Med tittel')] },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.title), ['Med tittel']);
    });

    it('normaliserer velkomstbildet', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                top: [{
                    id: 'velkomst',
                    type: 'welcome',
                    greeting: '  ',
                    openingHours: [{ day: 'mon', opens: '08:00', closes: '16:00' }],
                    showAnimal: false,
                    seasons: { christmas: { from: '11-20', to: '12-31' } },
                }],
            },
        });
        const welcome = welcomeOf(config);
        assert.equal(welcome.greeting, 'auto');
        assert.equal(welcome.openingHours.length, 7);
        assert.equal(welcome.showAnimal, false);
        assert.deepEqual(welcome.seasons.christmas, { from: '11-20', to: '12-31' });
        assert.deepEqual(welcome.seasons.winter, DEFAULT_SEASONS.winter);
    });

    it('lar null bety ingen hilsen og ingen åpningstider', () => {
        const config = normalizeBoardConfig('x', {
            screen: { top: [{ type: 'welcome', greeting: null, openingHours: null }] },
        });
        const welcome = welcomeOf(config);
        assert.equal(welcome.greeting, null);
        assert.equal(welcome.openingHours, null);
        assert.equal(welcome.showAnimal, true);
    });

    it('normaliserer visningstiden', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                middle: [
                    text('Onsdag', { schedule: { days: [3, 4], time: { from: '12:00', to: '14:00' } } }),
                    text('Tull', { schedule: 'alltid' }),
                ],
            },
        });
        assert.deepEqual(config.screen.middle[0].schedule, { days: [3, 4], time: { from: '12:00', to: '14:00' } });
        assert.equal(config.screen.middle[1].schedule, null);
    });

    it('beholder rekkefølgen i dokumentet', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                middle: [
                    { type: 'floorplan', plan: 'bergen-3' },
                    text('Fokustid'),
                    { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
                ],
            },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.type), ['floorplan', 'text', 'weather']);
    });

    it('tåler felt som ikke er lister, og elementer som ikke er objekter', () => {
        const config = normalizeBoardConfig('x', {
            screen: { top: 'velkomst', middle: [null, 7, 'text', text('Ok')] },
        });
        assert.deepEqual(config.screen.top, []);
        assert.deepEqual(config.screen.middle.map((e) => e.title), ['Ok']);
        assert.deepEqual(config.screen.bottom, []);
    });
});

describe('kun én av hver', () => {
    it('beholder bare det første været i midten', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                middle: [
                    { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
                    { type: 'weather', name: 'Oslo', lat: 59.9, lng: 10.7 },
                ],
            },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.name), ['Bergen']);
    });

    // Regelen «været står ett sted» håndheves her, ikke bare i admin: et
    // dokument redigert for hånd i konsollet skal ikke kunne gi to værmoduler
    // og dermed to pollinger mot api.met.no.
    it('lar bunnen vinne når været står både i bunnen og midten', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                middle: [
                    { type: 'weather', name: 'Oslo', lat: 59.9, lng: 10.7 },
                    { type: 'floorplan', plan: 'bergen-3' },
                ],
                bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
            },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.type), ['floorplan']);
        assert.deepEqual(config.screen.bottom.map((e) => e.name), ['Bergen']);
    });

    it('beholder to tekstsider i rekkefølge', () => {
        const config = normalizeBoardConfig('x', {
            screen: { middle: [text('Første'), text('Andre')] },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.title), ['Første', 'Andre']);
    });

    it('beholder bare ett velkomstbilde', () => {
        const config = normalizeBoardConfig('x', {
            screen: { top: [{ type: 'welcome', showAnimal: true }, { type: 'welcome', showAnimal: false }] },
        });
        assert.equal(config.screen.top.length, 1);
        assert.equal(config.screen.top[0].showAnimal, true);
    });
});

describe('ukjent type og feil felt', () => {
    it('dropper velkomstbildet i midten', () => {
        const config = normalizeBoardConfig('x', { screen: { middle: [{ type: 'welcome' }, text('Ok')] } });
        assert.deepEqual(config.screen.middle.map((e) => e.type), ['text']);
    });

    it('dropper typer den ikke kjenner', () => {
        const config = normalizeBoardConfig('x', {
            screen: { middle: [{ type: 'kantinemeny', rett: 'fiskesuppe' }, { type: 'constructor' }, text('Ok')] },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.type), ['text']);
    });

    it('dropper plantegning i bunnen og tekst i bunnen', () => {
        const config = normalizeBoardConfig('x', {
            screen: { bottom: [{ type: 'floorplan', plan: 'bergen-3' }, text('Nei')] },
        });
        assert.deepEqual(config.screen.bottom, []);
    });
});

describe('grensene per felt', () => {
    it('kutter toppen og midten ved 12', () => {
        const many = Array.from({ length: 13 }, (_, i) => text(`Side ${i + 1}`));
        const config = normalizeBoardConfig('x', { screen: { top: many, middle: many } });
        assert.equal(config.screen.top.length, 12);
        assert.equal(config.screen.top[11].title, 'Side 12');
        assert.equal(config.screen.middle.length, 12);
    });

    it('kutter bunnen ved 1', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                bottom: [
                    { type: 'kantinemeny' },
                    { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
                    { type: 'weather', name: 'Oslo', lat: 59.9, lng: 10.7 },
                ],
            },
        });
        assert.deepEqual(config.screen.bottom.map((e) => e.name), ['Bergen']);
    });
});

describe('id-ene', () => {
    it('beholder en gyldig id', () => {
        const config = normalizeBoardConfig('x', { screen: { middle: [text('A', { id: 'k3f9' })] } });
        assert.equal(config.screen.middle[0].id, 'k3f9');
    });

    it('gir manglende eller ugyldig id typen og plassen i listen', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                middle: [
                    { type: 'floorplan', plan: 'bergen-3' },
                    text('A', { id: 'Store Bokstaver' }),
                    text('B', { id: 42 }),
                ],
            },
        });
        assert.deepEqual(config.screen.middle.map((e) => e.id), ['floorplan-0', 'text-1', 'text-2']);
    });

    it('holder id-ene unike på tvers av tavla', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                top: [text('A', { id: 'samme' })],
                middle: [text('B', { id: 'samme' }), text('C', { id: 'samme' })],
            },
        });
        const ids = [...config.screen.top, ...config.screen.middle].map((e) => e.id);
        assert.equal(new Set(ids).size, 3);
        assert.equal(ids[0], 'samme');
        for (const id of ids) {
            assert.ok(ELEMENT_ID_PATTERN.test(id), id);
        }
    });

    it('holder en id med suffiks innenfor 40 tegn', () => {
        const long = 'a'.repeat(40);
        const config = normalizeBoardConfig('x', {
            screen: { middle: [text('A', { id: long }), text('B', { id: long })] },
        });
        assert.equal(config.screen.middle[0].id, long);
        assert.notEqual(config.screen.middle[1].id, long);
        assert.ok(ELEMENT_ID_PATTERN.test(config.screen.middle[1].id));
    });
});

describe('jul', () => {
    it('leser ikke lenger juletema-feltet — juletemaet følger datoen', () => {
        assert.equal('christmas' in normalizeBoardConfig('x', { ...bergenDocument(), christmas: true }), false);
    });

    it('normaliserer julekalenderen til 24 luker, sist i karusellen', () => {
        const config = normalizeBoardConfig('x', {
            ...bergenDocument(),
            carousel: [{ type: 'advent', doors: ['  Gløgg  '] }, { type: 'floorplan', plan: 'bergen-3' }],
        });
        assert.deepEqual(config.screen.middle.map((module) => module.type), ['floorplan', 'advent']);
        const advent = findElement(config.screen.middle, 'advent');
        assert.equal(advent.doors.length, 24);
        assert.deepEqual(advent.doors[0], { text: 'Gløgg', options: [] });
        assert.equal(advent.year, null);
    });

    it('godtar en julekalender uten luker', () => {
        const config = normalizeBoardConfig('x', { ...bergenDocument(), carousel: [{ type: 'advent' }] });
        assert.deepEqual(findElement(config.screen.middle, 'advent').doors[5], { text: '', options: [] });
    });

    it('beholder årstallet på julekalenderen', () => {
        const config = normalizeBoardConfig('x', { ...bergenDocument(), carousel: [{ type: 'advent', year: 2026 }] });
        assert.equal(findElement(config.screen.middle, 'advent').year, 2026);
    });
});

describe('findElement', () => {
    it('finner elementet med riktig type', () => {
        const config = normalizeBoardConfig('x', bergenDocument());
        assert.equal(findElement(config.screen.middle, 'weather').name, 'Bergen');
        assert.equal(findElement(config.screen.middle, 'departures'), undefined);
    });

    it('har findModule som alias til alle kallene er flyttet', () => {
        assert.equal(findModule, findElement);
    });
});

describe('boardHeading', () => {
    it('setter stedsnavnet inn i overskriften', () => {
        assert.equal(boardHeading('Bergen'), 'Velkommen til Entur Bergen');
    });
});

describe('toFirestoreBoard', () => {
    it('skriver feltene tavla trenger, med den innlogget som updatedBy', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        const data = toFirestoreBoard(config, 'ola@entur.org');
        assert.equal(data.name, 'Bergen 3. etasje');
        assert.equal(data.updatedBy, 'ola@entur.org');
        assert.deepEqual(data.top, { kind: 'video' });
        assert.equal(data.carousel.length, 2);
        assert.equal(data.topSurface, 'morkebla');
        assert.equal(data.staffImage, true);
        assert.equal('christmas' in data, false);
        assert.equal('id' in data, false);
    });

    it('skriver både screen og de gamle feltene for et gammelt dokument', () => {
        const data = toFirestoreBoard(normalizeBoardConfig('bergen-3', bergenDocument()), 'ola@entur.org');
        assert.deepEqual(data.middle, [{ type: 'greeting', text: 'auto' }]);
        assert.deepEqual(data.carousel, bergenDocument().carousel);
        assert.deepEqual(data.bottom, []);
        assert.equal(data.staffImage, true);
        assert.equal(data.screen.top[0].type, 'welcome');
        assert.deepEqual(data.screen.middle.map((e) => e.type), ['weather', 'floorplan']);
    });

    // Firestore avviser `undefined` i et dokument. Et felt som mangler skal
    // være null eller fraværende, aldri undefined.
    it('skriver ingen undefined-verdier', () => {
        const config = normalizeBoardConfig('x', {
            screen: {
                top: [{ type: 'welcome' }, text('Fokustid')],
                middle: [{ type: 'advent' }, { type: 'departures', stopPlaceId: 'NSR:StopPlace:1' }],
                bottom: [{ type: 'weather', lat: 60, lng: 5 }],
            },
        });
        const data = toFirestoreBoard({ ...config, name: 'Tavla', placeName: 'Bergen' }, 'ola@entur.org');
        const found = [];
        (function walk(value, path) {
            if (value === undefined) {
                found.push(path);
            } else if (value && typeof value === 'object') {
                for (const key of Object.keys(value)) {
                    walk(value[key], `${path}.${key}`);
                }
            }
        }(data, 'data'));
        assert.deepEqual(found, []);
    });

    // Reglene skiller en gammel admin-fane fra ny admin på om screen endres.
    // En ny merkelapp per lagring gjør at screen alltid endres, også når de
    // gamle feltene har sklidd og innholdet i screen er det samme.
    it('skriver en ny screen.rev for hver lagring', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        const first = toFirestoreBoard(config, 'ola@entur.org');
        const second = toFirestoreBoard(config, 'ola@entur.org');
        assert.equal(typeof first.screen.rev, 'string');
        assert.ok(first.screen.rev.length > 0);
        assert.notEqual(first.screen.rev, second.screen.rev);
    });

    // Reglene leser versjonen ut av rev og avviser en fane med eldre modell.
    it('merker lagringen med modellversjonen', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        assert.match(toFirestoreBoard(config, 'ola@entur.org').screen.rev, /^3-[a-z0-9]{8}$/);
    });

    it('bruker rev-en den får, så tester kan være deterministiske', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        assert.equal(toFirestoreBoard(config, 'ola@entur.org', 'fast').screen.rev, 'fast');
    });

    it('lar rev ligge utenfor elementene, og normaliseringen ser bort fra den', () => {
        const config = normalizeBoardConfig('bergen-3', bergenDocument());
        const data = toFirestoreBoard(config, 'ola@entur.org', 'fast');
        const { rev, ...screen } = data.screen;
        assert.deepEqual(screen, config.screen);
        assert.deepEqual(normalizeBoardConfig('bergen-3', data).screen, config.screen);
        assert.equal('rev' in normalizeBoardConfig('bergen-3', data).screen, false);
    });

    it('skriver de nye flatefeltene og ikke det gamle', () => {
        const config = normalizeBoardConfig('x', {
            name: 'Tavla', placeName: 'Bergen', carouselTheme: 'dark',
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        const document = toFirestoreBoard(config, 'ola@entur.org');
        assert.equal(document.carouselSurface, 'morkebla');
        assert.equal(document.bottomSurface, 'morkebla');
        assert.equal(document.bottom.length, 1);
        assert.equal('carouselTheme' in document, false);
    });
});

describe('legacyFieldsFrom', () => {
    // Kiosker med gammel kode leser de gamle feltene i ukevis. En tavle som
    // ikke er endret i ny admin, skal for dem se ut akkurat som før.
    //
    // Forventningene er skrevet ut for hånd: det er det den gamle
    // normaliseringen ga for hvert dokument, og den koden finnes ikke lenger.
    it('gjenskaper de gamle feltene fra et gammelt dokument', () => {
        const closedDays = ['tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((day) => ({ day, closed: true }));
        const emptyDoors = Array.from({ length: 23 }, () => ({ text: '', options: [] }));
        const cases = [
            {
                document: bergenDocument(),
                expected: {
                    staffImage: true,
                    middle: [{ type: 'greeting', text: 'auto' }],
                    carousel: bergenDocument().carousel,
                    bottom: [],
                },
            },
            {
                document: {
                    ...bergenDocument(),
                    staffImage: false,
                    middle: [
                        { type: 'openingHours', days: [{ day: 'mon', opens: '08:00', closes: '16:00' }] },
                        { type: 'greeting', text: 'Hei' },
                    ],
                    carousel: [
                        { type: 'advent', year: 2026, doors: ['Gløgg'] },
                        { type: 'weather', name: 'Oslo', lat: 59.9, lng: 10.7 },
                        { type: 'departures', stopPlaceId: 'NSR:StopPlace:548', stopPlaceName: 'Bergen busstasjon' },
                        { type: 'floorplan', plan: 'bergen-3' },
                    ],
                    bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
                },
                expected: {
                    staffImage: false,
                    middle: [
                        { type: 'greeting', text: 'Hei' },
                        { type: 'openingHours', days: [{ day: 'mon', closed: false, opens: '08:00', closes: '16:00' }, ...closedDays] },
                    ],
                    // Katalogens rekkefølge, og været er borte fordi bunnen vinner.
                    carousel: [
                        { type: 'floorplan', plan: 'bergen-3' },
                        { type: 'departures', stopPlaceId: 'NSR:StopPlace:548', stopPlaceName: 'Bergen busstasjon' },
                        { type: 'advent', year: 2026, doors: [{ text: 'Gløgg', options: [] }, ...emptyDoors] },
                    ],
                    bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
                },
            },
            {
                document: {},
                expected: { staffImage: true, middle: [], carousel: [], bottom: [] },
            },
        ];
        for (const { document, expected } of cases) {
            assert.deepEqual(legacyFieldsFrom(legacyScreen(document)), expected);
        }
    });

    it('gir hilsen og åpningstider i den rekkefølgen gammel kode bruker', () => {
        const legacy = legacyFieldsFrom(normalizeBoardConfig('x', {
            screen: {
                top: [{
                    type: 'welcome',
                    greeting: 'Hei',
                    openingHours: [{ day: 'mon', opens: '08:00', closes: '16:00' }],
                    showAnimal: false,
                }],
            },
        }).screen);
        assert.deepEqual(legacy.middle.map((m) => m.type), ['greeting', 'openingHours']);
        assert.equal(legacy.middle[0].text, 'Hei');
        assert.equal(legacy.middle[1].days.length, 7);
        assert.equal(legacy.staffImage, false);
    });

    it('gir tom middle og ingen illustrasjon uten velkomstbilde', () => {
        const legacy = legacyFieldsFrom(normalizeBoardConfig('x', { screen: { top: [text('Fokustid')] } }).screen);
        assert.deepEqual(legacy.middle, []);
        assert.equal(legacy.staffImage, false);
    });

    it('gir tom middle når velkomstbildet verken har hilsen eller åpningstider', () => {
        const legacy = legacyFieldsFrom(normalizeBoardConfig('x', {
            screen: { top: [{ type: 'welcome', greeting: null, openingHours: null }] },
        }).screen);
        assert.deepEqual(legacy.middle, []);
        assert.equal(legacy.staffImage, true);
    });

    it('holder den gamle karusellen på høyst én av hver gammel type', () => {
        const middle = [
            { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
            ...Array.from({ length: 8 }, (_, i) => text(`Side ${i + 1}`)),
            { type: 'floorplan', plan: 'bergen-3' },
            { type: 'departures', stopPlaceId: 'NSR:StopPlace:548', stopPlaceName: 'Bergen busstasjon' },
            { type: 'advent', year: 2026 },
        ];
        const screen = normalizeBoardConfig('x', { screen: { middle } }).screen;
        assert.equal(screen.middle.length, 12);
        const legacy = legacyFieldsFrom(screen);
        assert.deepEqual(legacy.carousel.map((m) => m.type), ['weather', 'floorplan', 'departures', 'advent']);
        assert.ok(legacy.carousel.length <= 5);
        for (const module of legacy.carousel) {
            assert.equal('id' in module, false);
            assert.equal('schedule' in module, false);
        }
    });

    it('skriver været i bunnen som en gammel modul', () => {
        const legacy = legacyFieldsFrom(normalizeBoardConfig('x', {
            screen: { bottom: [{ id: 'vaer', type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }] },
        }).screen);
        assert.deepEqual(legacy.bottom, [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }]);
        assert.deepEqual(legacy.carousel, []);
    });
});

describe('bunnstripa', () => {
    it('kjenner bare vær foreløpig', () => {
        assert.deepEqual(BOTTOM_TYPES, ['weather']);
    });

    it('normaliserer bottom som de andre listene', () => {
        const config = normalizeBoardConfig('x', {
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        assert.deepEqual(modules(config.screen.bottom), [
            { type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 },
        ]);
    });

    it('gir tom liste når feltet mangler', () => {
        assert.deepEqual(normalizeBoardConfig('x', {}).screen.bottom, []);
    });

    it('kaster ukjente typer og vær uten koordinater', () => {
        const config = normalizeBoardConfig('x', {
            bottom: [
                { type: 'floorplan', plan: 'bergen-3' },
                { type: 'weather', name: 'Bergen' },
            ],
        });
        assert.deepEqual(config.screen.bottom, []);
    });

    it('lar bottom vinne når været står begge steder', () => {
        const config = normalizeBoardConfig('x', {
            carousel: [
                { type: 'weather', name: 'Oslo', lat: 59.9, lng: 10.7 },
                { type: 'floorplan', plan: 'bergen-3' },
            ],
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        assert.deepEqual(modules(config.screen.middle), [{ type: 'floorplan', plan: 'bergen-3' }]);
        assert.equal(config.screen.bottom.length, 1);
        assert.equal(config.screen.bottom[0].name, 'Bergen');
    });
});

describe('flater', () => {
    it('leser flatenavnene når de finnes', () => {
        const config = normalizeBoardConfig('x', {
            carouselSurface: 'fersken',
            bottomSurface: 'hvit',
        });
        assert.equal(config.carouselSurface, 'fersken');
        assert.equal(config.bottomSurface, 'hvit');
    });

    it('migrerer fra carouselTheme begge veier', () => {
        assert.equal(
            normalizeBoardConfig('x', { carouselTheme: 'dark' }).carouselSurface,
            'morkebla',
        );
        assert.equal(
            normalizeBoardConfig('x', { carouselTheme: 'light' }).carouselSurface,
            'lys-lavendel',
        );
    });

    it('lar carouselSurface vinne over det gamle feltet', () => {
        const config = normalizeBoardConfig('x', {
            carouselTheme: 'dark',
            carouselSurface: 'fersken',
        });
        assert.equal(config.carouselSurface, 'fersken');
    });

    it('faller på standardene uten felt og for ukjent navn', () => {
        assert.equal(normalizeBoardConfig('x', {}).carouselSurface, 'lys-lavendel');
        assert.equal(normalizeBoardConfig('x', {}).bottomSurface, 'morkebla');
        assert.equal(
            normalizeBoardConfig('x', { carouselSurface: 'lilla' }).carouselSurface,
            'lys-lavendel',
        );
        assert.equal(
            normalizeBoardConfig('x', { bottomSurface: 'lilla' }).bottomSurface,
            'morkebla',
        );
    });

    // Et dokument redigert for hånd kan ha et gammelt carouselTheme-navn som
    // aldri fantes i den to-verdis lista. Da skal migreringen falle til
    // standarden, ikke kaste eller la tullverdien lekke gjennom.
    it('faller på standarden for et ukjent carouselTheme-navn', () => {
        assert.equal(
            normalizeBoardConfig('x', { carouselTheme: 'sunset' }).carouselSurface,
            'lys-lavendel',
        );
    });

    it('slutter å eksponere carouselTheme', () => {
        assert.equal(normalizeBoardConfig('x', { carouselTheme: 'dark' }).carouselTheme, undefined);
    });
});

describe('flatene på toppen og i midten', () => {
    it('migrerer fra theme begge veier', () => {
        const mork = normalizeBoardConfig('x', { theme: 'dark' });
        assert.equal(mork.topSurface, 'morkebla');
        assert.equal(mork.middleSurface, 'morkebla');

        const lys = normalizeBoardConfig('x', { theme: 'light' });
        assert.equal(lys.topSurface, 'lavendel');
        assert.equal(lys.middleSurface, 'lavendel');
    });

    it('leser flatenavnene når de finnes', () => {
        const config = normalizeBoardConfig('x', {
            topSurface: 'fersken',
            middleSurface: 'hvit',
        });
        assert.equal(config.topSurface, 'fersken');
        assert.equal(config.middleSurface, 'hvit');
    });

    it('lar de nye feltene vinne over theme, hvert for seg', () => {
        const config = normalizeBoardConfig('x', {
            theme: 'light',
            topSurface: 'fersken',
        });
        assert.equal(config.topSurface, 'fersken');
        // middleSurface har ikke noe eget felt og skal fortsatt følge theme.
        assert.equal(config.middleSurface, 'lavendel');
    });

    it('faller på mørkeblå uten felt og for ukjente navn', () => {
        assert.equal(normalizeBoardConfig('x', {}).topSurface, 'morkebla');
        assert.equal(normalizeBoardConfig('x', {}).middleSurface, 'morkebla');
        assert.equal(normalizeBoardConfig('x', { topSurface: 'lilla' }).topSurface, 'morkebla');
        // Et theme-navn som aldri fantes i den to-verdis lista skal falle til
        // standarden, ikke lekke gjennom.
        assert.equal(normalizeBoardConfig('x', { theme: 'sunset' }).topSurface, 'morkebla');
    });

    it('slutter å eksponere theme', () => {
        assert.equal(normalizeBoardConfig('x', { theme: 'dark' }).theme, undefined);
    });

    it('skriver de nye feltene og ikke det gamle', () => {
        const config = normalizeBoardConfig('x', {
            name: 'Tavla', placeName: 'Bergen', theme: 'light',
        });
        const document = toFirestoreBoard(config, 'ola@entur.org');
        assert.equal(document.topSurface, 'lavendel');
        assert.equal(document.middleSurface, 'lavendel');
        assert.equal('theme' in document, false);
    });
});

describe('MODULE_LABELS', () => {
    it('har en etikett for hver modul- og elementtype', () => {
        for (const type of ['greeting', 'openingHours', 'weather', 'floorplan', 'departures', 'advent', 'welcome', 'text']) {
            assert.equal(typeof MODULE_LABELS[type], 'string', type);
            assert.ok(MODULE_LABELS[type].length > 0, type);
        }
        assert.equal(MODULE_LABELS.welcome, 'Velkomstbilde');
        assert.equal(MODULE_LABELS.text, 'Tekstside');
    });
});

describe('driftsstatus', () => {
    const URL_A = 'https://api.entur.io/products/actuator/health';
    const check = (id, extra = {}) => ({ id, name: 'Products', url: URL_A, ...extra });
    const status = (extra = {}) => ({
        id: 'status', type: 'status', schedule: null, title: 'Våre tjenester', checks: [check('a')], ...extra,
    });
    const screenWith = (screen) => normalizeBoardConfig('t', { screen }).screen;
    const topChecks = (checks) => screenWith({ top: [status({ checks })] }).top[0].checks;

    it('står bare i toppen, og bare én gang', () => {
        assert.deepEqual(ELEMENT_TYPES.status, { fields: ['top'], multiple: false });
        assert.equal(MODULE_LABELS.status, 'Driftsstatus');
        const screen = screenWith({
            top: [status(), status({ id: 'nummer-to' })],
            middle: [status({ id: 'i-midten' })],
        });
        assert.deepEqual(screen.top, [status()]);
        assert.deepEqual(screen.middle, []);
        assert.deepEqual(screenWith({ middle: [status()] }).middle, []);
    });

    it('trimmer og kapper tittel, navn og adresse', () => {
        const [element] = screenWith({
            top: [status({
                title: ` ${'t'.repeat(STATUS_TITLE_MAX_LENGTH + 1)} `,
                checks: [check('a', { name: 'n'.repeat(STATUS_NAME_MAX_LENGTH + 1), url: ` ${URL_A} ` })],
            })],
        }).top;
        assert.equal(element.title, 't'.repeat(60));
        assert.deepEqual(element.checks, [check('a', { name: 'n'.repeat(40) })]);
    });

    it('dropper sjekker uten navn eller gyldig adresse', () => {
        const checks = topChecks([
            null,
            'tull',
            check('uten-navn', { name: '  ' }),
            check('tall-url', { url: 42 }),
            check('http', { url: 'http://entur.io/health' }),
            check('ok'),
        ]);
        assert.deepEqual(checks, [check('ok')]);
    });

    it('dropper elementet når ingen sjekker er igjen', () => {
        for (const checks of [[], [null], undefined, 'tull', { 0: check('a') }]) {
            assert.deepEqual(screenWith({ top: [status({ checks })] }).top, []);
        }
    });

    it('tar høyst ti sjekker', () => {
        const checks = topChecks(Array.from({ length: 11 }, (_, i) => check(`sjekk-${i}`)));
        assert.equal(STATUS_CHECKS_MAX, 10);
        assert.equal(checks.length, 10);
        assert.equal(checks[9].id, 'sjekk-9');
    });

    it('gir hver sjekk en unik og gyldig id', () => {
        const ids = topChecks([check('a'), check('a'), check('IKKE GYLDIG'), check(undefined)]).map((c) => c.id);
        assert.equal(new Set(ids).size, 4);
        assert.equal(ids[0], 'a');
        ids.forEach((id) => assert.match(id, ELEMENT_ID_PATTERN));
    });

    it('rører ikke de gamle feltene', () => {
        const welcome = { id: 'velkomst', type: 'welcome', greeting: 'auto' };
        assert.deepEqual(
            legacyFieldsFrom(screenWith({ top: [welcome, status()] })),
            legacyFieldsFrom(screenWith({ top: [welcome] })),
        );
    });
});

describe('Looker-side', () => {
    const REPORT = 'reporting/e50f8ab6-81a7-454f-b945-cfc143fc37c1';
    const EMBED = `https://datastudio.google.com/embed/${REPORT}/page/TlJ0C`;
    const looker = (id, extra = {}) => ({ id, type: 'looker', schedule: null, name: 'Trafikk', url: EMBED, ...extra });
    const screenWith = (screen) => normalizeBoardConfig('t', { screen }).screen;

    it('står bare i midten, og kan stå flere ganger, også med samme side', () => {
        const screen = screenWith({ top: [looker('t')], middle: [looker('a'), looker('b')], bottom: [looker('c')] });
        assert.deepEqual(screen, { top: [], middle: [looker('a'), looker('b')], bottom: [] });
        assert.equal(MODULE_LABELS.looker, 'Looker-side');
    });

    it('gjør adressen om til innbyggingsadressen, og kapper navnet', () => {
        const [element] = screenWith({ middle: [looker('a', {
            url: ` https://lookerstudio.google.com/${REPORT}/page/TlJ0C?s=1 `,
            name: ` ${'n'.repeat(61)} `,
        })] }).middle;
        assert.equal(element.url, EMBED);
        assert.equal(element.name, 'n'.repeat(60));
    });

    it('dropper alt som ikke er en Looker-side, men ikke en side uten navn', () => {
        const urls = [undefined, '', 'https://evil.no', `http://datastudio.google.com/${REPORT}`];
        assert.deepEqual(screenWith({ middle: urls.map((url, i) => looker(`e${i}`, { url })) }).middle, []);
        assert.equal(screenWith({ middle: [looker('a', { name: undefined })] }).middle[0].name, '');
    });

    it('rører ikke de gamle feltene', () => {
        assert.deepEqual(legacyFieldsFrom(screenWith({ middle: [looker('a')] })).carousel, []);
    });
});

describe('driftsmeldinger', () => {
    const offers = { id: 'cxc9xw40tmtr', name: 'Offers API' };
    const element = (components, id = 'dm') => ({ id, type: 'statuspage', schedule: null, components });
    const screenWith = (screen) => normalizeBoardConfig('t', { screen }).screen;
    const componentsOf = (components) => screenWith({ bottom: [element(components)] }).bottom[0].components;

    it('står bare i bunnstripa', () => {
        const screen = screenWith({ middle: [element([offers], 'm')], bottom: [element([offers])] });
        assert.deepEqual(screen, { top: [], middle: [], bottom: [element([offers])] });
        assert.equal(MODULE_LABELS.statuspage, 'Driftsmeldinger');
    });

    it('dropper ugyldige komponenter og duplikater', () => {
        assert.deepEqual(componentsOf([
            null, 'tull', { id: 'cxc9xw40tmtr' }, { id: 'IKKE/GYLDIG', name: 'x' }, { name: 'uten id' },
            { ...offers, name: ' Offers API ', status: 'operational' }, offers,
        ]), [offers]);
    });

    it('dropper elementet når ingen komponenter er igjen', () => {
        for (const components of [[], undefined, 'tull', [null]]) {
            assert.deepEqual(screenWith({ bottom: [element(components)] }).bottom, []);
        }
    });

    it('har et tak på antallet', () => {
        const many = Array.from({ length: 70 }, (_, i) => ({ id: `komponent${i}`, name: `K${i}` }));
        assert.equal(componentsOf(many).length, 60);
    });

    it('gir en tom bunnstripe til skjermer med gammel kode', () => {
        assert.deepEqual(legacyFieldsFrom(screenWith({ bottom: [element([offers])] })).bottom, []);
    });
});
