import { logoArea, logoSrc } from './topLogoSize';

/**
 * Entur-logoen øverst i toppfeltet, lik på alle sidene, så den står i ro når
 * karusellen bytter. `compact` må derfor være den samme på alle sidene i feltet.
 */
function TopLogo({ compact, mode }) {
    return (
        // zIndex: i velkomstbildet skal logoen stå foran snøen og skyene.
        <div style={{ position: 'relative', zIndex: 2, height: logoArea(compact), flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src={logoSrc(mode)} alt="Entur" style={{ maxHeight: '50%', maxWidth: '50%' }} />
        </div>
    );
}

export default TopLogo;
