import { TextField } from '@entur/form';
import { Link, ListItem, Paragraph, UnorderedList } from '@entur/typography';

import { LOOKER_NAME_MAX_LENGTH } from '../../../boards/boardConfig';
import { lookerEmbedUrl } from '../../../looker/lookerUrl';

/**
 * En Looker-side: navn og adresse. Hver side i en rapport er et eget element, så
 * de kan rulle i karusellen og ha hver sin visningstid.
 *
 * Lenken åpner nøyaktig den adressen tavla bygger inn. Er innbygging slått av i
 * rapporten, sier Google det der.
 */
function LookerFields({ element, errors, onChange }) {
    const embedUrl = lookerEmbedUrl(element.url);
    const helpId = `looker-hjelp-${element.id}`;
    return (
        <>
            <TextField
                label="Navn (vises bare her)"
                value={element.name}
                maxLength={LOOKER_NAME_MAX_LENGTH}
                onChange={(event) => onChange({ name: event.target.value })}
                variant={errors.name ? 'negative' : undefined}
                feedback={errors.name}
            />
            <TextField
                label="Adressen til siden i Looker Studio"
                value={element.url}
                aria-describedby={helpId}
                onChange={(event) => onChange({ url: event.target.value })}
                variant={errors.url ? 'negative' : undefined}
                feedback={errors.url}
            />
            <div id={helpId}>
                <Paragraph margin="none">
                    Åpne siden i rapporten og kopier adressen fra nettleseren, eller lim inn
                    innbyggingskoden. Har rapporten flere sider, legger du til én Looker-side for hver.
                </Paragraph>
                <UnorderedList>
                    <ListItem>Slå på innbygging i rapporten: Fil → Bygg inn rapport.</ListItem>
                    <ListItem>
                        Del rapporten med alle som har lenken. Skjermen er ikke logget inn. Adressen er
                        offentlig, så rapporten må ikke inneholde noe som ikke tåler det.
                    </ListItem>
                    <ListItem>
                        Filtre du har valgt i nettleseren, følger ikke med. Siden vises med
                        rapportens egne standardvalg.
                    </ListItem>
                    <ListItem>
                        Midtfeltet er lavere enn en hel skjerm. En side som er 1080 × 880 piksler, passer
                        på en skjerm i høykant. Er siden høyere, vises bare den øverste delen.
                    </ListItem>
                </UnorderedList>
            </div>
            {embedUrl && (
                <Paragraph margin="none">
                    <Link href={embedUrl} target="_blank" rel="noreferrer">
                        Åpne siden slik tavla viser den
                    </Link>
                    {' '}– bruk et privat vindu for å se den uten å være logget inn.
                </Paragraph>
            )}
        </>
    );
}

export default LookerFields;
