# Vistapool

Überwachen und steuern Sie Ihre Vistapool-Poolsteuerungen (Sugar Valley / Hayward) über die Vistapool-Cloud aus Gladys.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Vistapool** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Tab **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres Vistapool-App-Kontos ein. Optional stellen Sie den pH-Bereich (Minimum und Maximum, für den Szenen-Auslöser) und das Aktualisierungsintervall ein (mindestens 60 s, standardmäßig 300 s). Speichern: Die Integration meldet sich an und zeigt ihren Status. Ein falsches Passwort wird dort gemeldet.

## Verwendung

Öffnen Sie **Erkennung**: Jeder Pool des Kontos wird aufgelistet. Jeder Pool ist ein Gerät mit: Wassertemperatur, pH und Redox (wenn die Steuerung das Modul hat), Filtration, Relais 1 bis 4 und Elektrolyse-Boost (Schalter, falls vorhanden). Die Werte werden im gewählten Intervall aus der Cloud gelesen; ein Schalter wirkt über die Cloud auf die Steuerung.

## Szenen und Dashboards

**Auslöser** _pH außerhalb des Bereichs_: wird ausgelöst, wenn der pH eines Pools unter das Minimum oder über das Maximum geht (einmal pro Überschreitung). Variablen: `ph`, `direction` (low/high).

**Aktionen**: _Filtration schalten_ (ein/aus) und _Pool aktualisieren_ (Ausgaben: Temperatur, pH, Redox).

**Widget** _Poolstatus_: Temperatur, pH und Redox live und eine Taste zum Umschalten der Filtration.

## Hilfe

Fragen oder Probleme? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-vistapool/issues). Diese Integration ist nicht mit Vistapool, Sugar Valley oder Hayward verbunden.
