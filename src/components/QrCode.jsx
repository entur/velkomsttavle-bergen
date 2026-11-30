import { useMemo } from 'react';
import qrcode from 'qrcode-generator';

/** Stille sone rundt koden, i moduler. Standarden krever fire. */
const QUIET_ZONE = 4;

/**
 * QR-kode som SVG, laget i nettleseren — ingen ekstern tjeneste, ingen
 * nettverkskall fra kiosken.
 *
 * Hele koden er én `<path>` med en firkant per mørk modul, på hvit bakgrunn med
 * stille sone. Hvit bakgrunn uansett flate: telefoner leser mørk-på-lyst, og en
 * QR på dyp rød uten hvit kant er det mange kameraer som ikke finner.
 *
 * `shapeRendering="crispEdges"` hindrer at modulene får grå, utflytende kanter
 * når størrelsen ikke går opp i hele piksler.
 */
function QrCode({ value, size }) {
    const { count, path } = useMemo(() => {
        const code = qrcode(0, 'M');
        code.addData(value);
        code.make();
        const modules = code.getModuleCount();
        let d = '';
        for (let row = 0; row < modules; row += 1) {
            for (let col = 0; col < modules; col += 1) {
                if (code.isDark(row, col)) {
                    d += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
                }
            }
        }
        return { count: modules + QUIET_ZONE * 2, path: d };
    }, [value]);

    return (
        <svg
            width={size}
            height={size}
            viewBox={`0 0 ${count} ${count}`}
            shapeRendering="crispEdges"
            role="img"
            aria-label={`QR-kode til ${value}`}
            style={{ display: 'block' }}
        >
            <rect width={count} height={count} fill="#ffffff" />
            <path d={path} fill="#000000" />
        </svg>
    );
}

export default QrCode;
