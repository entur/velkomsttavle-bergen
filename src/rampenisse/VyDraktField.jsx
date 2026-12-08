import { Checkbox } from '@entur/form';

import FormSection from '../admin/FormSection';

/**
 * Bryterne for rampenisse-spøkene i admin: Vy-drakta og rampenissen i
 * skjermen. Se README.md her.
 */
function VyDraktField({ draft, update }) {
    return (
        <FormSection
            title="Rampenisse"
            help="Spøker for en dag i desember. Husk å skru av igjen. Vy-drakta vinner toppfeltet hvis begge er på."
        >
            <Checkbox
                checked={draft.vyDrakt === true}
                onChange={(event) => update('vyDrakt', event.target.checked)}
            >
                Vy-drakt (rampenisse)
            </Checkbox>
            <Checkbox
                checked={draft.rampenisseSkjerm === true}
                onChange={(event) => update('rampenisseSkjerm', event.target.checked)}
            >
                Rampenisse i skjermen (animasjon i toppen, resten flimrer)
            </Checkbox>
        </FormSection>
    );
}

export default VyDraktField;
