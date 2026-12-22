import { useEffect, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton } from '@entur/button';
import { DataCell, HeaderCell, Table, TableBody, TableHead, TableRow } from '@entur/table';
import { Heading5, Paragraph } from '@entur/typography';

import { drawWinner, scoreParticipants, secureRandomInt } from '../quiz/quizModel';
import { fetchAdventKeys, fetchAnswers } from '../quiz/quizRepository';
import { networkNow } from '../time/networkClock';

/**
 * Julekalenderens resultater: poengliste og trekning.
 *
 * Poengene regnes ut på nytt hver gang fra svar og fasit (`scoreParticipants`),
 * og bare stengte luker teller — dagens åpne luke røper ingenting her.
 *
 * Trekningen gir ett lodd per poeng og bruker `crypto.getRandomValues`. Den
 * lagres ikke: vinneren står til siden lastes på nytt, og kan trekkes på nytt
 * om vinneren ikke er til stede.
 *
 * Vinneren eies derfor ikke her, men av `BoardConfigForm` (`winner` og
 * `onDraw`). Denne komponenten avmonteres når kortet lukkes — et klikk på et
 * annet kort, eller en lagring som åpner kortet med feil — og en vinner som
 * forsvant da, måtte trekkes på nytt foran kollegene. Det ser ut som juks.
 *
 * Resultatene står i skjemaet for julekalenderen, under lukene, og hentes på
 * nytt hver gang skjemaet åpnes. Derfor er det ingen egen ramme her: skjemaet
 * har sin.
 */
function AdventResults({ boardId, winner, onDraw }) {
    const [state, setState] = useState({ status: 'laster' });

    useEffect(() => {
        let current = true;
        Promise.all([fetchAnswers(boardId), fetchAdventKeys(boardId)])
            .then(([answers, keys]) => {
                if (current) setState({ status: 'ok', participants: scoreParticipants(answers, keys, networkNow()) });
            })
            .catch((error) => {
                console.error('Kunne ikke hente resultatene', error);
                if (current) setState({ status: 'feil' });
            });
        return () => {
            current = false;
        };
    }, [boardId]);

    let content;
    if (state.status === 'laster') {
        content = null;
    } else if (state.status === 'feil') {
        // Resultatene hentes på nytt når kortet åpnes. Å laste siden på nytt
        // ville også kastet ulagrede endringer og den trukne vinneren.
        content = (
            <SmallAlertBox variant="negative">
                Kunne ikke hente resultatene. Lukk kortet og åpne det igjen for å prøve på nytt.
            </SmallAlertBox>
        );
    } else if (state.participants.length === 0) {
        content = <Paragraph margin="none">Ingen har svart ennå.</Paragraph>;
    } else {
        const anyPoints = state.participants.some((person) => person.points > 0);
        content = (
            <>
                <div>
                    <PrimaryButton
                        type="button"
                        disabled={!anyPoints}
                        onClick={() => onDraw(drawWinner(state.participants, secureRandomInt))}
                    >
                        Trekk vinner
                    </PrimaryButton>
                </div>
                {winner && (
                    <SmallAlertBox variant="success">
                        Vinneren er {winner.name} ({winner.points} poeng).
                    </SmallAlertBox>
                )}
                <Table>
                    <TableHead>
                        <TableRow>
                            <HeaderCell>Navn</HeaderCell>
                            <HeaderCell>E-post</HeaderCell>
                            <HeaderCell>Svar</HeaderCell>
                            <HeaderCell>Poeng</HeaderCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {state.participants.map((person) => (
                            <TableRow key={person.email}>
                                <DataCell>{person.name}</DataCell>
                                <DataCell>{person.email}</DataCell>
                                <DataCell>{person.answered}</DataCell>
                                <DataCell>{person.points}</DataCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </>
        );
    }

    return (
        <section className="advent-results" aria-labelledby="julekalender-resultater">
            <Heading5 margin="none" id="julekalender-resultater">Resultater</Heading5>
            <Paragraph margin="none">
                Ett poeng per riktig svar på luker som er stengt. I trekningen er hvert poeng ett lodd.
            </Paragraph>
            {content}
        </section>
    );
}

export default AdventResults;
