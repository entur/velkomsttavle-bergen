import { useEffect, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton, SecondaryButton } from '@entur/button';
import { Heading2, Paragraph } from '@entur/typography';

import { adventWindow } from '../boards/advent';
import { findElement } from '../boards/boardConfig';
import { networkNow } from '../time/networkClock';
import { quizStatus, scoreParticipants } from './quizModel';
import { fetchMyAnswers, fetchRevealedKey, submitAnswer } from './quizRepository';

const STATUS_TEXT = {
    before: 'Kalenderen åpner 1. desember.',
    textDoor: 'Ingen quiz i dag — se luka på skjermen.',
    after: 'Kalenderen er over. Trekningen skjer i romjula.',
    noCalendar: 'Denne tavla har ingen julekalender.',
};

function letter(index) {
    return String.fromCharCode(65 + index);
}

/**
 * Selve svarsiden for en innlogget bruker: dagens spørsmål, egne svar og
 * egen poengsum.
 *
 * Reglene er sannheten om hva som er lov. Siden prøver bare å gi riktig
 * melding når et svar avvises: stengt luke, eller et svar som allerede finnes
 * (to trykk, eller svart fra en annen fane).
 */
function QuizBody({ board, user, now }) {
    const status = quizStatus(board, now);
    const advent = findElement(board.screen.middle, 'advent');
    const door = status.kind === 'open' ? advent.doors[status.door - 1] : null;

    const [answers, setAnswers] = useState(null);
    const [points, setPoints] = useState(null);
    const [choice, setChoice] = useState(null);
    const [sending, setSending] = useState(false);
    const [message, setMessage] = useState(null);

    useEffect(() => {
        let current = true;
        fetchMyAnswers(board.id, user.email)
            .then((mine) => {
                if (current) setAnswers(mine);
            })
            .catch((error) => {
                console.error('Kunne ikke hente svarene dine', error);
                if (current) setAnswers([]);
            });
        return () => {
            current = false;
        };
    }, [board.id, user.email]);

    // Poengene: egne svar mot fasitene som er lesbare, altså stengte luker.
    // Dagens svar teller først i morgen.
    useEffect(() => {
        if (!answers) {
            return undefined;
        }
        let current = true;
        const dates = [...new Set(answers.map((answer) => answer.date))];
        Promise.all(dates.map((date) => fetchRevealedKey(board.id, date).catch(() => null)))
            .then((keys) => {
                if (!current) return;
                const scored = scoreParticipants(answers, keys.filter(Boolean), networkNow());
                setPoints(scored.length > 0 ? scored[0].points : 0);
            });
        return () => {
            current = false;
        };
    }, [answers, board.id]);

    const answered = status.kind === 'open' && answers
        ? answers.find((answer) => answer.date === status.date)
        : null;

    async function handleSubmit() {
        setSending(true);
        setMessage(null);
        try {
            await submitAnswer({ boardId: board.id, date: status.date, choice, user });
            setAnswers((existing) => [...(existing || []), { email: user.email.toLowerCase(), date: status.date, choice }]);
        } catch (error) {
            setMessage(await rejectionMessage(error));
        } finally {
            setSending(false);
        }
    }

    async function rejectionMessage(error) {
        console.error('Svaret ble ikke lagret', error);
        if (error && error.code === 'permission-denied') {
            const year = Number(status.date.slice(0, 4));
            if (networkNow().getTime() >= adventWindow(year, status.door).closesAt.getTime()) {
                return 'Luka stengte ved midnatt.';
            }
            // Kanskje svart fra før — fra en annen fane, eller med to trykk.
            const mine = await fetchMyAnswers(board.id, user.email).catch(() => null);
            if (mine && mine.some((answer) => answer.date === status.date)) {
                setAnswers(mine);
                return null;
            }
        }
        return 'Kunne ikke lagre svaret. Prøv igjen.';
    }

    return (
        <div>
            {points !== null && (
                <Paragraph style={{ fontWeight: 600 }}>
                    Du har {points} poeng.
                </Paragraph>
            )}

            {status.kind !== 'open' && <Paragraph>{STATUS_TEXT[status.kind]}</Paragraph>}

            {status.kind === 'open' && (
                <section>
                    <Heading2 margin="bottom">Luke {status.door}</Heading2>
                    <Paragraph style={{ fontSize: '1.25rem', fontWeight: 600 }}>{door.text}</Paragraph>

                    {answered && (
                        <SmallAlertBox variant="success">
                            Du svarte {letter(answered.choice)}) {door.options[answered.choice]}. Svaret ditt er
                            registrert. Fasit i morgen.
                        </SmallAlertBox>
                    )}

                    {answers !== null && !answered && (
                        <>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', margin: '1rem 0 1.5rem' }}>
                                {door.options.map((option, index) => {
                                    const Button = choice === index ? PrimaryButton : SecondaryButton;
                                    return (
                                        <Button
                                            key={index}
                                            type="button"
                                            width="fluid"
                                            aria-pressed={choice === index}
                                            onClick={() => setChoice(index)}
                                        >
                                            {letter(index)}) {option}
                                        </Button>
                                    );
                                })}
                            </div>
                            <PrimaryButton type="button" width="fluid" disabled={choice === null || sending} onClick={handleSubmit}>
                                {sending ? 'Sender …' : 'Send svar'}
                            </PrimaryButton>
                        </>
                    )}

                    {message && <SmallAlertBox variant="negative" style={{ marginTop: '1rem' }}>{message}</SmallAlertBox>}
                </section>
            )}
        </div>
    );
}

export default QuizBody;
