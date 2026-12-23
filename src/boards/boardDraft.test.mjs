import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    addElement,
    adventKeysFrom,
    availableTypes,
    canEditOption,
    configFrom,
    draftFrom,
    elementSummary,
    moveElement,
    newCheck,
    removeElement,
    scheduleFromDraft,
    updateElement,
} from './boardDraft.js';
import { normalizeBoardConfig, toFirestoreBoard } from './boardConfig.js';
import { DEFAULT_SEASONS } from './season.js';
import { ILLUSTRATIONS } from '../illustrations/illustrations.js';

// En id fra den ekte katalogen, ikke en bokstavelig: katalogen synkes ukentlig,
// og en omdøpt illustrasjon skal ikke gjøre testene røde.
const ILLUSTRATION_ID = ILLUSTRATIONS[0].id;

/** Det skjemaet faktisk skriver til tavla. */
function saved(draft) {
    return toFirestoreBoard(configFrom(draft), 'ola@entur.org', 'fast');
}

/** Et gammelt dokument, uten `screen`, med alt påskrudd. */
const OLD_DOC = {
    name: 'Bergen 3. etasje',
    placeName: 'Bergen',
    topSurface: 'fersken',
    middleSurface: 'lavendel',
    staffImage: true,
    top: { kind: 'logo' },
    carouselSurface: 'hvit',
    bottomSurface: 'morkebla-lys',
    middle: [
        { type: 'greeting', text: 'Hei og velkommen' },
        { type: 'openingHours', days: [{ day: 'mon', opens: '08:00', closes: '16:00' }] },
    ],
    carousel: [
        { type: 'weather', name: 'Bergen', lat: 60.39299, lng: 5.32415 },
        { type: 'floorplan', plan: 'bergen-3' },
        { type: 'departures', stopPlaceId: 'NSR:StopPlace:548', stopPlaceName: 'Bergen busstasjon' },
        { type: 'advent', year: 2026, doors: ['Gløgg på kjøkkenet', '', { text: 'Quiz', options: ['a', 'b'] }] },
    ],
};

/** Et dokument med `screen`, med alle typene, visningstider og egne årstider. */
const SCREEN_DOC = {
    name: 'Teamskjerm',
    placeName: 'Bergen',
    topSurface: 'fersken',
    middleSurface: 'lavendel',
    top: { kind: 'video' },
    carouselSurface: 'hvit',
    bottomSurface: 'morkebla-lys',
    screen: {
        top: [
            {
                id: 'velkomst',
                type: 'welcome',
                schedule: null,
                greeting: 'auto',
                openingHours: null,
                showAnimal: false,
                seasons: { christmas: { from: '11-20', to: '01-06' }, winter: { from: '01-07', to: '02-29' } },
            },
            {
                id: 'fokus',
                type: 'text',
                schedule: { days: [3, 4], time: { from: '12:00', to: '14:00' } },
                title: 'Fokustid',
                body: 'Vi ønsker ro på kontoret mellom 12 og 14.',
                illustration: ILLUSTRATION_ID,
            },
        ],
        middle: [
            {
                id: 'vinter',
                type: 'text',
                schedule: { period: { from: '12-01', to: '02-28' } },
                title: 'Husk refleks',
                body: '',
                illustration: null,
            },
            { id: 'plan', type: 'floorplan', schedule: null, plan: 'bergen-3' },
            {
                id: 'avganger',
                type: 'departures',
                schedule: { period: { from: '01-10', to: '01-20' }, days: [1, 2, 3, 4, 5], time: { from: '07:00', to: '09:30' } },
                stopPlaceId: 'NSR:StopPlace:548',
                stopPlaceName: 'Bergen busstasjon',
            },
            { id: 'jul', type: 'advent', schedule: null, year: null, doors: ['Gløgg', { text: 'Quiz', options: ['a', 'b'] }] },
        ],
        bottom: [{ id: 'vaer', type: 'weather', schedule: null, name: 'Bergen', lat: 60.39299, lng: 5.32415 }],
    },
};

function oldBoard() {
    return normalizeBoardConfig('bergen-3', OLD_DOC);
}

function screenBoard() {
    return normalizeBoardConfig('teamskjerm', SCREEN_DOC);
}

/** En tom tavle: bare velkomstbildet, som en gammel tavle uten moduler. */
function tomDraft() {
    return draftFrom(normalizeBoardConfig('x', { name: 'Tavla', placeName: 'Bergen' }));
}

function element(draft, field, id) {
    return draft.screen[field].find((e) => e.id === id);
}

const EMPTY_SCHEDULE = { days: [], timeFrom: '', timeTo: '', periodFrom: '', periodTo: '' };

describe('draftFrom', () => {
    it('leser feltene på tavla', () => {
        const draft = draftFrom(oldBoard());
        assert.equal(draft.id, 'bergen-3');
        assert.equal(draft.name, 'Bergen 3. etasje');
        assert.equal(draft.placeName, 'Bergen');
        assert.equal(draft.topKind, 'logo');
        assert.equal(draft.topSurface, 'fersken');
        assert.equal(draft.middleSurface, 'lavendel');
        assert.equal(draft.carouselSurface, 'hvit');
        assert.equal(draft.bottomSurface, 'morkebla-lys');
    });

    it('gjør et gammelt dokument om til elementer i de tre feltene', () => {
        const draft = draftFrom(oldBoard());
        assert.deepEqual(draft.screen.top.map((e) => e.type), ['welcome']);
        assert.deepEqual(draft.screen.middle.map((e) => e.type), ['weather', 'floorplan', 'departures', 'advent']);
        assert.deepEqual(draft.screen.bottom, []);
    });

    it('leser velkomstbildet', () => {
        const welcome = draftFrom(oldBoard()).screen.top[0];
        assert.equal(welcome.id, 'velkomst');
        assert.deepEqual(welcome.schedule, EMPTY_SCHEDULE);
        assert.equal(welcome.greetingMode, 'text');
        assert.equal(welcome.greetingText, 'Hei og velkommen');
        assert.equal(welcome.openingHoursEnabled, true);
        assert.equal(welcome.days.length, 7);
        assert.deepEqual(welcome.days[0], { day: 'mon', closed: false, opens: '08:00', closes: '16:00' });
        assert.equal(welcome.showAnimal, true);
        assert.deepEqual(welcome.seasons, DEFAULT_SEASONS);
    });

    it('leser automatisk hilsen som auto, og ingen hilsen som none', () => {
        const auto = draftFrom(normalizeBoardConfig('x', { middle: [{ type: 'greeting', text: 'auto' }] }));
        assert.equal(auto.screen.top[0].greetingMode, 'auto');
        assert.equal(auto.screen.top[0].greetingText, '');
        const none = draftFrom(normalizeBoardConfig('x', {}));
        assert.equal(none.screen.top[0].greetingMode, 'none');
        assert.equal(none.screen.top[0].openingHoursEnabled, false);
        assert.equal(none.screen.top[0].days.length, 7);
    });

    // Koordinatene er strenger i skjemaet: et halvskrevet «60.» er ikke et
    // tall, og feltet skal ikke hoppe mens man skriver.
    it('gjør koordinatene til strenger', () => {
        const weather = element(draftFrom(oldBoard()), 'middle', 'weather');
        assert.equal(weather.name, 'Bergen');
        assert.equal(weather.lat, '60.39299');
        assert.equal(weather.lng, '5.32415');
    });

    it('leser været i bunnstripa', () => {
        const draft = draftFrom(screenBoard());
        assert.deepEqual(draft.screen.bottom.map((e) => e.type), ['weather']);
        assert.equal(draft.screen.bottom[0].lat, '60.39299');
    });

    it('gjør visningstiden om til skjemafelt', () => {
        const draft = draftFrom(screenBoard());
        assert.deepEqual(element(draft, 'top', 'fokus').schedule, {
            days: [3, 4], timeFrom: '12:00', timeTo: '14:00', periodFrom: '', periodTo: '',
        });
        assert.deepEqual(element(draft, 'middle', 'vinter').schedule, {
            days: [], timeFrom: '', timeTo: '', periodFrom: '12-01', periodTo: '02-28',
        });
    });

    it('leser tekstsiden', () => {
        const text = element(draftFrom(screenBoard()), 'top', 'fokus');
        assert.equal(text.title, 'Fokustid');
        assert.equal(text.body, 'Vi ønsker ro på kontoret mellom 12 og 14.');
        assert.equal(text.illustration, ILLUSTRATION_ID);
    });

    it('leser julekalenderen med fasit-plass og antall lagrede alternativer', () => {
        const advent = element(draftFrom(oldBoard()), 'middle', 'advent');
        assert.equal(advent.year, '2026');
        assert.equal(advent.doors.length, 24);
        assert.deepEqual(advent.doors[0], { text: 'Gløgg på kjøkkenet', options: [], correct: null, savedOptionCount: 0 });
        assert.deepEqual(advent.doors[2], { text: 'Quiz', options: ['a', 'b'], correct: null, savedOptionCount: 2 });
    });

    it('fyller inn året for en kalender som ikke har lagret noe, men beholder et lagret år', () => {
        assert.equal(element(draftFrom(screenBoard(), { year: 2026 }), 'middle', 'jul').year, '2026');
        assert.equal(element(draftFrom(screenBoard()), 'middle', 'jul').year, '');
        assert.equal(element(draftFrom(oldBoard(), { year: 2030 }), 'middle', 'advent').year, '2026');
    });
});

describe('configFrom', () => {
    // Rundturen er hele poenget: en lagring fra admin uten endringer skal ikke
    // endre skjermen. Det gjelder også tekstsider, visningstider og årstider,
    // som det gamle skjemaet ikke kjente.
    it('går rundturen uten tap for et gammelt dokument', () => {
        const board = oldBoard();
        assert.deepEqual(configFrom(draftFrom(board)), board);
    });

    it('går rundturen uten tap for et dokument med alle typene', () => {
        const board = screenBoard();
        assert.deepEqual(configFrom(draftFrom(board)), board);
    });

    it('beholder de gamle feltene når skjermen skrives tilbake', () => {
        assert.deepEqual(saved(draftFrom(oldBoard())), toFirestoreBoard(oldBoard(), 'ola@entur.org', 'fast'));
    });

    it('trimmer navn og stedsnavn', () => {
        const draft = { ...draftFrom(oldBoard()), name: '  Tavla  ', placeName: '  Bergen  ' };
        const config = configFrom(draft);
        assert.equal(config.name, 'Tavla');
        assert.equal(config.placeName, 'Bergen');
    });

    it('gjør koordinatene til tall igjen', () => {
        const draft = updateElement(draftFrom(oldBoard()), 'middle', 'weather', { lat: '61.5', lng: '-5' });
        const weather = configFrom(draft).screen.middle.find((e) => e.type === 'weather');
        assert.equal(weather.lat, 61.5);
        assert.equal(weather.lng, -5);
    });

    it('skriver hilsenen etter valget', () => {
        const draft = draftFrom(oldBoard());
        const greeting = (mode, text = '') => configFrom(
            updateElement(draft, 'top', 'velkomst', { greetingMode: mode, greetingText: text }),
        ).screen.top[0].greeting;
        assert.equal(greeting('auto', 'ignoreres'), 'auto');
        assert.equal(greeting('none', 'ignoreres'), null);
        assert.equal(greeting('text', '  God morgen  '), 'God morgen');
    });

    it('skriver ikke åpningstider som er slått av, og de gamle feltene følger etter', () => {
        const draft = updateElement(draftFrom(oldBoard()), 'top', 'velkomst', { openingHoursEnabled: false });
        assert.equal(configFrom(draft).screen.top[0].openingHours, null);
        assert.deepEqual(saved(draft).middle.map((m) => m.type), ['greeting']);
    });

    it('lagrer en ny tekstside med visningstid', () => {
        let draft = addElement(draftFrom(oldBoard()), 'top', 'text', { id: 'fokus' });
        draft = updateElement(draft, 'top', 'fokus', {
            title: '  Fokustid ',
            body: 'Ro, takk.',
            schedule: { days: [4, 3], timeFrom: '12:00', timeTo: '14:00', periodFrom: '', periodTo: '' },
        });
        const text = configFrom(draft).screen.top[1];
        assert.deepEqual(text, {
            id: 'fokus',
            type: 'text',
            schedule: { days: [3, 4], time: { from: '12:00', to: '14:00' } },
            title: 'Fokustid',
            body: 'Ro, takk.',
            illustration: null,
        });
    });

    it('lagrer egne årstider', () => {
        const seasons = { ...DEFAULT_SEASONS, christmas: { from: '11-20', to: '01-06' } };
        const draft = updateElement(draftFrom(oldBoard()), 'top', 'velkomst', { seasons });
        assert.deepEqual(configFrom(draft).screen.top[0].seasons.christmas, { from: '11-20', to: '01-06' });
    });

    it('skriver aldri fasiten eller hjelpefeltet til tavla, men skriver årstallet', () => {
        const draft = draftFrom(oldBoard());
        const advent = element(draft, 'middle', 'advent');
        const withCorrect = updateElement(draft, 'middle', 'advent', {
            doors: advent.doors.map((d) => ({ ...d, correct: 1 })),
        });
        const data = saved(withCorrect);
        const legacy = data.carousel.find((m) => m.type === 'advent');
        const screen = data.screen.middle.find((e) => e.type === 'advent');
        for (const door of [legacy.doors[2], screen.doors[2]]) {
            assert.equal('correct' in door, false);
            assert.equal('savedOptionCount' in door, false);
            assert.deepEqual(door, { text: 'Quiz', options: ['a', 'b'] });
        }
        assert.equal(legacy.year, 2026);
        assert.equal(screen.year, 2026);
    });
});

describe('scheduleFromDraft', () => {
    it('gir null for en tom visningstid', () => {
        assert.equal(scheduleFromDraft(EMPTY_SCHEDULE), null);
    });

    it('tar med delene som er fylt ut, hver for seg', () => {
        assert.deepEqual(scheduleFromDraft({ ...EMPTY_SCHEDULE, days: [5, 1] }), { days: [1, 5] });
        assert.deepEqual(
            scheduleFromDraft({ ...EMPTY_SCHEDULE, timeFrom: '12:00', timeTo: '14:00' }),
            { time: { from: '12:00', to: '14:00' } },
        );
        assert.deepEqual(
            scheduleFromDraft({ ...EMPTY_SCHEDULE, periodFrom: '12-01', periodTo: '02-28' }),
            { period: { from: '12-01', to: '02-28' } },
        );
    });

    it('dropper en halvferdig del i stedet for å gjette', () => {
        assert.equal(scheduleFromDraft({ ...EMPTY_SCHEDULE, timeFrom: '12:00' }), null);
    });
});

describe('addElement', () => {
    it('legger et nytt, tomt kort sist i feltet', () => {
        const draft = addElement(tomDraft(), 'top', 'text', { id: 'abc' });
        assert.equal(draft.screen.top.length, 2);
        assert.deepEqual(draft.screen.top[1], {
            id: 'abc', type: 'text', schedule: EMPTY_SCHEDULE, title: '', body: '', illustration: null,
        });
    });

    it('gir velkomstbildet standard årstider og automatisk hilsen', () => {
        const draft = addElement({ ...tomDraft(), screen: { top: [], middle: [], bottom: [] } }, 'top', 'welcome', { id: 'v' });
        const welcome = draft.screen.top[0];
        assert.equal(welcome.greetingMode, 'auto');
        assert.deepEqual(welcome.seasons, DEFAULT_SEASONS);
        assert.deepEqual(welcome.schedule, EMPTY_SCHEDULE);
    });

    it('gir julekalenderen 24 tomme luker og årstallet den får', () => {
        const advent = addElement(tomDraft(), 'middle', 'advent', { id: 'jul', year: 2026 }).screen.middle[0];
        assert.equal(advent.year, '2026');
        assert.equal(advent.doors.length, 24);
        assert.deepEqual(advent.doors[0], { text: '', options: [], correct: null, savedOptionCount: 0 });
    });

    it('gir de andre typene tomme felt', () => {
        let draft = tomDraft();
        draft = addElement(draft, 'middle', 'weather', { id: 'w' });
        draft = addElement(draft, 'middle', 'departures', { id: 'd' });
        draft = addElement(draft, 'middle', 'floorplan', { id: 'f' });
        assert.deepEqual(element(draft, 'middle', 'w'), { id: 'w', type: 'weather', schedule: EMPTY_SCHEDULE, name: '', lat: '', lng: '' });
        assert.deepEqual(element(draft, 'middle', 'd'), { id: 'd', type: 'departures', schedule: EMPTY_SCHEDULE, stopPlaceId: '', stopPlaceName: '' });
        // Repoet har nøyaktig én plantegning, så den er valgt fra start.
        assert.deepEqual(element(draft, 'middle', 'f'), { id: 'f', type: 'floorplan', schedule: EMPTY_SCHEDULE, plan: 'bergen-3' });
    });

    it('lager en id når den ikke får en', () => {
        const draft = addElement(tomDraft(), 'middle', 'text');
        assert.match(draft.screen.middle[0].id, /^[a-z0-9]{8}$/);
    });

    it('legger ikke til en type feltet ikke tilbyr', () => {
        const draft = tomDraft();
        assert.equal(addElement(draft, 'top', 'welcome', { id: 'v2' }), draft);
        assert.equal(addElement(draft, 'bottom', 'text', { id: 't' }), draft);
    });

    it('rører ikke draften den fikk inn', () => {
        const draft = tomDraft();
        addElement(draft, 'top', 'text', { id: 'abc' });
        assert.equal(draft.screen.top.length, 1);
    });
});

describe('availableTypes', () => {
    it('tilbyr typene som kan stå i feltet', () => {
        assert.deepEqual(availableTypes(tomDraft(), 'middle'), ['text', 'weather', 'floorplan', 'departures', 'advent', 'looker']);
        assert.deepEqual(availableTypes(tomDraft(), 'bottom'), ['weather', 'statuspage']);
    });

    // Været bor ett sted: står det i bunnstripa, skal det ikke kunne legges
    // til i midten også. Ellers ville tavla pollet api.met.no to ganger.
    it('tilbyr ikke været i midten når det står i bunnstripa', () => {
        const draft = addElement(tomDraft(), 'bottom', 'weather', { id: 'w' });
        assert.equal(availableTypes(draft, 'middle').includes('weather'), false);
    });

    it('tilbyr fortsatt tekstsider ved siden av velkomstbildet, men ikke et velkomstbilde til', () => {
        const top = availableTypes(tomDraft(), 'top');
        assert.ok(top.includes('text'));
        assert.equal(top.includes('welcome'), false);
    });

    it('tilbyr ingenting når feltet er fullt', () => {
        let draft = addElement(tomDraft(), 'bottom', 'weather', { id: 'w' });
        assert.deepEqual(availableTypes(draft, 'bottom'), []);
        for (let i = 0; i < 11; i += 1) {
            draft = addElement(draft, 'top', 'text', { id: `t${i}` });
        }
        assert.equal(draft.screen.top.length, 12);
        assert.deepEqual(availableTypes(draft, 'top'), []);
    });
});

describe('removeElement, moveElement og updateElement', () => {
    function abc() {
        let draft = tomDraft();
        for (const id of ['a', 'b', 'c']) {
            draft = addElement(draft, 'middle', 'text', { id });
        }
        return draft;
    }

    it('fjerner elementet', () => {
        assert.deepEqual(removeElement(abc(), 'middle', 'b').screen.middle.map((e) => e.id), ['a', 'c']);
    });

    it('bytter plass med naboen', () => {
        assert.deepEqual(moveElement(abc(), 'middle', 'b', -1).screen.middle.map((e) => e.id), ['b', 'a', 'c']);
        assert.deepEqual(moveElement(abc(), 'middle', 'b', 1).screen.middle.map((e) => e.id), ['a', 'c', 'b']);
    });

    it('lar draften være når elementet allerede står ytterst', () => {
        const draft = abc();
        assert.equal(moveElement(draft, 'middle', 'a', -1), draft);
        assert.equal(moveElement(draft, 'middle', 'c', 1), draft);
    });

    it('endrer bare elementet det gjelder, uten å røre draften den fikk inn', () => {
        const draft = abc();
        const updated = updateElement(draft, 'middle', 'b', { title: 'Hei' });
        assert.equal(element(updated, 'middle', 'b').title, 'Hei');
        assert.equal(element(updated, 'middle', 'a').title, '');
        assert.equal(element(draft, 'middle', 'b').title, '');
    });
});

describe('elementSummary', () => {
    const draft = draftFrom(screenBoard());

    it('viser tittelen på en tekstside', () => {
        assert.equal(elementSummary(element(draft, 'top', 'fokus')), '«Fokustid»');
    });

    it('viser stoppestedet, eller at det mangler', () => {
        assert.equal(elementSummary(element(draft, 'middle', 'avganger')), 'Bergen busstasjon');
        const tom = addElement(tomDraft(), 'middle', 'departures', { id: 'd' }).screen.middle[0];
        assert.equal(elementSummary(tom), 'Ingen holdeplass valgt');
    });

    it('viser værstedet, plantegningen og kalenderens år', () => {
        assert.equal(elementSummary(draft.screen.bottom[0]), 'Bergen');
        assert.equal(elementSummary(element(draft, 'middle', 'plan')), 'Bergen, 3. etasje');
        const advent = updateElement(draft, 'middle', 'jul', { year: '2026' });
        assert.equal(elementSummary(element(advent, 'middle', 'jul')), 'Julekalender 2026');
    });

    // Velkomstbildet viser årstiden etter tavlas egne perioder: her starter
    // jula 20. november.
    it('viser årstiden velkomstbildet har nå, etter tavlas egne perioder', () => {
        const welcome = element(draft, 'top', 'velkomst');
        assert.equal(elementSummary(welcome, { now: new Date('2026-11-25T12:00:00Z') }), 'Jul nå');
        assert.equal(elementSummary(welcome, { now: new Date('2026-07-01T12:00:00Z') }), 'Sommer nå');
        assert.equal(elementSummary(welcome, { now: new Date('2027-01-10T12:00:00Z') }), 'Vinter nå');
        const standard = draftFrom(oldBoard()).screen.top[0];
        assert.equal(elementSummary(standard, { now: new Date('2026-11-25T12:00:00Z') }), 'Høst nå');
        assert.equal(elementSummary(standard, { now: new Date('2026-04-01T12:00:00Z') }), 'Vår nå');
    });
});

describe('adventKeysFrom', () => {
    const empty = () => Array.from({ length: 24 }, () => ({ text: '', options: [], correct: null, savedOptionCount: 0 }));

    function adventDraft(doors) {
        const draft = addElement(tomDraft(), 'middle', 'advent', { id: 'jul', year: 2026 });
        return updateElement(draft, 'middle', 'jul', { doors });
    }

    it('lager én fasit per quizluke, med vindu, og sletter resten', () => {
        const doors = empty();
        doors[13] = { text: 'Q', options: ['a', 'b'], correct: 1, savedOptionCount: 0 };
        const { keys, removedDates } = adventKeysFrom(adventDraft(doors), { now: new Date('2026-11-30T12:00:00Z') });
        assert.equal(keys.length, 1);
        assert.equal(keys[0].date, '2026-12-14');
        assert.equal(keys[0].correct, 1);
        assert.equal(keys[0].opensAt.toISOString(), '2026-12-13T23:00:00.000Z');
        assert.equal(keys[0].closesAt.toISOString(), '2026-12-14T23:00:00.000Z');
        assert.equal(removedDates.length, 23);
        assert.ok(!removedDates.includes('2026-12-14'));
        assert.ok(removedDates.includes('2026-12-01'));
    });

    it('sletter aldri fasiten til en luke som har åpnet', () => {
        // Kalenderen fjernet og lagt til igjen midt i desember: alle luker er tomme.
        const { removedDates } = adventKeysFrom(adventDraft(empty()), { now: new Date('2026-12-14T10:00:00Z') });
        assert.ok(!removedDates.includes('2026-12-01'));
        assert.ok(!removedDates.includes('2026-12-14'));
        assert.ok(removedDates.includes('2026-12-15'));
        assert.equal(removedDates.length, 10);
    });

    // Uten kalender rører lagringen ikke fasitene: de hører til en kalender
    // som kan legges til igjen.
    it('gir ingenting å skrive eller slette når tavla ikke har kalender', () => {
        assert.deepEqual(adventKeysFrom(tomDraft(), { now: new Date('2026-11-30T12:00:00Z') }), { keys: [], removedDates: [] });
    });
});

describe('canEditOption', () => {
    it('låser bare alternativene som fantes da luka åpnet', () => {
        const door = { options: ['a', 'b', ''], savedOptionCount: 2 };
        assert.equal(canEditOption(door, 1, true), false);
        assert.equal(canEditOption(door, 2, true), true);
        assert.equal(canEditOption(door, 1, false), true);
    });
});

describe('driftsstatus i draften', () => {
    const checks = [
        { id: 'a', name: 'Products', url: 'https://api.entur.io/products/actuator/health' },
        { id: 'b', name: 'Orders', url: 'https://api.entur.io/orders/actuator/health' },
    ];
    const statusBoard = () => normalizeBoardConfig('x', {
        name: 'Tavla',
        placeName: 'Bergen',
        screen: { top: [{ id: 'status', type: 'status', title: 'Våre tjenester', checks }] },
    });

    it('går rundturen uten tap', () => {
        const board = statusBoard();
        assert.equal(board.screen.top[0].checks.length, 2);
        assert.deepEqual(configFrom(draftFrom(board)), board);
    });

    it('trimmer tittel, navn og adresse før lagring', () => {
        const draft = updateElement(draftFrom(statusBoard()), 'top', 'status', {
            title: '  Drift  ',
            checks: [{ id: 'a', name: ` ${'n'.repeat(40)} `, url: `  ${checks[0].url}  ` }],
        });
        const [element] = configFrom(draft).screen.top;
        assert.equal(element.title, 'Drift');
        assert.deepEqual(element.checks, [{ id: 'a', name: 'n'.repeat(40), url: checks[0].url }]);
    });

    it('lager et nytt element med tom tittel og én tom sjekk, bare én gang', () => {
        const draft = addElement(tomDraft(), 'top', 'status', { id: 'ny' });
        const added = element(draft, 'top', 'ny');
        assert.equal(added.title, '');
        assert.equal(added.checks.length, 1);
        assert.deepEqual(added.checks[0], { id: added.checks[0].id, name: '', url: '' });
        assert.match(added.checks[0].id, /^[a-z0-9]{8}$/);
        assert.equal(availableTypes(draft, 'top').includes('status'), false);
        assert.equal(availableTypes(tomDraft(), 'top').includes('status'), true);
        assert.notEqual(newCheck().id, newCheck().id);
    });

    it('teller tjenestene på kortet', () => {
        const card = (count) => elementSummary({ type: 'status', checks: Array.from({ length: count }, newCheck) });
        assert.equal(card(1), '1 tjeneste');
        assert.equal(card(3), '3 tjenester');
    });
});

describe('Looker-sider og driftsmeldinger i draften', () => {
    const EMBED = 'https://datastudio.google.com/embed/reporting/e50f8ab6-81a7-454f-b945-cfc143fc37c1/page/TlJ0C';
    const board = () => normalizeBoardConfig('x', {
        name: 'Tavla',
        placeName: 'Bergen',
        screen: {
            middle: [
                { id: 'l1', type: 'looker', name: 'Datakvalitet', url: EMBED },
                { id: 'l2', type: 'looker', name: 'Trafikk', url: EMBED.replace('TlJ0C', 'p_ab12') },
            ],
            bottom: [{ id: 'dm', type: 'statuspage', components: [{ id: 'cxc9xw40tmtr', name: 'Offers API' }] }],
        },
    });

    it('går rundturen uten tap', () => {
        assert.equal(board().screen.middle.length, 2);
        assert.equal(board().screen.bottom.length, 1);
        assert.deepEqual(configFrom(draftFrom(board())), board());
    });

    it('lagrer adressen slik tavla bruker den', () => {
        const draft = updateElement(draftFrom(board()), 'middle', 'l1', {
            url: ' https://lookerstudio.google.com/reporting/e50f8ab6-81a7-454f-b945-cfc143fc37c1/page/TlJ0C/edit ',
        });
        assert.equal(configFrom(draft).screen.middle[0].url, EMBED);
    });

    it('lager tomme elementer', () => {
        const draft = addElement(addElement(tomDraft(), 'middle', 'looker', { id: 'l' }), 'bottom', 'statuspage', { id: 's' });
        assert.deepEqual([element(draft, 'middle', 'l').name, element(draft, 'middle', 'l').url], ['', '']);
        assert.deepEqual(element(draft, 'bottom', 's').components, []);
        assert.equal(availableTypes(draft, 'middle').includes('looker'), true);
    });

    it('sier det viktigste på kortet', () => {
        assert.equal(elementSummary({ type: 'looker', name: ' Trafikk ' }), 'Trafikk');
        assert.equal(elementSummary({ type: 'looker', name: '' }), 'Uten navn');
        const components = [{ id: 'aaaa', name: 'Offers API' }, { id: 'bbbb', name: 'Order API' }];
        assert.equal(elementSummary({ type: 'statuspage', components: [] }), 'Ingen tjenester valgt');
        assert.equal(elementSummary({ type: 'statuspage', components: components.slice(0, 1) }), 'Offers API');
        assert.equal(elementSummary({ type: 'statuspage', components }), '2 tjenester');
    });
});
