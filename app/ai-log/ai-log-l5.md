## AI Log - Laboratorul 5 (Backend cu Express și MariaDB)

**Tools**

- Antigravity / Gemini

**Conversations**

- Configurarea bazei de date MariaDB 11 în Docker (`docker-compose.yml` și `schema.sql`), construirea backend-ului Node.js + Express + `mysql2` în directorul `app/server`, validarea pe server și codurile de stare HTTP, conectarea interfeței React și a panoului de statistici SQL, implementarea middleware-ului de jurnalizare și a raportului agregat (cu prevenirea SQL Injection prin interogări parametrizate), analiza planului de execuție (`EXPLAIN`) și optimizarea cu index pe 200.006 rânduri, precum și completarea Fișei de laborator nr. 5 cu măsurători reale.

**Key requests**

1. **Infrastructura bazei de date și proiectul de server (Secțiunea 2 & Exercițiul 1)**

- **Asked**: Am cerut configurarea containerului MariaDB 11 cu `docker-compose.yml` și `schema.sql`, inițializarea proiectului Node.js cu module ES (`"type": "module"`), configurarea pool-ului de conexiuni din `.env` (`server/db.js`) și scrierea rutelor `GET /api/destinatii` și `ALL /api/ecou/:id`.
- **Got**: Au fost create toate fișierele de pornire (`server/docker-compose.yml`, `server/schema.sql`, `server/.env`, `server/.gitignore`, `server/package.json`, `server/db.js`, `server/index.js`), cu conversiile `String(d.id)` și `Boolean(d.vizitat)` aplicate centralizat pe server. S-a testat ruta de ecou atât cu `express.json()`, cât și fără acesta (observând dispariția câmpului `body` și eroarea `500` / `TypeError` la `POST /api/destinatii`).

2. **Adăugarea, validarea pe server, modificarea și legarea interfeței (Exercițiile 2 & 3)**

- **Asked**: Am solicitat implementarea rutelor `POST /api/destinatii` (validare strictă + `201`/`400`), `PATCH /api/destinatii/:id` (verificare `affectedRows` + `404`/`200`), montarea rutei de statistici (`server/rute/statistici.js`), actualizarea adresei API din `src/api/destinatii.js` și integrarea panoului de statistici în interfață (`src/api/statistici.js`, `src/components/PanouStatistici.jsx`, `src/App.jsx`).
- **Got**: S-a implementat validarea strictă (respingând inclusiv `oras` gol sau `zile` trimis ca șir `"3"`), s-a corectat bug-ul din `FormularDestinatie.jsx` care trimitea `zile` ca string în loc de `Number(valori.zile)` și s-a testat în browser comportamentul CORS (cu `app.use(cors())` comentat vs activ, comparând pagina, Network, consola, terminalul serverului și `curl`).

3. **Jurnalul de cereri, SQL Injection și ordinea middleware-urilor (Exercițiul 4)**

- **Asked**: Am cerut implementarea middleware-ului `server/jurnal.js` (cu `res.on('finish')`, `req.originalUrl` reținut înainte de `next()` și `try/catch`) și a rutei `GET /api/jurnal/raport` în `server/rute/jurnal.js` cu filtrul `?metoda=`, testarea vulnerabilității prin concatenare SQL și apoi corectarea cu parametri (`?`), precum și rezolvarea lipsei cererilor `OPTIONS` din jurnal.
- **Got**: S-a demonstrat practic pe baza live cum concatenarea `WHERE metoda = '${metoda}'` permite ocolirea filtrului cu `GET' OR '1'='1` (returnând și `OPTIONS`, `PATCH`, `POST`) și produce `500` / `ER_PARSE_ERROR` la `O'Brien`, apoi s-a rescris cu `WHERE metoda = ?`. S-a mutat `app.use(jurnal)` înainte de `app.use(cors())` astfel încât și cererile preflight `OPTIONS` (`204`) să fie înregistrate în tabela `jurnal`.

4. **Planul de execuție (`EXPLAIN`), indexarea pe 200.006 rânduri și Fișa de laborator (Exercițiul 5)**

- **Asked**: Am solicitat implementarea rutei `GET /api/destinatii/caut`, generarea a 200.000 de destinații cu `server/genereaza.js`, efectuarea măsurătorilor `EXPLAIN` și HTTP înainte și după `CREATE INDEX idx_oras ON destinatii (oras)`, analiza concluziilor și completarea Fișei de laborator nr. 5.
- **Got**: Măsurătorile reale au arătat trecerea de la `type=ALL`, `key=NULL`, `rows=200006`, timp HTTP `30.5 ms` la `type=ref`, `key=idx_oras`, `rows=1`, timp HTTP `2.8 ms` (~`11×` mai rapid), în timp ce `GET /api/destinatii` a rămas `15.9 MB` (confirmând necesitatea paginării `LIMIT`/`OFFSET`). S-a verificat empiric și `EXPLAIN` pe `LIKE '%alau%'` (`type=ALL`) vs `LIKE 'Zalau%'` (`type=range`), apoi s-au șters rândurile generate (`DELETE FROM destinatii WHERE id > 6;`) păstrând indexul.

**What I learned / what did not work**

- **Conflict de port `3306` și maparea porturilor în Docker**: La prima pornire a `mariadb-tw`, portul `3306` era ocupat de un alt container existent (`bibliotech-db`), ceea ce a dus la crearea containerului fără port publicat și la `ECONNREFUSED` în Express. Oprirea containerului conflictual și recrearea cu `docker compose up -d --force-recreate` au rezolvat problema.
- **Codificarea UTF-8 la reîncărcarea `schema.sql` din PowerShell**: Transmiterea `schema.sql` prin pipe din PowerShell 5.1 (`Get-Content | docker exec -i`) a corupt diacriticele (`BraÈ™ov`, `RomÃ¢nia`) din cauza codificării implicite Windows-1252. Rularea fișierului direct din interiorul containerului Linux cu `--default-character-set=utf8mb4` (sau din DataGrip, cu `SET NAMES utf8mb4;`) a restaurat diacriticele corect.
- **Tipurile de date din `mysql2` și validarea din formular**: Am văzut direct din `tipuri.js` că `BOOLEAN` vine ca `number` (`0`/`1`), iar `SUM`/`AVG` vin ca `string` (`DECIMAL`), motiv pentru care conversiile explicite pe server sunt esențiale. De asemenea, validarea strictă de pe server a prins imediat trimiterea câmpului `zile` ca string din vechiul `FormularDestinatie.jsx`.
- **Ordinea middleware-urilor și preflight CORS**: `cors()` răspunde singur la cererile `OPTIONS` cu `204` fără să apeleze `next()`, deci middleware-urile de monitorizare (`jurnal`) trebuie înregistrate înaintea lui `cors()`, iar `express.json()` trebuie înregistrat înaintea rutelor pentru ca `req.body` să nu fie `undefined`.
- **Diferența între `rows` și durata totală HTTP + limitele indexului**: Chiar dacă un index B-tree reduce rândurile estimate de ~200.000×, durata HTTP scade de ~11× din cauza costurilor fixe de rețea/Express/JSON (~2–3 ms), iar indexul nu ajută nici la `LIKE '%...%'`, nici la rute fără filtru care trimit tot tabelul (`15.9 MB`).
- **Starea finală**: Toate cele trei componente (containerul `mariadb-tw` pe `:3306`, serverul Express pe `:3000` și aplicația React/Vite pe `:5173`) funcționează integrat cu cele 6 destinații inițiale și indexul `idx_oras` păstrat; build-ul și linter-ul trec fără erori, `.env` este exclus prin `.gitignore`, iar Fișa de laborator nr. 5 a fost completată în `Laborator5_Fisa_Completata.docx`.
