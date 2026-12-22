import { LOGO_AREA, LOGO_HEIGHT, logoSrc } from './topLogoSize';

/**
 * Entur-logoen øverst i toppfeltet. Den står på de samme pikslene uansett hva
 * feltet viser, så den står i ro både når karusellen bytter og når en
 * visningstid gjør karusellen om til ett velkomstbilde. Derfor kan den ikke få
 * mål utenfra, og den må stå øverst i feltet, uten noe over seg.
 */
function TopLogo({ mode }) {
    return (
        // zIndex: i velkomstbildet skal logoen stå foran snøen og skyene.
        <div style={{ position: 'relative', zIndex: 2, height: LOGO_AREA, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={logoSrc(mode)} alt="Entur" style={{ height: LOGO_HEIGHT }} />
        </div>
    );
}

export default TopLogo;
