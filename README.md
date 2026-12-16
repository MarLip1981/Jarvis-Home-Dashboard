# J.A.R.V.I.S. Home Dashboard

Niezależna karta Lovelace dla Home Assistant. Projekt jest oddzielony od firmware ESP32-CYD w repozytorium `MarLip1981/Jarvis`; tamtego repozytorium ten projekt nie modyfikuje.

## Instalacja przez HACS

1. Otwórz **HACS** w Home Assistant.
2. Wybierz menu **⋮ → Custom repositories**.
3. Wklej: `https://github.com/MarLip1981/Jarvis-Home-Dashboard`
4. Wybierz kategorię **Dashboard** (w części wersji HACS wyświetlaną jako **Plugin**).
5. Naciśnij **Add**, następnie otwórz nową pozycję w HACS i wybierz **Download**.
6. Odśwież frontend Home Assistant.

Po instalacji dodaj kartę w edytorze dashboardu jako kartę ręczną:

```yaml
type: custom:jarvis-home-dashboard
```

Możesz ograniczyć listę świateł:

```yaml
type: custom:jarvis-home-dashboard
entities:
  - light.salon
  - light.kuchnia
rooms:
  - Cały dom
  - Salon
  - Kuchnia
  - Hol
  - Sypialnia
  - Pokój młodego
  - Ogród
  - Wjazd
```

Karta korzysta z obiektu Home Assistant przekazywanego przez frontend. Nie wymaga tokenu ani adresu HA w plikach projektu. Przełączanie świateł wywołuje natywne usługi HA.

## Budowanie

Wymagany Node.js 20.19+ lub 22.12+.

```bash
npm install
npm run build:card
```

Wynik kompilacji: `dist/jarvis-home-dashboard.js`. Workflow GitHub Actions buduje plik po zmianach w repozytorium i publikuje go w `dist/`, skąd pobiera go HACS.

## Aktualny zakres

- karta Lovelace instalowana jako HACS Dashboard/Plugin;
- pobieranie rzeczywistych encji `light.*` z Home Assistant;
- przełączanie świateł przez usługi Home Assistant;
- wybór sekcji/pomieszczenia w interfejsie.

**Model 3D domu nie jest jeszcze gotowy.** Nie zastępujemy go fikcyjnym rzutem. Geometria ma odwzorować obecny układ na podstawie rzutów Planner 5D i zdjęć, w tym właściwą orientację drzwi wejściowych, bramy i podjazdu.
