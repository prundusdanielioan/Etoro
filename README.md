# Etoro - Calculator Profit Lunar

Aplicatie web pentru gestionarea și calculul profitului lunar din tranzacțiile Etoro.

## Funcționalități

- ✅ Adăugare intrări lunare (suma început, suma sfârșit)
- ✅ Calcul automat al profitului lunar
- ✅ Vizualizare istoric intrări
- ✅ Statistici totale (profit total, sume totale)
- ✅ Export date în Excel
- ✅ Interfață modernă și responsive

## Tehnologii

- **Backend**: Node.js + Express
- **Database**: SQLite
- **Frontend**: React (CDN)
- **UI**: CSS modern cu gradient design

## Instalare

1. Instalează dependențele:
```bash
npm install
```

2. Pornește serverul:
```bash
npm start
```

3. Deschide browserul la:
```
http://localhost:3001
```

## Utilizare

1. Completează formularul cu:
   - Luna și anul
   - Suma început (suma de la începutul lunii)
   - Suma sfârșit (suma de la sfârșitul lunii)

2. Profitul se calculează automat: **Suma Sfârșit - Suma Început**

3. Poți șterge intrări existente sau exporta toate datele în Excel

## Structura bazei de date

Tabela `entries` conține:
- `id`: ID unic
- `month`: Luna (1-12)
- `year`: Anul
- `suma_inceput`: Suma de la începutul lunii
- `suma_sfarsit`: Suma de la sfârșitul lunii
- `profit`: Profit calculat automat
- `created_at`: Data creării

Baza de date se creează automat la prima rulare (`etoro.db`).

## Note

- Datele sunt salvate local în SQLite
- Dacă există un fișier `Etoro.xlsx` în directorul root, va fi încercată importarea datelor la prima rulare
- Aplicația nu are securitate implementată (potrivit cererii)
