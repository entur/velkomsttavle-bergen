import { TextField } from '@entur/form';

/**
 * Feltene værmodulen trenger.
 *
 * Egen fil fordi været kan stå både i karusellen og i bunnstripa, og feltene er
 * identiske uansett hvor — det er de samme koordinatene som sendes til
 * api.met.no. Feilnøklene har `weather`-prefikset de hadde før været ble et
 * element.
 */
function WeatherFields({ element, errors, onChange }) {
    return (
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 12rem' }}>
                <TextField
                    label="Sted"
                    value={element.name}
                    onChange={(event) => onChange({ name: event.target.value })}
                    variant={errors.weatherName ? 'negative' : undefined}
                    feedback={errors.weatherName}
                />
            </div>
            <div style={{ flex: '1 1 10rem' }}>
                <TextField
                    label="Breddegrad"
                    value={element.lat}
                    onChange={(event) => onChange({ lat: event.target.value })}
                    variant={errors.weatherLat ? 'negative' : undefined}
                    feedback={errors.weatherLat}
                />
            </div>
            <div style={{ flex: '1 1 10rem' }}>
                <TextField
                    label="Lengdegrad"
                    value={element.lng}
                    onChange={(event) => onChange({ lng: event.target.value })}
                    variant={errors.weatherLng ? 'negative' : undefined}
                    feedback={errors.weatherLng}
                />
            </div>
        </div>
    );
}

export default WeatherFields;
