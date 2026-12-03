# AUX (climatiseurs)

Steuere deine AUX-Klimaanlagen (App **AC Freedom**) über die AUX-Cloud aus Gladys.

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **AUX (climatiseurs)** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Deine Klimaanlagen müssen bereits in der App AC Freedom gekoppelt sein. Dann im Reiter **Konfiguration**:

- **AC-Freedom-E-Mail** und **Passwort**: die Daten deines AC-Freedom-Kontos. Sie bleiben im Container der Integration und gehen nur an die AUX-Cloud.
- **Serverregion**: Europa, USA, China oder Russland, die Region, in der dein Konto angelegt wurde.
- **Aktualisierungsintervall**: wie oft die Geräte aus der Cloud gelesen werden (standardmäßig 120 s, mindestens eine Minute).

Speichern und dann **Verbindung testen** verwenden: Es zeigt, wie viele Klimaanlagen gefunden wurden. Der Verbindungsstatus steht auch oben in der Integration.

## Verwendung

Öffne den Reiter **Entdeckung** und füge deine Klimaanlagen hinzu. Jede erhält: Ein/Aus, Modus (Automatik, Kühlen, Heizen, Entfeuchten, Lüften), Zieltemperatur, Raumtemperatur, Lüfterstufe und vertikales / horizontales Schwenken. Was ein Modell nicht meldet, bleibt einfach leer.

Die Integration liest die Geräte über die Cloud: Eine Änderung per Fernbedienung oder App erscheint bei der nächsten Aktualisierung. Befehle wirken sofort.

## Szenen und Dashboards

**Auslöser**

- **Fehler einer Klimaanlage**: Ein Gerät meldet einen neuen Fehlercode (Variable: Fehlercode).
- **Verbindung einer Klimaanlage geändert**: Ein Gerät geht offline oder wieder online (Variable: online oder nicht).

**Aktionen**

- **Klimaanlage einstellen**: Ein/Aus, Modus und Zieltemperatur in einem Befehl (Ausgabe: Einstellungen angewendet).
- **Klimaanlagen aktualisieren**: Liest sofort alle Geräte (Ausgabe: Anzahl aktualisierter Geräte).

**Widget**

- **Klimaanlagen**: Zustand, Modus und Temperaturen jeder Klimaanlage, mit Aktualisieren-Knopf.

## Gut zu wissen

- AUX veröffentlicht keine offizielle API: Die Integration spricht dasselbe Protokoll wie die App AC Freedom, das AUX ändern kann.
- Es wird nur die AUX-Cloud genutzt, keine lokale Verbindung.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Forum der Gladys-Community](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-aux-climatiseurs/issues).
