import { useEffect, useMemo, useRef, useState } from 'react';
import { TextField } from '@entur/form';
import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@entur/tab';

import AdventResults from './AdventResults';
import SaveBar from './screen/SaveBar';
import ScreenEditor from './screen/ScreenEditor';
import { FIELDS, NAME_MAX_LENGTH, PLACE_NAME_MAX_LENGTH, findElement } from '../boards/boardConfig';
import { adventKeysFrom, configFrom, draftFrom, updateElement } from '../boards/boardDraft';
import { errorsFor, hasErrors, validateBoardInput } from '../boards/boardValidation';
import { saveBoardConfig, saveBoardConfigWithAdventKeys } from '../boards/boardsRepository';
import { adventDate } from '../boards/advent';
import { fetchAdventKeys } from '../quiz/quizRepository';
import { networkNow } from '../time/networkClock';

const TAB_SCREEN = 0;
const TAB_SETTINGS = 3;

/**
 * Oppsettet for én tavle, i fire faner: Skjermen, Meldinger, Tilgang og
 * Innstillinger.
 *
 * Denne komponenten eier draften, og den hører til to av fanene: skjermen og
 * innstillingene (navn og stedsnavn). Fanene skjules i stedet for å avmonteres
 * (`keepMounted`), så det som er skrevet i én fane, ikke går tapt når man går
 * til en annen. Meldinger og tilgang lagres for seg og kommer inn utenfra.
 *
 * Oversettelsen til og fra config, og operasjonene på draften, bor i
 * boardDraft.js — utenfor .jsx, slik at de kan testes.
 */
function BoardConfigForm({ board, userEmail, alertsPanel, accessPanel, deletePanel }) {
    const [draft, setDraft] = useState(() => draftFrom(board, { year: networkNow().getFullYear() }));
    const [tab, setTab] = useState(TAB_SCREEN);
    const [selected, setSelected] = useState(null);
    // Feilene vises fra første lagringsforsøk, og regnes deretter på nytt ved
    // hver endring, så den røde rammen forsvinner når feilen er rettet.
    const [showErrors, setShowErrors] = useState(false);
    const errors = useMemo(() => (showErrors ? validateBoardInput(draft) : {}), [showErrors, draft]);
    // Ulagrede endringer telles, i stedet for å sammenlikne draften med den
    // lagrede: fasitene som flettes inn etter lasting, er ikke en endring, og
    // en endring gjort mens lagringen pågår, er fortsatt ulagret etterpå.
    const [changes, setChanges] = useState(0);
    const [savedChanges, setSavedChanges] = useState(0);
    const [saveError, setSaveError] = useState(null);
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);
    const scrollRequests = useRef(0);
    // Fasitene ligger ikke i tavla, så de hentes for seg. Til de er hentet kan
    // ikke skjemaet lagres: en lagring uten dem ville slettet alle fasitene.
    const hasAdvent = Boolean(findElement(board.screen.middle, 'advent'));
    const [keysStatus, setKeysStatus] = useState(hasAdvent ? 'laster' : 'ok');

    useEffect(() => {
        if (!hasAdvent) {
            return undefined;
        }
        let current = true;
        fetchAdventKeys(board.id)
            .then((keys) => {
                if (!current) return;
                setDraft((existing) => withCorrectAnswers(existing, keys));
                setKeysStatus('ok');
            })
            .catch((error) => {
                console.error('Kunne ikke hente fasitene til julekalenderen', error);
                if (current) setKeysStatus('feil');
            });
        return () => {
            current = false;
        };
    }, [board.id, hasAdvent]);

    /** `updater` får draften slik den er nå og gir den nye. */
    function change(updater) {
        setDraft(updater);
        setChanges((count) => count + 1);
        setSaved(false);
    }

    function update(field, value) {
        change((current) => ({ ...current, [field]: value }));
    }

    /**
     * Viser fram den første feilen: kortet med feil åpnes, eller fanen med
     * navn og stedsnavn. Uten dette stopper lagringen uten at man ser hvorfor.
     */
    function revealFirstError(validationErrors) {
        for (const field of FIELDS) {
            const element = draft.screen[field].find((candidate) => hasErrors(errorsFor(validationErrors, candidate.id)));
            if (element) {
                scrollRequests.current += 1;
                setSelected({ field, id: element.id, scroll: scrollRequests.current });
                setTab(TAB_SCREEN);
                return;
            }
        }
        setTab(validationErrors.name || validationErrors.placeName ? TAB_SETTINGS : TAB_SCREEN);
    }

    async function handleSave() {
        setSaveError(null);

        const validationErrors = validateBoardInput(draft);
        if (hasErrors(validationErrors)) {
            setShowErrors(true);
            revealFirstError(validationErrors);
            return;
        }

        // Endringer gjort mens lagringen pågår, er ikke med i den.
        const savingChanges = changes;
        setSaving(true);
        try {
            if (findElement(draft.screen.middle, 'advent')) {
                await saveBoardConfigWithAdventKeys(configFrom(draft), userEmail, adventKeysFrom(draft, { now: networkNow() }));
            } else {
                await saveBoardConfig(configFrom(draft), userEmail);
            }
            setSavedChanges(savingChanges);
            setSaved(true);
        } catch (error) {
            console.error('Kunne ikke lagre oppsettet', error);
            setSaveError(saveErrorMessage(error));
        } finally {
            setSaving(false);
        }
    }

    // Feil i elementene som ikke har noe felt å stå ved før skjemaene for hver
    // type kommer. De vises samlet i lagringslinja, så lagringen ikke stopper
    // uten forklaring. Visningstiden har sitt eget felt og er ikke med.
    const elementMessages = Object.keys(errors)
        .filter((key) => key.indexOf('.') !== -1 && !/\.schedule$/.test(key))
        .map((key) => errors[key]);

    return (
        <>
            <Tabs index={tab} onChange={setTab}>
                <TabList aria-label="Oppsett for tavla">
                    <Tab>Skjermen</Tab>
                    <Tab>Meldinger</Tab>
                    <Tab>Tilgang</Tab>
                    <Tab>Innstillinger</Tab>
                </TabList>
                <TabPanels keepMounted>
                    <TabPanel>
                        <div className="tab-content">
                            <ScreenEditor
                                draft={draft}
                                errors={errors}
                                selected={selected}
                                onSelect={setSelected}
                                onChange={change}
                                onSurfaceChange={update}
                            />
                            {hasAdvent && <AdventResults boardId={board.id} />}
                        </div>
                    </TabPanel>
                    <TabPanel>
                        <div className="tab-content">{alertsPanel}</div>
                    </TabPanel>
                    <TabPanel>
                        <div className="tab-content">{accessPanel}</div>
                    </TabPanel>
                    <TabPanel>
                        <div className="tab-content">
                            <div style={{ maxWidth: '20rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <TextField
                                    label="Navn"
                                    value={draft.name}
                                    maxLength={NAME_MAX_LENGTH}
                                    onChange={(event) => update('name', event.target.value)}
                                    variant={errors.name ? 'negative' : undefined}
                                    feedback={errors.name ?? 'Vises bare her i admin.'}
                                />
                                <TextField
                                    label="Stedsnavn"
                                    value={draft.placeName}
                                    maxLength={PLACE_NAME_MAX_LENGTH}
                                    onChange={(event) => update('placeName', event.target.value)}
                                    variant={errors.placeName ? 'negative' : undefined}
                                    feedback={errors.placeName ?? `Gir «Velkommen til Entur ${draft.placeName || '…'}»`}
                                />
                            </div>
                            {deletePanel}
                        </div>
                    </TabPanel>
                </TabPanels>
            </Tabs>
            {/* Utenfor fanene, så «Lagre» står der også om man har gått til
                Meldinger med ulagrede endringer i skjermen. */}
            <SaveBar
                dirty={changes !== savedChanges}
                saving={saving}
                saved={saved}
                saveError={saveError}
                keysError={keysStatus === 'feil'}
                canSave={keysStatus === 'ok'}
                messages={elementMessages}
                onSave={handleSave}
            />
        </>
    );
}

/**
 * Permission-denied er det en admin-fane fra før en utrulling får når reglene
 * har strammet seg inn (se `staleSave` i firestore.rules). Det hjelper ikke å
 * prøve igjen; siden må lastes på nytt for å få den nye koden.
 */
function saveErrorMessage(error) {
    if (error && error.code === 'permission-denied') {
        return 'Noen har endret tavla med en nyere versjon av admin. Last siden på nytt før du lagrer.';
    }
    return 'Kunne ikke lagre oppsettet. Prøv igjen.';
}

/**
 * Fletter fasitene fra `adventKeys` inn i lukene til julekalenderen. En fasit
 * fra et annet år enn kalenderens hører ikke til denne kalenderen og hoppes
 * over.
 */
function withCorrectAnswers(draft, keys) {
    const advent = findElement(draft.screen.middle, 'advent');
    if (!advent) {
        return draft;
    }
    const byDate = new Map(keys.map((key) => [key.date, key.correct]));
    return updateElement(draft, 'middle', advent.id, {
        doors: advent.doors.map((door, index) => {
            const date = adventDate(Number(advent.year), index + 1);
            return byDate.has(date) ? { ...door, correct: byDate.get(date) } : door;
        }),
    });
}

export default BoardConfigForm;
