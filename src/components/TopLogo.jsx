import { LOGO_AREA, LOGO_HEIGHT, logoSrc } from './topLogoSize';

/**
 * Begge logofilene holdes i minnet. Karusellen lager `<img>` på nytt ved hvert
 * sidebytte, og tavla laster seg aldri på nytt av seg selv. Uten dette måtte
 * fila kunne hentes igjen ved et senere bytte, og ved et nettbrudd sto bare
 * «Entur» som alt-tekst. Med et `Image` i live har nettleseren bildet fra før.
 *
 * Komponenten leser `src` herfra, og det må den: en liste ingen leser, fjerner
 * byggingen, og da rydder nettleseren bort bildene igjen.
 */
const logoImages = new Map(['dark', 'light'].map((mode) => {
    const image = new Image();
    image.src = logoSrc(mode);
    return [logoSrc(mode), image];
}));

/**
 * Entur-logoen øverst i toppfeltet. Den står på de samme pikslene uansett hva
 * feltet viser, så den står i ro både når karusellen bytter og når en
 * visningstid gjør karusellen om til ett velkomstbilde. Derfor kan den ikke få
 * mål utenfra, og den må stå øverst i feltet, uten noe over seg.
 */
function TopLogo({ mode }) {
    return (
        // zIndex: i velkomstbildet skal logoen stå foran snøen og skyene.
        <div style={{ position: 'relative', zIndex: 2, height: LOGO_AREA, flexShrink: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
            <img src={logoImages.get(logoSrc(mode)).src} alt="Entur" style={{ height: LOGO_HEIGHT }} />
        </div>
    );
}

export default TopLogo;
