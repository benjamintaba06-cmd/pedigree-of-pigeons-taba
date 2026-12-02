# Pedigree of Pigeons by TABA

Digitale Taubenkartei, Abstammungen und Zuchtverwaltung für die TABA-Züchtergemeinschaft.

**Produktiv:** https://pedigree-of-pigeons.com  
**GitHub:** https://github.com/benjamintaba06-cmd/pedigree-of-pigeons-taba  
**Produktiv-Branch:** `main`

## Architektur auf einen Blick

```text
Browser / PWA
    |
    |  Statische Anwendung (index.html)
    v
Cloudflare Pages
    |  pedigree-of-pigeons.com
    |
    +------ Supabase Auth
    +------ Supabase Data API / PostgreSQL
    +------ Supabase Edge Functions
                  |
                  +-- taba-register
                  +-- taba-invite-with-code
                  +-- taba-admin
                  +-- taba-send-push
```

### Zuständigkeiten

| Dienst | Aufgabe |
| --- | --- |
| GitHub | Quellcode, Änderungen und Versionshistorie |
| Cloudflare Pages | Auslieferung der Website und Domain |
| Supabase Auth | Anmeldung, Registrierung und Benutzeridentität |
| Supabase PostgreSQL | Tauben-, Abstammungs-, Zucht-, Community- und Verwaltungsdaten |
| Supabase Edge Functions | Serverseitige Registrierungs-, Admin-, Einladungs- und Push-Abläufe |

## Frontend und Veröffentlichung

Das Frontend ist derzeit eine statische, einzelne HTML-Anwendung. Es gibt aktuell keinen Build-Schritt mit npm/Vite o. Ä.

Wichtige Dateien:

- `index.html` – Anwendung und Oberfläche
- `manifest.webmanifest` – PWA-Metadaten
- `sw.js` – Service Worker, App-Shell-Cache und Push-Benachrichtigungen
- `icons/icon.svg` – App-Symbol

Cloudflare Pages ist mit diesem Repository verbunden:

- Projekt: `pedigree-of-pigeons-taba`
- Produktionsbranch: `main`
- Build-Befehl: `exit 0`
- Ausgabeordner: Repository-Wurzel (`.`)
- Domain: `pedigree-of-pigeons.com`
- Preview-Deployments: für Branches aktiviert

Der Build-Befehl ist für die aktuelle statische Website ein No-op. Nicht auf `npm run build` umstellen, solange kein entsprechendes Build-System samt Ausgabeordner eingerichtet ist.

Ein Push auf `main` löst ein produktives Pages-Deployment aus. Änderungen an der Oberfläche daher klein halten und vor dem Merge prüfen.

## Supabase

- Projekt: `pedigree of pigeons by taba`
- Projekt-Referenz: `zntuhivibdibocuarewa`
- Region: `eu-west-2`
- PostgreSQL: Version 17
- Öffentliche Tabellen: 32
- Tabellen mit aktiviertem RLS: 32 von 32

### Datenbereiche

- **Züchter und Konten:** `breeders`, Einladungen und Abonnements
- **Tauben und Abstammung:** `pigeons`, `pedigree_shares`, `pedigree_requests`
- **Zucht und Aufzucht:** Paarungen, Zuchtpaare, Gelege und Zuchttermine
- **Gesundheit und Leistung:** Gesundheits-, Flug- und Ergebnisdaten
- **Gemeinschaft:** Beiträge, Kommentare, Nachrichten, Unterhaltungen und Kontakte
- **Marktplatz:** Verkaufsanzeigen, Verkäufe und Aufrufstatistiken
- **Betrieb:** Benachrichtigungen, Push-Abonnements, XP und Admin-Aktivitätsprotokoll

RLS ist auf allen 32 öffentlichen Tabellen aktiviert. Bei jeder neuen Tabelle müssen RLS und passende Policies von Anfang an mit eingerichtet und anschließend geprüft werden.

### Edge Functions

Die aktuell produktiven Quellstände wurden aus Supabase abgerufen und unter `supabase/functions/` versioniert. Die Versionsnummern und Quell-Hashes dokumentieren den Abgleich vom 02.12.2026.

| Funktion | Live-Version | JWT-Prüfung | Zusätzliche Absicherung |
| --- | --- | --- |
| `taba-register` | 14 | aus | Erlaubte Origins, Eingabeprüfung und Einladungscode; Registrierung ist bewusst öffentlich erreichbar |
| `taba-invite-with-code` | 9 | an | Supabase-Authentifizierung |
| `taba-admin` | 22 | an | Prüft zusätzlich den Benutzer und die Admin-Rolle im App-Metadata-JWT |
| `taba-send-push` | 8 | aus | Erfordert ein separates `x-taba-cron-secret`-Secret |

Die Service-Role- und sonstigen privaten Schlüssel gehören ausschließlich in serverseitige Supabase-Secrets. Niemals in `index.html`, öffentliche Umgebungsvariablen oder Git-Commits eintragen.

## Datenbankänderungen und Migrationen

Neue Schema- und Berechtigungsänderungen müssen als nachvollziehbare SQL-Migration dokumentiert und nach dem Anwenden geprüft werden.

**Wichtiger Bestandshinweis:** In Supabase sind 31 Migrationseinträge vorhanden. Im GitHub-Repository wurde bisher keine `supabase/config.toml` und keine der älteren Migrationdateien gefunden. Die Historie ist damit noch nicht vollständig reproduzierbar aus Git. Die neueste Wartungsmigration liegt unter `supabase/migrations/`.

Bis die älteren Migrationen und die CLI-Konfiguration sauber abgeglichen sind, bitte nicht blind `supabase db push` ausführen. Erst die bestehende Remote-Historie sichern und mit den lokalen Dateien synchronisieren.

## Aktueller Wartungsstand

### Bereits umgesetzt

- Interne XP-Funktionen gegen direkten Client-Aufruf gesperrt; Datenbanktrigger bleiben funktionsfähig.
- RLS-Policies für eigene Abonnements und XP-Ereignisse auf einmalige Auth-Auswertung optimiert.
- Die beiden Züchterprofil-Lese-Policies in einer Policy mit derselben Sichtbarkeitslogik zusammengeführt.
- Index für `xp_events.user_id` ergänzt.
- Änderungen in der Wartungsmigration dokumentiert.

### Noch zu prüfen

1. Zwölf Supabase-Hinweise zu ausführbaren `SECURITY DEFINER`-Funktionen für angemeldete Benutzer einzeln fachlich prüfen. Einige sind bewusst aufrufbare, abgesicherte RPCs; nicht pauschal sperren.
2. Schutz vor kompromittierten Passwörtern in Supabase Auth aktivieren.
3. Fehlende ältere Migrationen und CLI-Konfiguration aus der vorhandenen Projekt-Historie wiederherstellen.
4. Das große `index.html` schrittweise in Module aufteilen – erst mit Funktionsinventar und Regressionstests, nicht als riskante Komplettumschreibung.
5. Automatische Frontend- und Edge-Function-Regressionstests ergänzen.

## Sicherheits- und Änderungsregeln

- Keine produktiven Daten oder Benutzerkonten bei einer Code-Aufräumaktion löschen.
- Keine Tabellen oder Spalten entfernen, bevor alle Frontend-, RPC-, Trigger- und Edge-Function-Abhängigkeiten geprüft sind.
- RLS für jede öffentliche Tabelle aktiv lassen.
- `SECURITY DEFINER` nur dort einsetzen, wo es fachlich nötig ist; Funktionen mit erhöhten Rechten müssen Eingaben und Berechtigungen selbst prüfen.
- Secrets nur serverseitig speichern.
- Datenbankänderungen versionieren und nach dem Anwenden mit Supabase Advisors/Issues sowie gezielten SQL-Prüfungen kontrollieren.
- Vor Änderungen an Auth, Einladungen, Abonnements, Verkauf und Admin-Funktionen die jeweiligen Abläufe als Regressionstests prüfen.

Stand dieser Übersicht: 02.12.2026.
