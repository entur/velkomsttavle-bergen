import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
    addCarouselModule,
    adventKeysFrom,
    canEditOption,
    availableCarouselTypes,
    bottomModule,
    carouselCards,
    configFrom,
    draftFrom,
    removeCarouselModule,
    setBottomModule,
} from './boardDraft.js';
import { normalizeBoardConfig } from './boardConfig.js';

/** En tavle med alt påskrudd, så rundturen treffer alle grenene. */
function fullBoard() {
    return normalizeBoardConfig('bergen-3', {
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
    });
}

describe('draftFrom', () => {
    it('leser alle feltene ut av configen', () => {
        const draft = draftFrom(fullBoard());
        assert.equal(draft.id, 'bergen-3');
        assert.equal(draft.topKind, 'logo');
        assert.equal(draft.topSurface, 'fersken');
        assert.equal(draft.middleSurface, 'lavendel');
        assert.equal(draft.carouselSurface, 'hvit');
        assert.equal(draft.bottomSurface, 'morkebla-lys');
        assert.equal(draft.staffImage, true);
        assert.equal(draft.greetingEnabled, true);
        assert.equal(draft.greetingAuto, false);
        assert.equal(draft.greetingText, 'Hei og velkommen');
        assert.equal(draft.openingHoursEnabled, true);
        assert.equal(draft.floorplanEnabled, true);
        assert.equal(draft.departuresEnabled, true);
        assert.equal(draft.stopPlaceId, 'NSR:StopPlace:548');
        assert.equal(draft.adventEnabled, true);
        assert.equal(draft.adventDoors.length, 24);
        assert.deepEqual(draft.adventDoors[0], { text: 'Gløgg på kjøkkenet', options: [], correct: null, savedOptionCount: 0 });
        assert.deepEqual(draft.adventDoors[2], { text: 'Quiz', options: ['a', 'b'], correct: null, savedOptionCount: 2 });
        assert.equal(draft.adventYear, '2026');
    });

    it('gir 24 tomme luker når tavla ikke har kalender', () => {
        const draft = draftFrom(normalizeBoardConfig('x', { name: 'X', placeName: 'X' }));
        assert.equal(draft.adventEnabled, false);
        assert.equal(draft.adventDoors.length, 24);
        assert.deepEqual(draft.adventDoors[0], { text: '', options: [], correct: null, savedOptionCount: 0 });
        assert.equal(draft.adventYear, '');
    });

    // Koordinatene er strenger i skjemaet: et halvskrevet «60.» er ikke et
    // tall, og feltet skal ikke hoppe mens man skriver.
    it('gjør koordinatene til strenger', () => {
        const draft = draftFrom(fullBoard());
        assert.equal(draft.weatherLat, '60.39299');
        assert.equal(draft.weatherLng, '5.32415');
    });

    it('leser automatisk hilsen som automatisk, med tom tekst', () => {
        const board = normalizeBoardConfig('x', { middle: [{ type: 'greeting', text: 'auto' }] });
        const draft = draftFrom(board);
        assert.equal(draft.greetingEnabled, true);
        assert.equal(draft.greetingAuto, true);
        assert.equal(draft.greetingText, '');
    });

    it('gir av som værplassering når været ikke finnes', () => {
        assert.equal(draftFrom(normalizeBoardConfig('x', {})).weatherPlacement, 'av');
    });

    it('leser været fra karusellen som karusell', () => {
        const board = normalizeBoardConfig('x', {
            carousel: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        assert.equal(draftFrom(board).weatherPlacement, 'karusell');
    });

    it('leser været fra bunnstripa som stripe', () => {
        const board = normalizeBoardConfig('x', {
            bottom: [{ type: 'weather', name: 'Bergen', lat: 60.4, lng: 5.3 }],
        });
        const draft = draftFrom(board);
        assert.equal(draft.weatherPlacement, 'stripe');
        assert.equal(draft.weatherName, 'Bergen');
    });
});

describe('configFrom', () => {
    it('går rundturen uten å miste noe', () => {
        const board = fullBoard();
        const rundtur = draftFrom(normalizeBoardConfig('bergen-3', configFrom(draftFrom(board))));
        assert.deepEqual(rundtur, draftFrom(board));
    });

    it('setter været i karusellen når plasseringen er karusell', () => {
        const config = configFrom(draftFrom(fullBoard()));
        assert.equal(config.carousel.filter((m) => m.type === 'weather').length, 1);
        assert.deepEqual(config.bottom, []);
    });

    it('setter været i bunnstripa når plasseringen er stripe', () => {
        const draft = { ...draftFrom(fullBoard()), weatherPlacement: 'stripe' };
        const config = configFrom(draft);
        assert.deepEqual(config.carousel.map((m) => m.type), ['floorplan', 'departures', 'advent']);
        assert.equal(config.bottom.length, 1);
        assert.equal(config.bottom[0].name, 'Bergen');
    });

    it('slipper ikke været ut noe sted når plasseringen er av', () => {
        const draft = { ...draftFrom(fullBoard()), weatherPlacement: 'av' };
        const config = configFrom(draft);
        assert.equal(config.carousel.some((m) => m.type === 'weather'), false);
        assert.deepEqual(config.bottom, []);
    });

    it('gjør koordinatene til tall igjen', () => {
        const config = configFrom(draftFrom(fullBoard()));
        const weather = config.carousel.find((m) => m.type === 'weather');
        assert.equal(weather.lat, 60.39299);
        assert.equal(weather.lng, 5.32415);
    });

    it('skriver de fire flatene', () => {
        const config = configFrom(draftFrom(fullBoard()));
        assert.equal(config.topSurface, 'fersken');
        assert.equal(config.middleSurface, 'lavendel');
        assert.equal(config.carouselSurface, 'hvit');
        assert.equal(config.bottomSurface, 'morkebla-lys');
    });

    it('trimmer navn og stedsnavn', () => {
        const draft = { ...draftFrom(fullBoard()), name: '  Tavla  ', placeName: '  Bergen  ' };
        const config = configFrom(draft);
        assert.equal(config.name, 'Tavla');
        assert.equal(config.placeName, 'Bergen');
    });

    it('skriver auto som hilsen-tekst når hilsenen er automatisk', () => {
        const draft = { ...draftFrom(fullBoard()), greetingAuto: true };
        const greeting = configFrom(draft).middle.find((m) => m.type === 'greeting');
        assert.equal(greeting.text, 'auto');
    });
});

/** En tom draft: ingen moduler noe sted. */
function tomDraft() {
    return draftFrom(normalizeBoardConfig('x', { name: 'Tavla', placeName: 'Bergen' }));
}

describe('carouselCards', () => {
    it('gir kortene i katalogens rekkefølge, ikke i draftens', () => {
        assert.deepEqual(carouselCards(draftFrom(fullBoard())), ['weather', 'floorplan', 'departures', 'advent']);
    });

    it('gir tom liste når karusellen er tom', () => {
        assert.deepEqual(carouselCards(tomDraft()), []);
    });

    it('gir ikke vær-kort når været står i bunnstripa', () => {
        const draft = { ...draftFrom(fullBoard()), weatherPlacement: 'stripe' };
        assert.deepEqual(carouselCards(draft), ['floorplan', 'departures', 'advent']);
    });
});

describe('availableCarouselTypes', () => {
    it('tilbyr alt på en tom karusell', () => {
        assert.deepEqual(availableCarouselTypes(tomDraft()), ['weather', 'floorplan', 'departures', 'advent']);
    });

    it('tilbyr ingenting når alt er lagt til', () => {
        assert.deepEqual(availableCarouselTypes(draftFrom(fullBoard())), []);
    });

    // Været bor ett sted: står det i bunnstripa, skal det ikke kunne legges
    // til i karusellen også. Ellers ville tavla pollet api.met.no to ganger.
    it('tilbyr ikke været når det står i bunnstripa', () => {
        const draft = { ...tomDraft(), weatherPlacement: 'stripe' };
        assert.deepEqual(availableCarouselTypes(draft), ['floorplan', 'departures', 'advent']);
    });
});

describe('addCarouselModule og removeCarouselModule', () => {
    it('legger til og fjerner julekalenderen, og beholder tekstene', () => {
        const door = (text) => ({ text, options: [], correct: null });
        const withTexts = { ...tomDraft(), adventDoors: [door('a'), ...Array(23).fill(door(''))] };
        const added = addCarouselModule(withTexts, 'advent', { year: 2026 });
        assert.equal(added.adventEnabled, true);
        assert.deepEqual(carouselCards(added), ['advent']);
        const removed = removeCarouselModule(added, 'advent');
        assert.equal(removed.adventEnabled, false);
        assert.equal(removed.adventDoors[0].text, 'a');
    });

    it('setter årstallet når kalenderen legges til, men overskriver ikke et som finnes', () => {
        assert.equal(addCarouselModule(tomDraft(), 'advent', { year: 2026 }).adventYear, '2026');
        assert.equal(addCarouselModule({ ...tomDraft(), adventYear: '2025' }, 'advent', { year: 2026 }).adventYear, '2025');
    });

    it('skriver aldri fasiten til tavla, men skriver årstallet', () => {
        const draft = draftFrom(fullBoard());
        const withCorrect = { ...draft, adventDoors: draft.adventDoors.map((d) => ({ ...d, correct: 1 })) };
        const advent = configFrom(withCorrect).carousel.find((m) => m.type === 'advent');
        assert.equal('correct' in advent.doors[2], false);
        assert.deepEqual(advent.doors[2], { text: 'Quiz', options: ['a', 'b'] });
        assert.equal(advent.year, 2026);
    });

    it('legger til og fjerner været', () => {
        const lagtTil = addCarouselModule(tomDraft(), 'weather');
        assert.equal(lagtTil.weatherPlacement, 'karusell');
        assert.equal(removeCarouselModule(lagtTil, 'weather').weatherPlacement, 'av');
    });

    it('legger til plantegningen med den eneste planen som finnes', () => {
        const lagtTil = addCarouselModule(tomDraft(), 'floorplan');
        assert.equal(lagtTil.floorplanEnabled, true);
        assert.equal(lagtTil.floorplanPlan, 'bergen-3');
        assert.equal(removeCarouselModule(lagtTil, 'floorplan').floorplanEnabled, false);
    });

    it('legger til og fjerner avgangstidene', () => {
        const lagtTil = addCarouselModule(tomDraft(), 'departures');
        assert.equal(lagtTil.departuresEnabled, true);
        assert.equal(removeCarouselModule(lagtTil, 'departures').departuresEnabled, false);
    });

    it('rører ikke draften den fikk inn', () => {
        const draft = tomDraft();
        addCarouselModule(draft, 'weather');
        assert.equal(draft.weatherPlacement, 'av');
    });

    // Koordinatene skal ikke forsvinne av å fjerne kortet: legger du det til
    // igjen, skal stedet stå der fortsatt.
    it('beholder koordinatene når vær-kortet fjernes', () => {
        const draft = removeCarouselModule(draftFrom(fullBoard()), 'weather');
        assert.equal(draft.weatherName, 'Bergen');
        assert.equal(draft.weatherLat, '60.39299');
    });
});

describe('bottomModule og setBottomModule', () => {
    it('gir null når bunnstripa er tom', () => {
        assert.equal(bottomModule(tomDraft()), null);
        assert.equal(bottomModule(draftFrom(fullBoard())), null);
    });

    it('gir weather når været står i stripa', () => {
        assert.equal(bottomModule({ ...tomDraft(), weatherPlacement: 'stripe' }), 'weather');
    });

    it('tar været fra karusellen når stripa velger det', () => {
        const draft = setBottomModule(draftFrom(fullBoard()), 'weather');
        assert.equal(draft.weatherPlacement, 'stripe');
        assert.deepEqual(carouselCards(draft), ['floorplan', 'departures', 'advent']);
    });

    it('gjør været tilgjengelig i karusellen igjen når stripa settes til ingen', () => {
        const stripe = setBottomModule(tomDraft(), 'weather');
        const ingen = setBottomModule(stripe, null);
        assert.equal(ingen.weatherPlacement, 'av');
        assert.ok(availableCarouselTypes(ingen).includes('weather'));
    });

    // «Ingen» i stripa skal bare rive ned stripa. Et vær-kort som står i
    // karusellen har ingenting med det valget å gjøre.
    it('rører ikke et vær-kort i karusellen når stripa settes til ingen', () => {
        const draft = setBottomModule(draftFrom(fullBoard()), null);
        assert.equal(draft.weatherPlacement, 'karusell');
        assert.deepEqual(carouselCards(draft), ['weather', 'floorplan', 'departures', 'advent']);
    });
});

describe('adventKeysFrom', () => {
    it('lager én fasit per quizluke, med vindu, og sletter resten', () => {
        const doors = Array.from({ length: 24 }, () => ({ text: '', options: [], correct: null }));
        doors[13] = { text: 'Q', options: ['a', 'b'], correct: 1 };
        const { keys, removedDates } = adventKeysFrom({ adventYear: '2026', adventDoors: doors }, { now: new Date('2026-11-30T12:00:00Z') });
        assert.equal(keys.length, 1);
        assert.equal(keys[0].date, '2026-12-14');
        assert.equal(keys[0].correct, 1);
        assert.equal(keys[0].opensAt.toISOString(), '2026-12-13T23:00:00.000Z');
        assert.equal(keys[0].closesAt.toISOString(), '2026-12-14T23:00:00.000Z');
        assert.equal(removedDates.length, 23);
        assert.ok(!removedDates.includes('2026-12-14'));
        assert.ok(removedDates.includes('2026-12-01'));
    });
});

describe('rettelser fra gjennomgangen', () => {
    const empty = () => Array.from({ length: 24 }, () => ({ text: '', options: [], correct: null, savedOptionCount: 0 }));

    it('sletter aldri fasiten til en luke som har åpnet', () => {
        // Kalenderen fjernet og lagt til igjen midt i desember: alle luker er tomme.
        const { removedDates } = adventKeysFrom({ adventYear: '2026', adventDoors: empty() }, { now: new Date('2026-12-14T10:00:00Z') });
        assert.ok(!removedDates.includes('2026-12-01'));
        assert.ok(!removedDates.includes('2026-12-14'));
        assert.ok(removedDates.includes('2026-12-15'));
        assert.equal(removedDates.length, 10);
    });

    it('husker hvor mange alternativer luka hadde da den ble lastet', () => {
        const draft = draftFrom(fullBoard());
        assert.equal(draft.adventDoors[2].savedOptionCount, 2);
        assert.equal(draft.adventDoors[0].savedOptionCount, 0);
    });

    it('låser bare alternativene som fantes da luka åpnet', () => {
        const door = { options: ['a', 'b', ''], savedOptionCount: 2 };
        assert.equal(canEditOption(door, 1, true), false);
        assert.equal(canEditOption(door, 2, true), true);
        assert.equal(canEditOption(door, 1, false), true);
    });

    it('fyller inn året for en kalender som ikke har lagret noe', () => {
        const board = normalizeBoardConfig('x', { carousel: [{ type: 'advent', doors: [] }] });
        assert.equal(draftFrom(board, { year: 2026 }).adventYear, '2026');
        assert.equal(draftFrom(fullBoard(), { year: 2030 }).adventYear, '2026');
    });

    it('skriver ikke hjelpefeltet til tavla', () => {
        const advent = configFrom(draftFrom(fullBoard())).carousel.find((m) => m.type === 'advent');
        assert.equal('savedOptionCount' in advent.doors[2], false);
    });
});

// rampenisse: fjernes sammen med src/rampenisse/. Se README.md der.
describe('vyDrakt', () => {
    it('overlever draftFrom og configFrom', () => {
        assert.equal(configFrom(draftFrom({ ...fullBoard(), vyDrakt: true })).vyDrakt, true);
        assert.equal(configFrom(draftFrom(fullBoard())).vyDrakt, false);
    });
});

describe('rampenisseSkjerm', () => {
    it('overlever draftFrom og configFrom', () => {
        assert.equal(configFrom(draftFrom({ ...fullBoard(), rampenisseSkjerm: true })).rampenisseSkjerm, true);
        assert.equal(configFrom(draftFrom(fullBoard())).rampenisseSkjerm, false);
    });
});
