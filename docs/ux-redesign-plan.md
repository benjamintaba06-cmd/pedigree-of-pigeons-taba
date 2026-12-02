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

Status: bestehende Stammbaumlogik analysiert und die Bedienoberfläche erweitert; Syntax geprüft.

- Die vorhandene Datenbeziehung über father_id/mother_id bleibt unverändert.
- Bereits vorhandene Zuordnungsdialoge können bestehende Tauben auswählen oder eine neue Elterntaube direkt anlegen.
- Fehlende Elternteile werden als „Elternteil fehlt“ angezeigt und bleiben direkt anklickbar.
- Die bestehende Generationenauswahl (3–5 Generationen), Karten und SVG-Verbindungslinien bleiben erhalten.
- Ergänzt: Zoomsteuerung, Ziehen der freien Fläche am Desktop, natives Wischen auf Touch-Geräten und einzelne Generationen ein-/ausklappen.
- Verbindungslinien berücksichtigen die gewählte Generationenzahl und aktuell sichtbare Karten.
- PDF-Export blendet die UI-Steuerung aus, stellt für den Export alle Generationen dar und erhält den aktuellen Zoom-/Einklappzustand in der Websiteansicht.
- Keine Datenbank-, RLS-, Edge-Function- oder Storage-Änderung.

## Phase 4 — Zucht & Gesundheit

Status: im Frontend umgesetzt; Syntax und Struktur geprüft.

- Der Bereich ist in fünf klare Unterbereiche gegliedert: Zuchtpaare, Jungtiere, Gesundheitsakte, Flugleistungen und Zuchtkalender.
- Die vorhandenen Eingabe- und Speicherfunktionen bleiben erhalten; die Beschriftungen wurden in klare Aktionen umformuliert.
- Die Leistungsübersicht erscheint im Flugleistungsbereich.
- Die bestehende Tabellenaufteilung und Owner-Filter bleiben erhalten; keine Daten wurden zwischen den historischen Modellen verschoben.
- Keine Datenbank-, RLS-, Edge-Function- oder Storage-Änderung.
## Phase 5 — Gemeinschaft

Status: bestehende Funktionen und Unterbereiche visuell überarbeitet; Syntax geprüft.

- Beiträge, Taubenangebote, Züchterverzeichnis und Nachrichten sind über einen einheitlichen Gemeinschaftsbereich erreichbar.
- Nachrichten und Benachrichtigungen sind als getrennte Unterbereiche des Posteingangs erreichbar.
- Community-Beiträge, Züchterkarten und Marktplatzkarten erhalten ein einheitliches Kartenlayout.
- Marktplatzdaten kommen weiterhin ausschließlich aus der vorhandenen sicheren RPC get_active_sales_market.
- Einschränkung: Die RPC gibt derzeit keine freigegebenen Angebotsfotos oder Foto-URLs zurück. Deshalb zeigt die Oberfläche eine Taubenillustration statt erfundener oder aus privaten Speicherpfaden abgeleiteter Bilder. Eine echte Angebotsgalerie benötigt zuerst ein explizites Freigabekonzept und eine Backend-Prüfung.
## Qualitäts- und Freigabekriterien

- Syntaxprüfung aller Inline-Skripte nach jeder Änderung.
- Navigation und sekundäre Menüpunkte auf Desktop, Tablet und Smartphone prüfen.
- Login/Logout, Tauben-CRUD, Elternzuordnung, Stammbaum/PDF/Teilen, Zuchtpaar, Gesundheits- und Flugdatensatz, Community-Beitrag, Nachrichten, Benachrichtigungen und Marktplatzkontakt mit einem autorisierten Testkonto durchspielen.
- Keine vollständige Ende-zu-Ende-Freigabe behaupten, solange kontogeschützte Abläufe nicht tatsächlich getestet wurden.
- Keine produktiven Test-/Beispieldaten anlegen und keine produktiven Daten während der UI-Phasen löschen.