# UX/UI-Redesignplan — PEDIGREE OF PIGEONS

## Bestandsanalyse

- Frontend: statische Single-Page-PWA mit Vanilla HTML, CSS und JavaScript; kein React/Vue/Vite-Build.
- Auslieferung: Cloudflare Pages liefert das Repository-Root-Verzeichnis direkt aus.
- Client-Abhängigkeiten: Supabase JS v2 und QRCode.js über jsDelivr.
- Authentifizierung, Datenzugriff, DOM-Rendering und viele Aktionen sind über globale Funktionen, DOM-IDs und Inline-Handler miteinander gekoppelt. Diese Integrationspunkte bleiben bei der schrittweisen Überarbeitung erhalten.
- Supabase: PostgreSQL 17, 32 öffentliche Tabellen, Row Level Security auf allen 32 Tabellen.

## Datenabhängigkeiten

- Tauben und Elternbeziehungen: pigeons mit owner_id, ring_number, name, sex, hatch_date, breed, father_id, mother_id und photo_path.
- Zuchtpaare: pairings (älteres Modell) und taba_breeding_pairs (aktueller Zuchtbereich). Die zweite Tabelle enthält sowohl cock_id/hen_id als auch male_id/female_id.
- Gelege und Zuchtereignisse: taba_clutches und taba_breeding_events.
- Kalender und Erinnerungen: taba_calendar_events; öffentliche Termine: taba_public_events.
- Gesundheit und Flugleistung: taba_health_records, taba_pigeon_health, taba_flight_records und taba_flight_results. Diese parallelen Modelle werden vor jeder Konsolidierung fachlich und technisch geprüft.
- Gemeinschaft: breeders, breeder_posts, post_comments, conversations, messages und notifications.
- Marktplatz: sales_listings, sales_listing_views und sales.

Keine Datenbankstruktur, RLS-Policy, Edge Function, Authentifizierungslogik, Storage-Bucket oder produktiven Datensätze wurden für Phase 1 verändert.

## Phase 1 — Navigation, Designsystem und Dashboard

Status: im Frontend umgesetzt.

- Fünf Hauptbereiche: Übersicht, Meine Tauben, Stammbäume, Zucht & Gesundheit, Gemeinschaft.
- Sekundäres Menü für Kalender, Benachrichtigungen und Kontakt.
- Nachrichten und Benachrichtigungen sind als Unterbereiche des Gemeinschafts-Workflows zugänglich.
- Kompakter Dashboard-Einstieg mit den zwei primären Aktionen Taube hinzufügen und Stammbaum öffnen.
- Kennzahlen für Taubenbestand, aktive Zuchtpaare, Jungtiere des laufenden Jahres und offene Erinnerungen.
- Dashboard-Bereiche für aktuelle Zuchtaktivitäten, anstehende Termine, Erinnerungen und zuletzt hinzugefügte Tauben.
- Bestehende Marktplatzvorschau bleibt erhalten.
- Gemeinsame Design-Tokens in der gewünschten Waldgrün-, Salbei-, Papier-, Gold- und Textfarbpalette; mobile Hauptnavigation mit fünf Elementen am unteren Bildschirmrand.

## Phase 2 — Meine Tauben

Status: im Frontend umgesetzt; Syntax und Struktur geprüft.

- Responsive Tauben-Profilkarten mit Foto, Ringnummer, Name, Geschlecht, Jahrgang und Rasse.
- Suche und Filter für Ringnummer, Name, Rasse, Geschlecht und Jahrgang; bestehender owner_id-Filter bleibt erhalten.
- Fünfstufiger Assistent: Grunddaten, Eigenschaften, Abstammung, Foto und Zusammenfassung.
- Elternauswahl aus dem vorhandenen Bestand; Vater/Mutter dürfen nicht identisch sein, eine Taube kann nicht ihr eigener Elternteil sein und bekannte Geschlechter werden geprüft.
- Speichern erfolgt weiterhin über den bestehenden addPigeon()-Pfad. Foto-Upload nutzt weiterhin den bestehenden pigeon-photos-Bucket. Bereits vorhandene Elternbeziehungen bleiben erhalten, wenn im Assistenten keine neuen Eltern ausgewählt werden.
- Tabbed Detailprofil mit Übersicht, Abstammung und Nachkommen, Zucht, Gesundheit, Flugleistung und Bildern.
- Gesundheits- und Flugdaten werden aus den bestehenden Tabellen taba_pigeon_health und taba_flight_results gelesen. Die Oberfläche zeigt das vorhandene Einzel-Foto; eine separate Bildergalerie-Tabelle existiert derzeit nicht.
- Keine Datenbank-, RLS-, Edge-Function- oder Storage-Änderung.

## Phase 3 — Stammbäume

1. Bestehenden Baumrenderer, PDF-Export, Teilen und Elternzuordnung vollständig nachvollziehen.
2. Elternkarten, fehlende Elternteile und mobile Darstellung verbessern, ohne father_id/mother_id zu verändern.
3. Zoom, Verschieben und Generationensteuerung erst nach Prüfung von PDF- und Touch-Interaktionen ergänzen.
4. Profil-Deep-Links und Freigaberechte erhalten.

## Phase 4 — Zucht & Gesundheit

1. Vor UI-Änderungen nachvollziehen, welche Funktionen in welche parallelen Zucht-, Gesundheits- und Leistungstabellen schreiben.
2. Unterbereiche und geführte Formulare vereinheitlichen, ohne Datensätze unbemerkt zwischen Modellen zu verschieben.
3. Owner-Filter und RLS-Verhalten aller bestehenden Abfragen prüfen.

## Phase 5 — Gemeinschaft

1. Beiträge, Züchterverzeichnis, Nachrichten und Marktplatz visuell vereinheitlichen.
2. Bildorientierte Angebotskarten ausschließlich mit den Feldern der vorhandenen sicheren Marktplatz-RPC darstellen.
3. Nachrichten, Benachrichtigungsaktionen, Moderation und Verkäuferkontakt erhalten.

## Qualitäts- und Freigabekriterien

- Syntaxprüfung aller Inline-Skripte nach jeder Änderung.
- Navigation und sekundäre Menüpunkte auf Desktop, Tablet und Smartphone prüfen.
- Login/Logout, Tauben-CRUD, Elternzuordnung, Stammbaum/PDF/Teilen, Zuchtpaar, Gesundheits- und Flugdatensatz, Community-Beitrag, Nachrichten, Benachrichtigungen und Marktplatzkontakt mit einem autorisierten Testkonto durchspielen.
- Keine vollständige Ende-zu-Ende-Freigabe behaupten, solange kontogeschützte Abläufe nicht tatsächlich getestet wurden.
- Keine produktiven Test-/Beispieldaten anlegen und keine produktiven Daten während der UI-Phasen löschen.