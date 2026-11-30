import { useEffect, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton } from '@entur/button';
import { DataCell, HeaderCell, Table, TableBody, TableHead, TableRow } from '@entur/table';
import { Paragraph } from '@entur/typography';

import FormSection from './FormSection';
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
 * lagres ikke: vinneren står her til siden lastes på nytt, og kan trekkes på
 * nytt om vinneren ikke er til stede.
 */
function AdventResults({ boardId }) {
    const [state, setState] = useState({ status: 'laster' });
    const [winner, setWinner] = useState(null);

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
        content = <SmallAlertBox variant="negative">Kunne ikke hente resultatene. Last siden på nytt.</SmallAlertBox>;
    } else if (state.participants.length === 0) {
        content = <Paragraph>Ingen har svart ennå.</Paragraph>;
    } else {
        const anyPoints = state.participants.some((person) => person.points > 0);
        content = (
            <>
                <div>
                    <PrimaryButton
                        type="button"
                        disabled={!anyPoints}
                        onClick={() => setWinner(drawWinner(state.participants, secureRandomInt))}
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
        <FormSection
            title="Julekalender — resultater"
            help="Ett poeng per riktig svar på luker som er stengt. I trekningen er hvert poeng ett lodd."
        >
            {content}
        </FormSection>
    );
}

export default AdventResults;
