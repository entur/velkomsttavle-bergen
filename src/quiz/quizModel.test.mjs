import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { normalizeBoardConfig } from '../boards/boardConfig.js';
import {
    adventAnswerId,
    adventKeyId,
    createExpiringCache,
    drawWinner,
    participantName,
    quizStatus,
    scoreParticipants,
    secureRandomInt,
} from './quizModel.js';

const keys = [
    { date: '2026-12-01', correct: 1, closesAt: new Date('2026-12-01T23:00:00Z') },
    { date: '2026-12-02', correct: 0, closesAt: new Date('2026-12-02T23:00:00Z') },
];

describe('scoreParticipants', () => {
    it('gir ett poeng per riktig svar på stengte luker', () => {
        const answers = [
            { email: 'a@entur.org', name: 'A', date: '2026-12-01', choice: 1 },
            { email: 'a@entur.org', name: 'A', date: '2026-12-02', choice: 0 },
            { email: 'b@entur.org', name: 'B', date: '2026-12-01', choice: 2 },
        ];
        const result = scoreParticipants(answers, keys, new Date('2026-12-03T12:00:00Z'));
        assert.deepEqual(result.map((p) => [p.email, p.answered, p.points]), [['a@entur.org', 2, 2], ['b@entur.org', 1, 0]]);
    });

    it('teller ikke en luke som fortsatt er åpen', () => {
        const answers = [{ email: 'a@entur.org', name: 'A', date: '2026-12-02', choice: 0 }];
        const result = scoreParticipants(answers, keys, new Date('2026-12-02T12:00:00Z'));
        assert.equal(result[0].points, 0);
        assert.equal(result[0].answered, 1);
    });

    it('gir null poeng for svar på en dato uten fasit', () => {
        const answers = [{ email: 'a@entur.org', name: 'A', date: '2026-12-05', choice: 0 }];
        const result = scoreParticipants(answers, keys, new Date('2026-12-24T12:00:00Z'));
        assert.deepEqual(result.map((p) => [p.answered, p.points]), [[1, 0]]);
    });

    it('sorterer på poeng og så navn', () => {
        const answers = [
            { email: 'c@entur.org', name: 'Åse', date: '2026-12-01', choice: 1 },
            { email: 'b@entur.org', name: 'Bjørn', date: '2026-12-01', choice: 1 },
            { email: 'a@entur.org', name: 'Anne', date: '2026-12-01', choice: 0 },
        ];
        const result = scoreParticipants(answers, keys, new Date('2026-12-24T12:00:00Z'));
        assert.deepEqual(result.map((p) => p.name), ['Bjørn', 'Åse', 'Anne']);
    });
});

describe('drawWinner', () => {
    it('trekker med ett lodd per poeng', () => {
        const people = [{ email: 'a', points: 1 }, { email: 'b', points: 3 }];
        assert.equal(drawWinner(people, () => 0).email, 'a');
        assert.equal(drawWinner(people, () => 1).email, 'b');
        assert.equal(drawWinner(people, () => 3).email, 'b');
    });

    it('ber om et tall under antall lodd', () => {
        let asked = null;
        drawWinner([{ email: 'a', points: 2 }, { email: 'b', points: 0 }, { email: 'c', points: 5 }], (n) => { asked = n; return 0; });
        assert.equal(asked, 7);
    });

    it('trekker ingen når ingen har poeng', () => {
        assert.equal(drawWinner([{ email: 'a', points: 0 }], () => 0), null);
        assert.equal(drawWinner([], () => 0), null);
    });
});

describe('secureRandomInt', () => {
    it('gir tall innenfor grensen', () => {
        for (let i = 0; i < 200; i += 1) {
            const n = secureRandomInt(7);
            assert.ok(Number.isInteger(n) && n >= 0 && n < 7);
        }
    });
});

describe('ID-er og navn', () => {
    it('lager ID-er med små bokstaver i e-posten', () => {
        assert.equal(adventAnswerId('bergen-3', '2026-12-01', 'Ola@Entur.org'), 'bergen-3_2026-12-01_ola@entur.org');
        assert.equal(adventKeyId('bergen-3', '2026-12-01'), 'bergen-3_2026-12-01');
    });

    it('bruker e-posten når navnet mangler', () => {
        assert.equal(participantName({ email: 'ola@entur.org' }), 'ola@entur.org');
        assert.equal(participantName({ displayName: '  ', email: 'ola@entur.org' }), 'ola@entur.org');
        assert.equal(participantName({ displayName: ' Ola Nordmann ', email: 'ola@entur.org' }), 'Ola Nordmann');
    });
});

describe('quizStatus', () => {
    function boardWith(doors, year = 2026) {
        return normalizeBoardConfig('bergen-3', { carousel: [{ type: 'advent', year, doors }] });
    }
    const quizDoors = Array.from({ length: 24 }, () => '');
    quizDoors[13] = { text: 'Q', options: ['a', 'b'] };
    // Norsk tid: 13. desember 23:30 UTC er 14. desember i Norge.
    const dec14 = new Date('2026-12-13T23:30:00Z');

    it('er åpen på en quizluke, med luke og dato i norsk tid', () => {
        assert.deepEqual(quizStatus(boardWith(quizDoors), dec14), { kind: 'open', door: 14, date: '2026-12-14' });
    });

    it('sier fra når dagens luke er en tekstluke', () => {
        assert.deepEqual(quizStatus(boardWith(quizDoors), new Date('2026-12-15T10:00:00Z')), { kind: 'textDoor', door: 15 });
    });

    it('er før kalenderen 30. november', () => {
        assert.deepEqual(quizStatus(boardWith(quizDoors), new Date('2026-11-30T10:00:00Z')), { kind: 'before' });
    });

    it('er over fra 1. juledag', () => {
        assert.deepEqual(quizStatus(boardWith(quizDoors), new Date('2026-12-25T10:00:00Z')), { kind: 'after' });
        assert.deepEqual(quizStatus(boardWith(quizDoors), new Date('2027-01-10T10:00:00Z')), { kind: 'after' });
    });

    it('sier fra når tavla ikke har kalender', () => {
        assert.deepEqual(quizStatus(normalizeBoardConfig('x', {}), dec14), { kind: 'noCalendar' });
    });

    it('bruker inneværende år når kalenderen ikke har lagret noe år', () => {
        assert.equal(quizStatus(boardWith(quizDoors, undefined), dec14).kind, 'open');
    });
});

describe('createExpiringCache', () => {
    it('gir verdien tilbake til den går ut', () => {
        let now = 1000;
        const cache = createExpiringCache(60, () => now);
        cache.set('a', { correct: 1 });
        assert.deepEqual(cache.get('a'), { hit: true, value: { correct: 1 } });
        now = 1059;
        assert.equal(cache.get('a').hit, true);
        now = 1060;
        assert.equal(cache.get('a').hit, false);
    });

    it('kan lagre null som et treff', () => {
        const cache = createExpiringCache(60, () => 0);
        cache.set('a', null);
        assert.deepEqual(cache.get('a'), { hit: true, value: null });
    });
});
