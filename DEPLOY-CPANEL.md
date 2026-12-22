# Reborn — GitHub i cPanel AI App Hosting

Za ažuriranje sajta https://www.reborn.prodajazlata.com prvo prati
`START-HERE.txt` ili `CPANEL-SETUP.html`. Sačuvaj postojeću privatnu bazu,
ključ i podešavanja okruženja.

Ovaj direktorijum je koren repozitorijuma: `app.js` i `package.json` treba da
budu odmah vidljivi na GitHubu. Sadrži kompletne izvore i gotove browser/server
fajlove iz verzije 0.7.7. BF4 i BF6 su aktivni; BF1 ostaje work in progress.

## GitHub

Koristi privatni repozitorijum `battlelog-reborn` na svom nalogu. Ne dodaj
`node_modules`, pravi `.env`, SQLite bazu, rezervne kopije ili privatne ključeve.
Priloženi `.gitignore` ih izostavlja. Paket polazi od prazne baze; postojeći
nalozi i poruke sa test sajta nisu preneti.

Za povezivanje preko ChatGPT GitHub dodatka, repozitorijum mora biti odobren
tom dodatku u GitHub podešavanjima. Sama prijava na GitHub nije isto što i
odobren pristup repozitorijumu.

## AI App Hosting sa prikazanog cPanel ekrana

1. U Websites & Apps izaberi domen/poddomen namenjen Rebornu i AI App Hosting.
   Ako domen već ima sajt, deploy će preusmeriti njegove posetioce na Reborn.
2. Izaberi Git repository i kopiraj **SSH clone URL iz svog repozitorijuma**.
   Za privatni repozitorijum prati cPanel korake za SSH ključ. Na GitHub dodaj
   samo javni deo ključa kao deploy key; dovoljan je read-only pristup.
3. Otvori Advanced i proveri sledeća podešavanja:

| Podešavanje | Vrednost |
| --- | --- |
| Node.js | 24.x |
| Run mode | Production |
| Build command | `node --check server/index.mjs` |
| Build output directory / application directory | `.` (koren projekta) |
| Startup command | `node app.js` |
| Startup file, ako interfejs traži fajl | `app.js` |

Paket je već izgrađen. `public/` sadrži browser fajlove, ali aplikaciji je
potreban ceo koren sa Node serverom, SQL migracijama i runtime direktorijumom.
Postojeći `npm run build` služi za ponovno pravljenje aplikacije tokom razvoja;
nije potreban za ovaj deploy. Ako hosting ipak automatski radi taj build,
mora instalirati i devDependencies.

4. Unesi environment promenljive:

```dotenv
NODE_ENV=production
APP_ORIGIN=https://TVOJ-STVARNI-REBORN-DOMEN
HOST=0.0.0.0
TRUST_PROXY=0
```

`APP_ORIGIN` zameni tačnim HTTPS domenom, bez putanje. `HOST=0.0.0.0` omogućava
pristup aplikaciji kroz reverse proxy u kontejneru. Ne podešavaj `PORT`:
AI App Hosting ga određuje. Pravi `.env` ostaje na hostingu, izvan Gita.

5. Pre produkcijske upotrebe proveri sa hostingom koji privatni direktorijum
ostaje sačuvan i dostupan aplikaciji posle redeploya. Ako je dostupan, postavi
`REBORN_DATA_DIR` na njegovu apsolutnu putanju. Podrazumevani `data/` nije
obećanje da hosting čuva stanje kroz zamenu kontejnera ili izvora. Sačuvaj
SQLite bazu i `launcher-private.pem`; ne smeju biti u `public/`.
6. Deploy, zatim proveri status Running, `/api/health`, `/bf4`, `/bf6/servers`,
   registraciju/prijavu i da nalog ostaje dostupan posle restarta. Na /api/health proveri verzije aplikacije i Bridge-a. Pre daljih
   redeploya napravi backup: `node scripts/backup.mjs`.

Za promene environment podešavanja koristi **Redeploy**; običan Restart ih
prema cPanel dokumentaciji ne primenjuje. Za ažuriranje koda pravi normalne
commitove: cPanel Git redeploy očekuje fast-forward istoriju.

## Alternativa bez GitHub veze

Ovaj ZIP ima `app.js` u korenu i može se direktno poslati kroz **Upload a file**.
Ista Node, domain, environment i storage podešavanja važe i za ZIP deploy.

Ako je postojeća Node aplikacija iza LiteSpeed-a, iz njenog Application Root
foldera pokreni `mkdir -p tmp && touch tmp/restart.txt` nakon raspakivanja.
LiteSpeed primenjuje restart naknadno. Passenger API ne potvrđuje aktivaciju.
Proveri javni Go Bridge manifest i preuzimanje instalera prema `START-HERE.txt`.

## Granice ove verzije

Paket nije potvrđen na tvom cPanel serveru. EA OAuth zahteva odobren EA klijent
za domen; podaci EA naloga se ne unose u Reborn. Windows/game joining i trajnost
baze kroz stvarni hosting redeploy zahtevaju proveru na tom okruženju.

## Razvoj

Na razvojnom računaru koristi Node 24, `npm install`, `npm run build`, pa
odgovarajuće testove iz README-a. Commituj izvore zajedno sa novim `server/`,
`public/` i obaveštenjima o licencama. Ne menjaj ranije primenjene SQL migracije.

Dokumentacija:

- https://docs.cpanel.net/cpanel/meridian/websites/deploy-a-website-with-nodejs/
- https://docs.cpanel.net/cpanel/meridian/websites/manage-a-nodejs-app/
- https://docs.cpanel.net/release-notes/ai-app-hosting-release-notes/
