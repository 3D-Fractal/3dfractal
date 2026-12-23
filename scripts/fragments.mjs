// Shared SVG marks and original privacy and consent copy.
export const icons = {
  "home": "<svg class=\"icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m2 11 10-9 10 9m-18-1v11h6v-6h4v6h6V10\"/></svg>",
  "products": "<svg class=\"icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"2.5\" y=\"2.5\" width=\"7.5\" height=\"7.5\" rx=\"1.5\"/><rect x=\"14\" y=\"2.5\" width=\"7.5\" height=\"7.5\" rx=\"1.5\"/><rect x=\"2.5\" y=\"14\" width=\"7.5\" height=\"7.5\" rx=\"1.5\"/><rect x=\"14\" y=\"14\" width=\"7.5\" height=\"7.5\" rx=\"1.5\"/></svg>",
  "services": "<svg class=\"icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"8.3\" cy=\"12\" r=\"7.1\"/><circle cx=\"15.7\" cy=\"12\" r=\"7.1\"/></svg>",
  "investments": "<svg class=\"icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"2\" y=\"13\" width=\"4.5\" height=\"8\" rx=\"1\"/><rect x=\"9.75\" y=\"8\" width=\"4.5\" height=\"13\" rx=\"1\"/><rect x=\"17.5\" y=\"3\" width=\"4.5\" height=\"18\" rx=\"1\"/></svg>",
  "about": "<svg class=\"icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"9\" cy=\"7\" r=\"4\"/><path d=\"M1.5 21v-2a6 6 0 0 1 6-5h3a6 6 0 0 1 6 5v2zM16 4a3.5 3.5 0 0 1 0 7m3 4a5 5 0 0 1 3 4.5V21h-2\"/></svg>",
  "contact": "<svg class=\"icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"1.5\" y=\"4.2\" width=\"21\" height=\"15.6\" rx=\"2\"/><path d=\"m3 6 9 7 9-7\"/></svg>"
};

export const consent = `<div id="cookieBanner" class="cookie-banner" role="region" aria-labelledby="consent-title">
    <span id="consent-title" class="sr"><span class="lang-no">Cookieinnstillinger</span><span class="lang-sv">Cookieinställningar</span><span class="lang-en">Cookie settings</span></span>
    <div class="cookie-banner-main">
      <div class="cookie-text">
        <p><span class="lang-no">Vi bruker informasjonskapsler for å forstå hvordan siden brukes.</span><span class="lang-sv">Vi använder cookies för att förstå hur webbplatsen används.</span><span class="lang-en">We use cookies to understand how people use this site.</span>
          <a href="privacy.html" data-go="privacy"><span class="lang-no">Les mer</span><span class="lang-sv">Läs mer</span><span class="lang-en">Learn more</span></a>
        </p>
      </div>
      <div class="cookie-actions">
        <button class="cookie-btn cookie-btn--accept" onclick="dfConsent.acceptAll()">
          <span class="lang-no">Godta alle</span><span class="lang-sv">Godkänn alla</span><span class="lang-en">Accept all</span>
        </button>
        <button class="cookie-btn cookie-btn--reject" onclick="dfConsent.rejectAll()">
          <span class="lang-no">Avvis alle</span><span class="lang-sv">Neka alla</span><span class="lang-en">Reject all</span>
        </button>
        <button class="cookie-btn cookie-btn--custom" aria-controls="cookieCustomizePanel" aria-expanded="false" onclick="dfConsent.customize()">
          <span class="lang-no">Tilpass</span><span class="lang-sv">Anpassa</span><span class="lang-en">Customize</span>
        </button>
      </div>
    </div>
    <div id="cookieCustomizePanel" class="cookie-customize-panel" style="display:none;">
      <div class="cookie-toggle-row">
        <div class="cookie-toggle-info" id="necessary-label">
          <strong class="lang-no">Nødvendige</strong><strong class="lang-sv">Nödvändiga</strong><strong class="lang-en">Necessary</strong>
          <span class="lang-no">Kreves for at siden skal fungere. Kan ikke deaktiveres.</span>
          <span class="lang-sv">Krävs för att sidan ska fungera. Kan inte inaktiveras.</span>
          <span class="lang-en">Required for the site to function. Cannot be disabled.</span>
        </div>
        <label class="cookie-toggle"><input type="checkbox" aria-labelledby="necessary-label" checked disabled /><span class="cookie-toggle-slider"></span></label>
      </div>
      <div class="cookie-toggle-row">
        <div class="cookie-toggle-info" id="analytics-label">
          <strong class="lang-no">Analyse (Google Analytics)</strong><strong class="lang-sv">Analys (Google Analytics)</strong><strong class="lang-en">Analytics (Google Analytics)</strong>
          <span class="lang-no">Hjelper oss forstå hvordan siden brukes, anonymt.</span>
          <span class="lang-sv">Hjälper oss förstå hur sidan används, anonymt.</span>
          <span class="lang-en">Helps us understand how the site is used, anonymously.</span>
        </div>
        <label class="cookie-toggle"><input type="checkbox" aria-labelledby="analytics-label" id="consentAnalytics" /><span class="cookie-toggle-slider"></span></label>
      </div>
      <div class="cookie-customize-save">
        <button class="cookie-btn cookie-btn--cancel" onclick="dfConsent.closePreferences()">
          <span class="lang-no">Avbryt</span><span class="lang-sv">Avbryt</span><span class="lang-en">Cancel</span>
        </button>
        <button class="cookie-btn cookie-btn--accept" onclick="dfConsent.saveCustom()">
          <span class="lang-no">Lagre valg</span><span class="lang-sv">Spara val</span><span class="lang-en">Save preferences</span>
        </button>
      </div>
    </div>
  </div>`;

export const policy = `<h1 tabindex="-1" id="privacy-title"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/></svg><span class="lang-no">Personvernerklæring</span><span class="lang-sv">Integritetspolicy</span><span class="lang-en">Privacy policy</span></h1>
    <p class="hero-lead lang-no">Sist oppdatert: mai 2026. Denne erklæringen forklarer hvordan 3D Fractal behandler opplysninger om deg som besøker 3dfractal.no.</p>
    <p class="hero-lead lang-sv">Senast uppdaterad: maj 2026. Denna policy förklarar hur 3D Fractal hanterar uppgifter om dig som besöker 3dfractal.no.</p>
    <p class="hero-lead lang-en">Last updated: May 2026. This policy explains how 3D Fractal processes information about you when you visit 3dfractal.no.</p>
    <div class="priv-content">

      <!-- ── NO ─────────────────────────────────────────────── -->
      <div class="lang-no">
        <h2>1. Behandlingsansvarlig</h2>
        <p>3D Fractal AS er behandlingsansvarlig for personopplysninger som samles inn via dette nettstedet.<br>
        E-post: <a href="mailto:info@3dfractal.no">info@3dfractal.no</a><br>
        Land: Norge</p>

        <h2>2. Informasjonskapsler og lokal lagring</h2>
        <p>Nettleseren husker språket og fargetemaet du velger. Som standard er all sporing deaktivert.</p>

        <div class="table-wrap" tabindex="0">
        <table class="priv-table">
          <thead>
            <tr><th>Navn</th><th>Leverandør</th><th>Formål</th><th>Varighet</th></tr>
          </thead>
          <tbody>
            <tr><td>3df-consent</td><td>3D Fractal</td><td>Lagrer ditt samtykkevalg</td><td>Inntil du sletter det</td></tr>
            <tr><td>3df-lang</td><td>3D Fractal</td><td>Husker valgt språk</td><td>Inntil du sletter det</td></tr>
            <tr><td>3df-theme</td><td>3D Fractal</td><td>Husker lyst eller mørkt tema</td><td>Til du velger enhetens tema eller sletter innstillingen</td></tr>
            <tr><td>_ga, _ga_*</td><td>Google Analytics</td><td>Anonym trafikkanalyse</td><td>2 år</td></tr>
          </tbody>
        </table>
        </div>

        <p>Google Analytics-informasjonskapsler (_ga, _ga_*) plasseres <strong>kun</strong> hvis du godtar analysecookies.</p>

        <h2>3. Hva Google Analytics samler inn</h2>
        <ul>
          <li>Antall besøk og sidevisninger (anonymisert)</li>
          <li>Omtrentlig geografisk plassering (land/by)</li>
          <li>Enhet og nettleser (type, ikke identitet)</li>
          <li>Kildeside (hvilken side du kom fra)</li>
        </ul>
        <p>IP-adresser anonymiseres automatisk. Vi samler ikke inn navn, e-post eller annen direkte identifiserbar informasjon via analyseverktøyet.</p>

        <h2>4. Dine rettigheter under GDPR</h2>
        <ul>
          <li><strong>Rett til innsyn</strong> — du kan be om informasjon om hvilke data vi har om deg</li>
          <li><strong>Rett til sletting</strong> — du kan be om at data om deg slettes</li>
          <li><strong>Rett til å trekke tilbake samtykke</strong> — du kan endre eller trekke tilbake samtykke når som helst</li>
          <li><strong>Rett til å klage</strong> — du kan klage til Datatilsynet (datatilsynet.no)</li>
        </ul>

        <h2>5. Endre samtykke</h2>
        <p>Du kan endre eller trekke tilbake samtykket ditt når som helst:</p>
        <button class="priv-consent-btn" data-settings>
          <svg class="icon icon-layers" viewBox="0 0 24 24" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/></svg>
          Endre samtykkevalg
        </button>

        <h2>6. Kontakt</h2>
        <p>Har du spørsmål om personvern, ta kontakt på <a href="mailto:info@3dfractal.no">info@3dfractal.no</a>.</p>
      </div>

      <!-- ── SV ─────────────────────────────────────────────── -->
      <div class="lang-sv">
        <h2>1. Personuppgiftsansvarig</h2>
        <p>3D Fractal AS är personuppgiftsansvarig för uppgifter som samlas in via denna webbplats.<br>
        E-post: <a href="mailto:info@3dfractal.no">info@3dfractal.no</a><br>
        Land: Norge</p>

        <h2>2. Cookies och lokal lagring</h2>
        <p>Webbläsaren kommer ihåg det språk och färgtema du väljer. Som standard är all spårning inaktiverad.</p>

        <div class="table-wrap" tabindex="0">
        <table class="priv-table">
          <thead>
            <tr><th>Namn</th><th>Leverantör</th><th>Syfte</th><th>Varaktighet</th></tr>
          </thead>
          <tbody>
            <tr><td>3df-consent</td><td>3D Fractal</td><td>Sparar ditt samtycke</td><td>Tills du raderar det</td></tr>
            <tr><td>3df-lang</td><td>3D Fractal</td><td>Kommer ihåg valt språk</td><td>Tills du raderar det</td></tr>
            <tr><td>3df-theme</td><td>3D Fractal</td><td>Kommer ihåg ljust eller mörkt tema</td><td>Tills du väljer enhetens tema eller raderar inställningen</td></tr>
            <tr><td>_ga, _ga_*</td><td>Google Analytics</td><td>Anonym trafikanalys</td><td>2 år</td></tr>
          </tbody>
        </table>
        </div>

        <p>Google Analytics-cookies (_ga, _ga_*) placeras <strong>endast</strong> om du godkänner analyscookies.</p>

        <h2>3. Vad Google Analytics samlar in</h2>
        <ul>
          <li>Antal besök och sidvisningar (anonymiserat)</li>
          <li>Ungefärlig geografisk plats (land/stad)</li>
          <li>Enhet och webbläsare (typ, inte identitet)</li>
          <li>Källsida (vilken sida du kom ifrån)</li>
        </ul>
        <p>IP-adresser anonymiseras automatiskt. Vi samlar inte in namn, e-post eller annan direkt identifierbar information via analysverktyget.</p>

        <h2>4. Dina rättigheter enligt GDPR</h2>
        <ul>
          <li><strong>Rätt till tillgång</strong> — du kan begära information om vilka uppgifter vi har om dig</li>
          <li><strong>Rätt till radering</strong> — du kan begära att uppgifter om dig raderas</li>
          <li><strong>Rätt att återkalla samtycke</strong> — du kan ändra eller återkalla samtycke när som helst</li>
          <li><strong>Rätt att klaga</strong> — du kan klaga till Datatilsynet (datatilsynet.no)</li>
        </ul>

        <h2>5. Ändra samtycke</h2>
        <p>Du kan ändra eller återkalla ditt samtycke när som helst:</p>
        <button class="priv-consent-btn" data-settings>
          <svg class="icon icon-layers" viewBox="0 0 24 24" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/></svg>
          Ändra samtyckesinställningar
        </button>

        <h2>6. Kontakt</h2>
        <p>Har du frågor om integritet, kontakta oss på <a href="mailto:info@3dfractal.no">info@3dfractal.no</a>.</p>
      </div>

      <!-- ── EN ─────────────────────────────────────────────── -->
      <div class="lang-en">
        <h2>1. Data Controller</h2>
        <p>3D Fractal AS is the data controller for personal data collected through this website.<br>
        Email: <a href="mailto:info@3dfractal.no">info@3dfractal.no</a><br>
        Country: Norway</p>
        <h2>2. Cookies and local storage</h2>
        <p>Your browser remembers the language and colour theme you select. By default, all tracking is disabled.</p>

        <div class="table-wrap" tabindex="0">
        <table class="priv-table">
          <thead>
            <tr><th>Name</th><th>Provider</th><th>Purpose</th><th>Duration</th></tr>
          </thead>
          <tbody>
            <tr><td>3df-consent</td><td>3D Fractal</td><td>Stores your consent choice</td><td>Until you delete it</td></tr>
            <tr><td>3df-lang</td><td>3D Fractal</td><td>Remembers selected language</td><td>Until you delete it</td></tr>
            <tr><td>3df-theme</td><td>3D Fractal</td><td>Remembers your choice of light or dark mode</td><td>Until you select the device theme or clear the setting</td></tr>
            <tr><td>_ga, _ga_*</td><td>Google Analytics</td><td>Anonymous traffic analysis</td><td>2 years</td></tr>
          </tbody>
        </table>
        </div>

        <p>Google Analytics cookies (_ga, _ga_*) are placed <strong>only</strong> if you consent to analytics cookies.</p>

        <h2>3. What Google Analytics collects</h2>
        <ul>
          <li>Number of visits and page views (anonymised)</li>
          <li>Approximate geographic location (country/city)</li>
          <li>Device and browser (type, not identity)</li>
          <li>Referring page (which site you came from)</li>
        </ul>
        <p>IP addresses are automatically anonymised. We do not collect names, email addresses or other directly identifiable information through the analytics tool.</p>

        <h2>4. Your rights under GDPR</h2>
        <ul>
          <li><strong>Right of access</strong> — you may request information about what data we hold about you</li>
          <li><strong>Right to erasure</strong> — you may request that data about you is deleted</li>
          <li><strong>Right to withdraw consent</strong> — you may change or withdraw consent at any time</li>
          <li><strong>Right to complain</strong> — you may lodge a complaint with Datatilsynet (datatilsynet.no)</li>
        </ul>

        <h2>5. Change consent</h2>
        <p>You may change or withdraw your consent at any time:</p>
        <button class="priv-consent-btn" data-settings>
          <svg class="icon icon-layers" viewBox="0 0 24 24" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/></svg>
          Change cookie preferences
        </button>

        <h2>6. Contact</h2>
        <p>If you have questions about privacy, contact us at <a href="mailto:info@3dfractal.no">info@3dfractal.no</a>.</p>
      </div>

    </div>`;
