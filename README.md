# Voor Charissa 💗

Een verjaardagssite voor Charissa's twintigste: een cadeau dat je openmaakt, 3D-hartjes, een eigen "Wrapped", jullie tijdlijn, een rave-machine, quotes, 20 redenen, een brief en een taart om uit te blazen.

Alles is aan te passen op de site zelf, nadat je bent ingelogd.

---

## 1. Lokaal starten (op je eigen computer)

Je hebt [Node.js](https://nodejs.org) 20 of nieuwer nodig.

```bash
npm install
cp .env.example .env.local     # en zet daar je eigen wachtwoord in
npm run dev
```

Open daarna http://localhost:3000.
Lokaal worden je foto's opgeslagen in `data/uploads` en je teksten in `data/content.json`.

## 2. Online zetten met Vercel (gratis)

1. Zet deze map op GitHub (een privé-repo is prima).
2. Ga naar [vercel.com](https://vercel.com), kies **Add New → Project** en importeer de repo.
3. Ga bij **Environment Variables** naar binnen en vul in:
   - `ADMIN_PASSWORD`: je wachtwoord om te kunnen bewerken
   - `AUTH_SECRET`: een lange willekeurige tekst (gewoon wat op je toetsenbord rammen)
4. Klik op **Deploy**.
5. **Belangrijk:** zet daarna opslag aan. Op Vercel kun je niet naar de schijf schrijven, dus foto's en teksten moeten in Vercel Blob:
   open je project → **Storage → Create → Blob** → koppel hem aan het project.
   Vercel zet `BLOB_READ_WRITE_TOKEN` dan zelf voor je klaar.
6. Klik op **Redeploy**, zodat de site de nieuwe opslag gebruikt.

Je krijgt een link als `charissa-xxx.vercel.app`. Onder **Settings → Domains** kun je die een mooiere naam geven, bijvoorbeeld `voor-charissa.vercel.app`.

## 3. Bewerken

1. Ga naar `/admin` (bijvoorbeeld `voor-charissa.vercel.app/admin`) en log in.
2. Linksboven verschijnt de beheerbalk:
   - **✏️ Bewerken**: alle teksten krijgen een stippellijn. Klik erop en typ.
   - **💾 Opslaan**: slaat alles op (of druk op Ctrl/Cmd + S). Een roze stip betekent dat er nog iets niet is opgeslagen.
   - **⚙️**: instellingen, muziek uploaden, de aftelklok en een backup.
3. Overal waar foto's kunnen staan zie je een knop **📸 Foto's / video's toevoegen**. Je kunt er meerdere tegelijk kiezen.
4. Elk blok heeft **↑ ↓ ✕** om het te verplaatsen of te verwijderen.
5. In de tijdlijn staan tussen de blokken de knoppen **＋ moment hier** en **＋ losse foto's hier**.
   - Een **moment** is een grote herinnering met datum, plek, tekst, foto's, een quote en eventueel een Spotify-link.
   - **Losse foto's** zijn een filmrol met foto's en video's van de dagen ertussen.
6. In de Wrapped-slides kun je `{dagen}`, `{uren}`, `{momenten}`, `{raves}` en `{fotos}` typen; die worden automatisch ingevuld.
   Raves worden geteld aan de hand van het label "Rave" in de tijdlijn.

Elke keer dat je opslaat, wordt de vorige versie bewaard (op Vercel de laatste 30). Met **⬇ Download backup** heb je ook zelf een kopie.

## 4. Muziek en geluid

Het geluid staat altijd aan; ze kan het niet uitzetten.

- **Achtergrondmuziek:** upload mp3's via ⚙️ → Muziek. Ze beginnen te spelen zodra ze het cadeau openscheurt.
- **Haar favorieten (rave-sectie):** zet Bewerken aan en scroll naar "Energie voor tien". Je kunt er zoveel nummers in zetten als je wilt:
  - **🎧 Mp3's toevoegen**: meerdere tegelijk. De discobal, lasers, flitsen en equalizer reageren dan echt op de bas.
  - **＋ Spotify**: plak een link naar een nummer (in Spotify: Delen → Link kopiëren). Die speelt af in een Spotify-speler, met een gesimuleerde lichtshow.
  - Geef elk nummer een **genre** (bijv. Techno, Hardcore, K-pop, Bruno Mars). Dan verschijnen er vanzelf filterknoppen, plus een shuffle-knop.
  - Zonder nummers zijn er twee ingebouwde beats (techno en hardcore).
- **Spotify:** plak bij een moment in de tijdlijn een link naar een nummer of playlist. Er verschijnt dan een speler bij dat moment.
- **Geluidseffecten** worden live in de browser gemaakt en zijn allemaal verschillend:
  het scheuren van het papier, de doos die openspringt, een hartslag bij het 3D-hart, een eigen toon per Wrapped-scherm,
  marimba-noten bij de tijdlijn, een camerasluiter bij foto's, kraskaartgeluid, een vliegtuig naar Kos, een airhorn,
  een hartslag die sneller gaat terwijl ze de brief vasthoudt, en bij de taart een feesttoeter, knallers, gejuich en "Happy Birthday" als speeldoos.
  Leuk weetje: de 20 hartjes bij "20 redenen" spelen samen "Happy Birthday" als je ze op volgorde opent.

## Secties waar ze iets voor moet doen

- **Cadeau:** openscheuren aan het lipje.
- **Woord voor woord:** een tekst die oplicht terwijl ze scrolt. Zet \*sterretjes\* om een woord om het roze te maken.
- **Wereldbol:** al scrollend vliegt ze van Groningen naar Kos.
- **Filmrol:** een 3D-carrousel met al jullie foto's, die vanzelf verschijnt zodra er minstens 3 foto's in de tijdlijn staan.
- **Kraskaart met gummetje:** ze poetst de kaart schoon met een gum om de geheime foto en tekst te zien. Kies de foto in bewerkmodus.
- **Roze rozen (3D):** een boeket dat openbloeit terwijl ze scrolt, met vallende blaadjes. Eén roos per maand samen, plus één voor haar verjaardag.
- **Brief:** ze moet het hartje vasthouden om de envelop te openen.
- **Taart (3D):** blazen via de microfoon of op de taart tikken.

## 5. Tips voor de grote dag

- Zet in ⚙️ **Verrassing op slot** aan. Dan ziet iedereen behalve jij tot 18 december 00:00 alleen een aftelklok.
  Jij ziet als ingelogde gewoon alles.
- Bekijk de site één keer op je telefoon met **Bewerken** uit. Zo ziet zij het ook.
- Foto's van je telefoon zijn vaak groot. Dat is geen probleem, maar met wifi gaat uploaden sneller.
- Op iPhone werkt het uitblazen via de microfoon alleen als ze daar toestemming voor geeft. Op de kaarsjes tikken werkt altijd.

## Technisch

Next.js 15 (App Router), React 19, Tailwind 4, Framer Motion, React Three Fiber + drei, en Vercel Blob voor opslag.
Inloggen gaat met één wachtwoord en een ondertekende httpOnly-cookie.
