import { useEffect, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton } from '@entur/button';
import { Heading1, Paragraph } from '@entur/typography';

import { signIn, subscribeToUser } from '../admin/adminAuth';
import { signInMessage } from '../admin/signInMessage';
import { fetchBoard } from '../boards/boardsRepository';
import { networkNow, startClockSync } from '../time/networkClock';
import QuizBody from './QuizBody';
import { quizStatus } from './quizModel';

/**
 * Svarsiden til julekalender-quizen, `/q/<tavle>`. QR-koden på skjermen peker hit.
 *
 * Dette er bare porten: innlogging med Entur-konto og henting av tavla. Selve
 * skjemaet er `QuizBody`, som kan monteres med en ferdig bruker — det er slik
 * det verifiseres lokalt, siden popup-innlogging ikke virker i nettleserverktøyet.
 *
 * Samme innlogging som admin (popup, `hd: entur.org`). Se kommentaren i
 * adminAuth.js om hvorfor det ikke er redirect.
 */
function QuizPage({ boardId }) {
    const [user, setUser] = useState(undefined);
    const [board, setBoard] = useState({ status: 'laster' });
    const [error, setError] = useState(null);
    const [now, setNow] = useState(() => networkNow());

    // Klokka på telefonen kan gå feil, og luka bytter ved midnatt.
    useEffect(() => startClockSync(), []);
    useEffect(() => {
        const id = setInterval(() => setNow(networkNow()), 30 * 1000);
        return () => clearInterval(id);
    }, []);

    useEffect(() => subscribeToUser(setUser), []);

    useEffect(() => {
        let current = true;
        fetchBoard(boardId)
            .then((found) => {
                if (current) setBoard(found ? { status: 'ok', config: found } : { status: 'mangler' });
            })
            .catch((fetchError) => {
                console.error('Kunne ikke hente tavla', fetchError);
                if (current) setBoard({ status: 'feil' });
            });
        return () => {
            current = false;
        };
    }, [boardId]);

    async function handleSignIn() {
        setError(null);
        try {
            await signIn();
        } catch (signInError) {
            console.error('Innlogging feilet', signInError);
            setError(signInMessage(signInError));
        }
    }

    let content;
    if (board.status === 'laster' || user === undefined) {
        content = null;
    } else if (board.status !== 'ok') {
        content = <Paragraph>Fant ikke julekalenderen. Skann QR-koden på nytt.</Paragraph>;
    } else if (!user) {
        content = (
            <>
                <Paragraph>Logg inn med Entur-kontoen din for å svare på dagens luke.</Paragraph>
                <PrimaryButton onClick={handleSignIn}>Logg inn med Entur-konto</PrimaryButton>
                {error && <SmallAlertBox variant="negative" style={{ marginTop: '1rem' }}>{error}</SmallAlertBox>}
            </>
        );
    } else {
        // Nøkkelen er dagens luke: ved midnatt monteres skjemaet på nytt, så et
        // valg eller en feilmelding fra gårsdagens luke ikke blir stående
        // under dagens spørsmål.
        const status = quizStatus(board.config, now);
        content = <QuizBody key={status.date ?? status.kind} board={board.config} user={user} now={now} />;
    }

    return (
        <main style={{ maxWidth: '32rem', margin: '0 auto', padding: '1.5rem 1rem 3rem', boxSizing: 'border-box' }}>
            <Heading1 margin="bottom">Julekalender</Heading1>
            {content}
        </main>
    );
}

export default QuizPage;
