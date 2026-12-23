import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { errorsFor, hasErrors, validateBoardInput } from './boardValidation.js';
import { addElement, draftFrom, updateElement } from './boardDraft.js';
import { normalizeBoardConfig } from './boardConfig.js';
import { DEFAULT_SEASONS } from './season.js';
import { SURFACES } from './surfaces.js';

/** En gyldig tavle: velkomstbildet i toppen, vær og plantegning i midten. */
function validDraft(overrides = {}) {
    const board = normalizeBoardConfig('bergen-3', {
        name: 'Bergen 3. etasje',
        placeName: 'Bergen',
        middle: [{ type: 'greeting', text: 'auto' }],
        carousel: [
            { type: 'weather', name: 'Bergen', lat: 60.39299, lng: 5.32415 },
            { type: 'floorplan', plan: 'bergen-3' },
        ],
    });
    return { ...draftFrom(board), ...overrides };
}

/** Draften med ett element lagt til og endret, og feilene for det elementet. */
function withElement(field, type, changes = {}, draft = validDraft()) {
    const added = addElement(draft, field, type, { id: 'el', year: 2026 });
    const changed = updateElement(added, field, 'el', changes);
    return { draft: changed, errors: errorsFor(validateBoardInput(changed), 'el') };
}

function welcomeErrors(changes) {
    const draft = updateElement(validDraft(), 'top', 'velkomst', changes);
    return errorsFor(validateBoardInput(draft), 'velkomst');
}

function weatherErrors(changes) {
    const draft = updateElement(validDraft(), 'middle', 'weather', changes);
    return errorsFor(validateBoardInput(draft), 'weather');
}

const SCHEDULE = { days: [], timeFrom: '', timeTo: '', periodFrom: '', periodTo: '' };

function scheduleError(changes) {
    return withElement('top', 'text', { title: 'Fokustid', schedule: { ...SCHEDULE, ...changes } }).errors.schedule;
}

describe('validateBoardInput', () => {
    it('godtar et gyldig oppsett', () => {
        assert.deepEqual(validateBoardInput(validDraft()), {});
        assert.equal(hasErrors({}), false);
    });

    it('krever navn og stedsnavn', () => {
        const errors = validateBoardInput(validDraft({ name: '   ', placeName: '' }));
        assert.equal(errors.name, 'Navn er påkrevd');
        assert.equal(errors.placeName, 'Stedsnavn er påkrevd');
        assert.equal(hasErrors(errors), true);
    });

    it('setter en øvre grense på navn og stedsnavn', () => {
        const errors = validateBoardInput(validDraft({ name: 'a'.repeat(61), placeName: 'b'.repeat(41) }));
        assert.equal(errors.name, 'Navn kan være maks 60 tegn');
        assert.equal(errors.placeName, 'Stedsnavn kan være maks 40 tegn');
    });

    it('nøkler feilene i et element med id-en til elementet', () => {
        const draft = updateElement(validDraft(), 'middle', 'weather', { name: '' });
        assert.deepEqual(validateBoardInput(draft), { 'weather.weatherName': 'Stedsnavn for været er påkrevd' });
    });
});

describe('errorsFor', () => {
    it('gir feilene til ett element, uten prefikset', () => {
        const errors = { name: 'x', 'a.title': 'Tittel er påkrevd', 'a.schedule': 'y', 'ab.title': 'z' };
        assert.deepEqual(errorsFor(errors, 'a'), { title: 'Tittel er påkrevd', schedule: 'y' });
        assert.deepEqual(errorsFor(errors, 'c'), {});
    });
});

describe('visningstider', () => {
    it('godtar en tom visningstid og en fullstendig en', () => {
        assert.equal(scheduleError({}), undefined);
        assert.equal(scheduleError({
            days: [3, 4], timeFrom: '12:00', timeTo: '14:00', periodFrom: '12-01', periodTo: '02-28',
        }), undefined);
    });

    it('krever både fra og til for klokkeslettet', () => {
        assert.equal(scheduleError({ timeFrom: '12:00' }), 'Fyll inn både fra og til, eller ingen av dem');
        assert.equal(scheduleError({ timeTo: '12:00' }), 'Fyll inn både fra og til, eller ingen av dem');
    });

    it('krever at til er etter fra, også over midnatt', () => {
        assert.equal(scheduleError({ timeFrom: '12:00', timeTo: '11:00' }), 'Til må være etter fra');
        assert.equal(scheduleError({ timeFrom: '12:00', timeTo: '12:00' }), 'Til må være etter fra');
        assert.equal(scheduleError({ timeFrom: '22:00', timeTo: '02:00' }), 'Til må være etter fra');
    });

    it('avviser klokkeslett som ikke finnes', () => {
        assert.equal(scheduleError({ timeFrom: '12', timeTo: '14:00' }), 'Skriv klokkeslett som TT:MM, for eksempel 12:00');
        assert.equal(scheduleError({ timeFrom: '12:00', timeTo: '24:00' }), 'Skriv klokkeslett som TT:MM, for eksempel 12:00');
    });

    it('krever både fra og til for perioden', () => {
        assert.equal(scheduleError({ periodFrom: '12-01' }), 'Fyll inn både fra og til, eller ingen av dem');
        assert.equal(scheduleError({ periodTo: '12-01' }), 'Fyll inn både fra og til, eller ingen av dem');
    });

    it('avviser datoer som ikke finnes', () => {
        assert.equal(scheduleError({ periodFrom: '02-30', periodTo: '03-10' }), 'Skriv datoen som DD.MM, for eksempel 01.12');
        assert.equal(scheduleError({ periodFrom: '01-12', periodTo: '13-01' }), 'Skriv datoen som DD.MM, for eksempel 01.12');
    });

    // Perioden gjentas hvert år, og kan gå over nyttår.
    it('godtar en periode over nyttår og 29. februar', () => {
        assert.equal(scheduleError({ periodFrom: '12-01', periodTo: '02-29' }), undefined);
    });
});

describe('tekstsiden', () => {
    it('godtar en tekstside med tittel', () => {
        assert.deepEqual(withElement('top', 'text', { title: 'Fokustid', body: 'Ro, takk.' }).errors, {});
    });

    it('krever en tittel', () => {
        assert.equal(withElement('top', 'text', { title: '  ' }).errors.title, 'Tittel er påkrevd');
    });

    it('setter en øvre grense på tittel og tekst', () => {
        const { errors } = withElement('middle', 'text', { title: 'a'.repeat(61), body: 'b'.repeat(281) });
        assert.equal(errors.title, 'Tittel kan være maks 60 tegn');
        assert.equal(errors.body, 'Teksten kan være maks 280 tegn');
    });
});

describe('velkomstbildet', () => {
    it('krever tekst når hilsenen er en fast tekst', () => {
        assert.equal(welcomeErrors({ greetingMode: 'text', greetingText: '  ' }).greetingText,
            'Skriv en tekst, eller velg automatisk hilsen');
    });

    it('setter en øvre grense på hilsen-teksten', () => {
        assert.equal(welcomeErrors({ greetingMode: 'text', greetingText: 'a'.repeat(121) }).greetingText,
            'Hilsen kan være maks 120 tegn');
    });

    it('ser bort fra hilsen-teksten når hilsenen er automatisk eller av', () => {
        assert.equal(welcomeErrors({ greetingMode: 'auto', greetingText: '' }).greetingText, undefined);
        assert.equal(welcomeErrors({ greetingMode: 'none', greetingText: '' }).greetingText, undefined);
    });

    it('peker på første dag med ugyldig åpningstid', () => {
        const errors = welcomeErrors({
            openingHoursEnabled: true,
            days: [
                { day: 'mon', closed: true },
                { day: 'tue', closed: false, opens: '16:00', closes: '08:00' },
                { day: 'wed', closed: false, opens: '', closes: '16:00' },
                { day: 'thu', closed: true },
                { day: 'fri', closed: true },
                { day: 'sat', closed: true },
                { day: 'sun', closed: true },
            ],
        });
        assert.equal(errors.openingHours, 'Tirsdag: stengetid må være etter åpningstid');
    });

    it('krever at åpningstider har minst én åpen dag', () => {
        const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((day) => ({ day, closed: true }));
        assert.equal(welcomeErrors({ openingHoursEnabled: true, days }).openingHours, 'Minst én dag må ha en åpningstid');
    });

    it('ser bort fra åpningstidene når de er slått av', () => {
        const days = [{ day: 'mon', closed: false, opens: '16:00', closes: '08:00' }];
        assert.equal(welcomeErrors({ openingHoursEnabled: false, days }).openingHours, undefined);
    });

    it('godtar standardårstidene og egne perioder over nyttår', () => {
        assert.deepEqual(welcomeErrors({ seasons: DEFAULT_SEASONS }), {});
        const seasons = { ...DEFAULT_SEASONS, christmas: { from: '11-20', to: '01-06' } };
        assert.deepEqual(welcomeErrors({ seasons }), {});
    });

    it('avviser en årstid med en dato som ikke finnes, og sier hvilken', () => {
        const seasons = { ...DEFAULT_SEASONS, spring: { from: '02-30', to: '05-31' } };
        assert.equal(welcomeErrors({ seasons }).seasons, 'Vår: skriv datoen som DD.MM, for eksempel 01.12');
        const tom = { ...DEFAULT_SEASONS, autumn: { from: '09-01', to: '' } };
        assert.equal(welcomeErrors({ seasons: tom }).seasons, 'Høst: skriv datoen som DD.MM, for eksempel 01.12');
    });
});

describe('været', () => {
    it('krever brukbare koordinater', () => {
        const errors = weatherErrors({ lat: 'nord', lng: '' });
        assert.equal(errors.weatherLat, 'Breddegrad må være et tall mellom -90 og 90');
        assert.equal(errors.weatherLng, 'Lengdegrad må være et tall mellom -180 og 180');
    });

    it('avviser koordinater utenfor kloden', () => {
        const errors = weatherErrors({ lat: '91', lng: '181' });
        assert.equal(errors.weatherLat, 'Breddegrad må være et tall mellom -90 og 90');
        assert.equal(errors.weatherLng, 'Lengdegrad må være et tall mellom -180 og 180');
    });

    it('krever stedsnavn', () => {
        assert.equal(weatherErrors({ name: '' }).weatherName, 'Stedsnavn for været er påkrevd');
    });

    // Samme krav uansett hvilket felt været står i: det er de samme
    // koordinatene som sendes til api.met.no.
    it('krever det samme når været står i bunnstripa', () => {
        const { errors } = withElement('bottom', 'weather', {}, validDraft({
            screen: { ...validDraft().screen, middle: [] },
        }));
        assert.ok(errors.weatherName);
        assert.ok(errors.weatherLat);
        assert.ok(errors.weatherLng);
    });
});

describe('plantegningen', () => {
    it('avviser en plantegning som ikke finnes', () => {
        const draft = updateElement(validDraft(), 'middle', 'floorplan', { plan: 'oslo-7' });
        assert.equal(errorsFor(validateBoardInput(draft), 'floorplan').floorplan, 'Velg en plantegning');
    });
});

describe('avganger', () => {
    it('godtar et valgt stoppested', () => {
        const { errors } = withElement('middle', 'departures', { stopPlaceId: 'NSR:StopPlace:59983', stopPlaceName: 'Bergen stasjon' });
        assert.deepEqual(errors, {});
    });

    it('krever at et stoppested er valgt', () => {
        assert.equal(withElement('middle', 'departures').errors.stopPlace, 'Søk opp og velg et stoppested');
    });

    it('avviser en id som ikke er et stoppested', () => {
        const { errors } = withElement('middle', 'departures', { stopPlaceId: 'NSR:Quay:1', stopPlaceName: 'Noe' });
        assert.equal(errors.stopPlace, 'Søk opp og velg et stoppested');
    });
});

describe('flater', () => {
    it('avviser ukjente flatenavn i alle fire feltene', () => {
        assert.ok(validateBoardInput(validDraft({ topSurface: 'lilla' })).topSurface);
        assert.ok(validateBoardInput(validDraft({ middleSurface: 'lilla' })).middleSurface);
        assert.ok(validateBoardInput(validDraft({ carouselSurface: 'lilla' })).carouselSurface);
        assert.ok(validateBoardInput(validDraft({ bottomSurface: 'lilla' })).bottomSurface);
    });

    // Listemedlemskap, ikke likhet mot standardverdien: hver av flatene skal
    // godtas, ikke bare standarden.
    it('godtar alle definerte flatenavn i alle fire feltene', () => {
        for (const surface of SURFACES) {
            for (const field of ['topSurface', 'middleSurface', 'carouselSurface', 'bottomSurface']) {
                assert.deepEqual(validateBoardInput(validDraft({ [field]: surface })), {}, `${field}: ${surface}`);
            }
        }
    });
});

describe('julekalenderen', () => {
    const tekst = (text = '') => ({ text, options: [], correct: null, savedOptionCount: 0 });

    function adventErrors(door3, changes = {}) {
        const doors = Array.from({ length: 24 }, () => tekst());
        doors[2] = { savedOptionCount: 0, ...door3 };
        return withElement('middle', 'advent', { doors, ...changes }).errors;
    }

    it('godtar tekstluker og en fullstendig quizluke', () => {
        assert.deepEqual(adventErrors({ text: 'Q', options: ['a', 'b'], correct: 0 }), {});
    });

    it('krever minst to alternativer, eller ingen', () => {
        assert.equal(adventErrors({ text: 'Q', options: ['a'], correct: 0 }).advent,
            'Luke 3: legg inn minst 2 alternativer, eller fjern alle');
    });

    it('avviser tomme alternativer', () => {
        assert.equal(adventErrors({ text: 'Q', options: ['a', ' ', 'c'], correct: 0 }).advent,
            'Luke 3: alternativ 2 er tomt');
    });

    it('krever at riktig svar er valgt', () => {
        assert.equal(adventErrors({ text: 'Q', options: ['a', 'b'], correct: null }).advent, 'Luke 3: velg riktig svar');
        assert.equal(adventErrors({ text: 'Q', options: ['a', 'b'], correct: 2 }).advent, 'Luke 3: velg riktig svar');
    });

    it('avviser for lange alternativer', () => {
        assert.equal(adventErrors({ text: 'Q', options: ['x'.repeat(41), 'b'], correct: 0 }).advent,
            'Luke 3: alternativ 1 kan være maks 40 tegn');
    });

    it('krever et rimelig årstall', () => {
        for (const year of ['', '26', '2026.5', 'i år']) {
            assert.equal(adventErrors(tekst(), { year }).adventYear, 'Skriv et årstall, for eksempel 2026');
        }
    });
});

describe('driftsstatus', () => {
    const URL_OK = 'https://api.entur.io/products/actuator/health';
    const check = (extra = {}) => ({ id: 'a', name: 'Products', url: URL_OK, ...extra });
    const statusErrors = (changes) => withElement('top', 'status', { checks: [check()], ...changes }).errors;

    it('godtar en tjeneste med navn og adresse, uten tittel', () => {
        assert.deepEqual(statusErrors({}), {});
        assert.deepEqual(statusErrors({
            title: ` ${'t'.repeat(60)} `,
            checks: [check({ name: ` ${'n'.repeat(40)} `, url: ` ${URL_OK} ` })],
        }), {});
    });

    it('krever minst én tjeneste', () => {
        assert.deepEqual(statusErrors({ checks: [] }), { checks: 'Legg til minst én tjeneste' });
    });

    it('setter en øvre grense på tittelen', () => {
        assert.deepEqual(statusErrors({ title: 't'.repeat(61) }), { title: 'Tittel kan være maks 60 tegn' });
    });

    it('krever et navn som ikke er for langt', () => {
        assert.deepEqual(statusErrors({ checks: [check({ name: '  ' })] }), { 'check-a-name': 'Navn er påkrevd' });
        assert.deepEqual(
            statusErrors({ checks: [check({ name: 'n'.repeat(41) })] }),
            { 'check-a-name': 'Navn kan være maks 40 tegn' },
        );
    });

    it('krever en https-adresse, og sier det samme når den er tom', () => {
        for (const url of ['', 'http://entur.io/health', 'entur.io/health']) {
            assert.deepEqual(
                statusErrors({ checks: [check({ url })] }),
                { 'check-a-url': 'Skriv en adresse som starter med https://' },
                url,
            );
        }
    });

    it('sier hva som er galt med en adresse som starter med https://', () => {
        const urlError = (url) => statusErrors({ checks: [check({ url })] })['check-a-url'];
        const longest = 'https://entur.io/'.padEnd(300, 'a');
        assert.equal(urlError(` ${longest} `), undefined);
        assert.equal(urlError(`${longest}a`), 'Adressen kan være maks 300 tegn');
        assert.equal(urlError(`HTTPS${longest.slice(5)}a`), 'Adressen kan være maks 300 tegn');
        assert.equal(urlError('https://ola:hemmelig@entur.io/health'), 'Adressen kan ikke ha brukernavn eller passord i seg');
        assert.equal(urlError('https://ola@entur.io/health'), 'Adressen kan ikke ha brukernavn eller passord i seg');
        assert.equal(urlError('https://:hemmelig@entur.io/health'), 'Adressen kan ikke ha brukernavn eller passord i seg');
    });

    it('sier det samme om alle andre ugyldige adresser', () => {
        for (const url of [
            'https://',
            'https:api.entur.io/health',
            'http://ola:hemmelig@entur.io/health',
            'http://entur.io/'.padEnd(301, 'a'),
        ]) {
            assert.deepEqual(
                statusErrors({ checks: [check({ url })] }),
                { 'check-a-url': 'Skriv en adresse som starter med https://' },
                url,
            );
        }
    });

    it('viser feilene på riktig tjeneste', () => {
        const errors = statusErrors({ checks: [check(), check({ id: 'b', name: '', url: '' })] });
        assert.deepEqual(Object.keys(errors), ['check-b-name', 'check-b-url']);
    });
});

describe('Looker-side og driftsmeldinger', () => {
    const url = 'https://datastudio.google.com/reporting/e50f8ab6-81a7-454f-b945-cfc143fc37c1/page/TlJ0C';
    const looker = (changes) => withElement('middle', 'looker', { name: 'Trafikk', url, ...changes }).errors;

    it('godtar navn og en Looker-adresse', () => {
        assert.deepEqual(looker({}), {});
        assert.deepEqual(looker({ name: ` ${'n'.repeat(60)} `, url: ` ${url} ` }), {});
    });

    it('krever et navn som ikke er for langt', () => {
        assert.deepEqual(looker({ name: ' ' }), { name: 'Navn er påkrevd' });
        assert.deepEqual(looker({ name: 'n'.repeat(61) }), { name: 'Navn kan være maks 60 tegn' });
    });

    it('sier hva som er galt med adressen', () => {
        for (const wrong of ['', 'https://entur.no', 'https://datastudio.google.com/']) {
            assert.match(looker({ url: wrong }).url, /^Lim inn adressen/, wrong);
        }
        assert.match(looker({ url: 'https://lookerstudio.google.com/s/abc123' }).url, /^Delingslenken/);
    });

    it('krever minst én tjeneste i driftsmeldingene', () => {
        const errors = (components) => withElement('bottom', 'statuspage', { components }).errors;
        assert.deepEqual(errors([]), { components: 'Velg minst én tjeneste' });
        assert.deepEqual(errors([{ id: 'cxc9xw40tmtr', name: 'Offers API' }]), {});
    });
});
