# Dom 3D – Home Assistant

Niezależna karta Lovelace przedstawiająca dom jako otwarty model 3D. Projekt nie jest częścią firmware ESP32-CYD.

## Instalacja przez HACS

1. Otwórz **HACS** w Home Assistant.
2. Wybierz **Custom repositories**.
3. Dodaj repozytorium: `https://github.com/MarLip1981/Jarvis-Home-Dashboard`
4. Wybierz kategorię **Dashboard** (w części wersji HACS: **Plugin**).
5. Zainstaluj lub zaktualizuj pozycję **Dom 3D Home Dashboard**.
6. Odśwież frontend Home Assistant.

Typ karty Lovelace został zachowany dla zgodności z istniejącą konfiguracją:

```yaml
type: custom:jarvis-home-dashboard
```

## Konfiguracja

Można ograniczyć listę świateł i przypisać dodatkowe lampy widoczne w modelu do encji Home Assistant:

```yaml
type: custom:jarvis-home-dashboard
title: Dom
device_objects:
  bedroom-lamp: light.twoja_encja_lampy_sypialni
  living-room-lamp: light.twoja_encja_lampy_salon
entities:
  - light.mlody_lampka_nocna
  - light.podworko_oswietlenie_zewnetrzne_oswietlenie
```

Domyślnie przypisane są:
- `boy-bedside` → `light.mlody_lampka_nocna`
- `yard-main` → `light.podworko_oswietlenie_zewnetrzne_oswietlenie`

Pozostałe punkty świetlne można przypisać przez `device_objects`. Aby lista urządzeń po wybraniu pokoju zawierała wyłącznie jego encje, przypisz je w `room_entities`. Kluczami są identyfikatory pomieszczeń z modelu (np. `salon`, `pokoj-mlodego`, `sypialnia`, `kuchnia`, `lazienka`, `spizarnia`, `hol`), a wartościami listy identyfikatorów encji:

```yaml
room_entities:
  pokoj-mlodego:
    - light.mlody_lampka_nocna
```

Lampka młodego jest przypisana domyślnie również bez tej sekcji. Pozostałe pokoje bez skonfigurowanej mapy celowo nie pokazują cudzych urządzeń. Widok **Cały dom** nadal pokazuje wszystkie encje uwzględnione w filtrze `entities`. Karta korzysta z obiektu Home Assistant przekazywanego przez frontend i wywołuje natywne usługi `light.turn_on` / `light.turn_off`.

## Funkcje modelu

- odkryty model domu bez dachu, z osobnymi kondygnacjami;
- obracanie, przesuwanie i przybliżanie;
- wybór pomieszczeń przez kliknięcie podłogi;
- przełączanie parteru i piętra;
- ściany zewnętrzne z teksturą cegły, podłogi drewniane i płytki;
- okna, drzwi, wyposażenie, taras, ogród, podjazd i brama;
- klikalne punkty świetlne powiązane z encjami HA;
- lista encji `light.*` jako dodatkowy sposób sterowania.

Geometria jest rekonstrukcją na podstawie rzutów Planner 5D i zdjęć. To szczegółowy model roboczy, który nadal wymaga wizualnego sprawdzenia w Home Assistant i ewentualnego dostrojenia wymiarów oraz wyposażenia. Obecny salon i pokój młodego pozostają oddzielnymi pomieszczeniami.

## Budowanie

Wymagany Node.js 20.19+ lub 22.12+.

```bash
npm install
npx tsc -b
npm run build:card
```

Wynik: `jarvis-home-dashboard.js` w katalogu głównym repozytorium oraz kopia w `dist/`. GitHub Actions wykonuje kontrolę TypeScript i buduje plik po zmianach.
