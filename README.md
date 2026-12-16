# J.A.R.V.I.S. Home Dashboard

Niezależna aplikacja webowa 3D dla Home Assistant. Projekt jest rozwijany w tym repozytorium; firmware ESP32-CYD w repozytorium `MarLip1981/Jarvis` pozostaje nietknięty.

## Uruchomienie lokalne

1. Zainstaluj Node.js 20.19+ lub 22.12+.
2. Skopiuj `.env.example` do `.env.local`.
3. Ustaw `VITE_HA_URL` oraz długoterminowy token dostępu Home Assistant.
4. Uruchom `npm install`, następnie `npm run dev`.

Token jest lokalną konfiguracją i nie może trafiać do repozytorium. Nie publikuj tej aplikacji w niezaufanej sieci: token używany przez przeglądarkę ma uprawnienia konta, które go utworzyło.

## Co działa w fundamencie 0.1.0

- aplikacja React/Vite z responsywnym interfejsem J.A.R.V.I.S.;
- klient Home Assistant WebSocket: uwierzytelnienie, pobranie stanów, subskrypcja zmian;
- lista rzeczywistych encji `light.*` i wywoływanie usług włącz/wyłącz;
- lokalna konfiguracja adresu i tokenu bez sekretów w repo.

## Czego jeszcze nie ma

- właściwego modelu 3D domu — nie został narysowany na podstawie samych nazw plików;
- odwzorowania pomieszczeń, wymiarów, okien, drzwi i podjazdu;
- mapowania encji do konkretnych elementów modelu;
- testu połączenia z Twoją instancją Home Assistant.

Model ma odwzorować obecny stan domu, nie przyszły układ po remoncie. Geometria zostanie oparta na zdjęciach i rzutach Planner 5D. Interfejs nie tworzy fikcyjnych encji ani nie udaje sterowania, gdy HA jest offline.

## Build

`npm run build` — kompilacja produkcyjna.