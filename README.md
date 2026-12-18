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
   Het maakt niet uit of je de store "Public" of "Private" maakt; de site herkent dat zelf.
7. Controleren: log in, open ⚙️. Bovenaan staat of de opslag werkt. Zie je een ⚠️, dan staat erbij wat er mis is.
   Lukt opslaan niet, dan meldt de site nu ook precies waarom.

Je krijgt een link als `charissa-xxx.vercel.app`. Onder **Settings → Domains** kun je die een mooiere naam geven, bijvoorbeeld `voor-charissa.vercel.app`.

## 3. Bewerken

1. Ga naar `/admin` (bijvoorbeeld `voor-charissa.vercel.app/admin`) en log in.
2. Linksboven verschijnt de beheerbalk:
   - **✏️ Bewerken**: alle teksten krijgen een stippellijn. Klik erop en typ.
   - **💾 Opslaan**: slaat alles op (of druk op Ctrl/Cmd + S). Een roze stip betekent dat er nog iets niet is opgeslagen.
   - **⚙️**: instellingen, muziek uploaden, de aftelklok en een backup.
3. Overal waar foto's kunnen staan zie je een knop **📸 Foto's / video's toevoegen**. Je kunt er meerdere tegelijk kiezen.
4. Elk blok heeft **↑ ↓ ✕** om het te verplaatsen of te verwijderen.
5. **Foto's en video's bijsnijden:** klik op **✂️** op een foto of video. Je kunt dan:
   - slepen om te kiezen wat er in beeld staat;
   - inzoomen met de schuifbalk;
   - een vorm kiezen: vierkant, staand, hoog, liggend, breed of origineel;
   - de grootte kiezen in de collage of filmrol (klein, normaal, groot of breed).
6. **Tekstgrootte:** klik in een tekst. Erboven verschijnt een balkje met **A− / A+**, waarmee je die ene tekst kleiner of groter maakt; **↺** zet hem terug.
7. In de tijdlijn staan tussen de blokken de knoppen **＋ moment hier** en **＋ losse foto's hier**.
   - Een **moment** is een grote herinnering met datum, plek, tekst, foto's, een quote en eventueel een Spotify-link.
   - **Losse foto's** zijn een strook met foto's en video's van de dagen ertussen. Titel en tekst mogen leeg blijven; dan zie je alleen de foto's.
6. In de Wrapped-slides kun je `{dagen}`, `{uren}`, `{momenten}`, `{raves}` en `{fotos}` typen; die worden automatisch ingevuld.
   Raves worden geteld aan de hand van het label "Rave" in de tijdlijn.

Elke keer dat je opslaat, wordt de vorige versie bewaard (op Vercel de laatste 30). Met **⬇ Download backup** heb je ook zelf een kopie.

## 4. Muziek en geluid

Het geluid staat altijd aan; ze kan het niet uitzetten.

- **Achtergrondmuziek:** upload mp3's via ⚙️ → Muziek. Ze beginnen te spelen zodra ze het cadeau openscheurt.
- **Haar favorieten (rave-sectie):** zet Bewerken aan en scroll naar "Energie voor tien". Je kunt er zoveel nummers in zetten als je wilt:
  - **＋ Spotify** (aanrader): plak een link naar een nummer (in Spotify: ⋯ → Delen → Link naar nummer kopiëren). De titel wordt automatisch ingevuld.
    Vul bij **start** in vanaf welk moment het nummer moet beginnen, bijvoorbeeld `1:05` voor de drop. Dat kun je later per nummer aanpassen.
    Let op: Spotify speelt het hele nummer alleen als ze in die browser bij Spotify is ingelogd; anders krijgt ze een fragment van 30 seconden.
  - **Lichtshow op de maat:** druk bij een nummer op **▶ test** en tik daarna minstens 4× mee op de beat met **🥁**. Het tempo en de tel worden opgeslagen, zodat lichten, lasers en golven precies in de maat lopen (ook bij Spotify).
  - **🎧 Mp3's toevoegen**: meerdere tegelijk, ook met een startpunt. Bij mp3's reageren de discobal, lasers, flitsen en equalizer echt op de bas.
  - Geef elk nummer een **genre** (bijv. Techno, Hardcore, K-pop, Bruno Mars). Dan verschijnen er vanzelf filterknoppen, plus een shuffle-knop.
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
- **Filmrol:** een 3D-carrousel met jouw favoriete filmpjes (en eventueel foto's). Voeg ze toe in bewerkmodus met **🎬 Filmpjes toevoegen**. Tikt ze op een filmpje, dan speelt het met geluid.
- **Kraskaart met gummetje:** ze poetst de kaart schoon met een gum om de geheime foto en tekst te zien. Kies de foto in bewerkmodus.
- **Roze rozen (3D):** een boeket dat openbloeit terwijl ze scrolt, met vallende blaadjes. Eén roos per maand samen, plus één voor haar verjaardag.
- **Brief:** ze moet het hartje vasthouden om de envelop te openen.
- **Taart (3D):** alleen echt uitblazen, via de microfoon. Hoe harder en langer ze blaast, hoe meer kaarsjes uitgaan; de vlammetjes buigen mee. Ze moet de microfoon één keer toestaan.

## 5. Tips voor de grote dag

- Zet in ⚙️ **Verrassing op slot** aan. Dan ziet iedereen behalve jij tot 18 december 00:00 alleen een aftelklok.
  Jij ziet als ingelogde gewoon alles.
- Bekijk de site één keer op je telefoon met **Bewerken** uit. Zo ziet zij het ook.
- Foto's van je telefoon zijn vaak groot. Dat is geen probleem, maar met wifi gaat uploaden sneller.
- Voor de taart moet ze de microfoon toestaan. Test dit zelf even op je telefoon (in bewerkmodus staat er ook een testknop zonder blazen, alleen voor jou).

## Localhost met je echte online inhoud

Is je Blob-store gekoppeld zonder token (je ziet bij Environment Variables alleen `BLOB_STORE_ID`)? Dan haal je de sleutels zo naar je computer:

```bash
npm i -g vercel        # eenmalig
vercel login           # eenmalig
vercel link            # kies je Charissa-project (eenmalig)
vercel env pull .env.local
npm run dev
```

Vercel schrijft dan `BLOB_STORE_ID` en een tijdelijke `VERCEL_OIDC_TOKEN` in `.env.local`. Die token is ongeveer 12 uur geldig; daarna doe je `vercel env pull .env.local` opnieuw.
Let op: alles wat je dan op localhost opslaat, staat ook meteen op je echte site.

## Teksten

Alle standaardteksten zijn informeel en simpel geschreven. Heb je al dingen opgeslagen? Teksten die je zelf hebt aangepast blijven gewoon staan. Alleen teksten die je nooit hebt aangeraakt krijgen automatisch de nieuwe versie.

Onderaan de tijdlijn staat "En nog zoveel meer", met losse woordjes eronder. Die woordjes pas je in bewerkmodus aan; zet een komma tussen elk woordje.

## Telefoon

- Geluid op iPhone: de site zet de telefoon bij de eerste tik in "afspeelmodus", zodat de effecten ook hoorbaar zijn als de stil-schakelaar aan staat. Het volume moet wel omhoog staan.
- Foto's worden bij het uploaden verkleind, en op de site in een lichte versie geladen. Foto's die je al hebt geüpload worden op een privé Blob-store ook automatisch lichter geladen.
- 3D-onderdelen laden pas als je in de buurt scrolt, en zware effecten (korrel, vervaging) staan op telefoons uit.

## Technisch

Next.js 15 (App Router), React 19, Tailwind 4, Framer Motion, React Three Fiber + drei, en Vercel Blob voor opslag.
Inloggen gaat met één wachtwoord en een ondertekende httpOnly-cookie.
