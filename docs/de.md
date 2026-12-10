# SmartTub

Steuern und überwachen Sie Ihre SmartTub-Spas in Gladys: Wassertemperatur, Solltemperatur, Düsen, Beleuchtung, Filtration und Heizung. Der Spa wird über die SmartTub-Cloud erreicht (Internetzugang erforderlich).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **SmartTub** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres SmartTub-Kontos ein (wie in der mobilen SmartTub-App). Das Passwort wird als Geheimnis gespeichert. Mit **Verbindung testen** prüfen Sie die Angaben; im Reiter **Erkennung** werden dann alle Spas des Kontos angeboten, fügen Sie die gewünschten hinzu. Das _Aktualisierungsintervall_ (standardmäßig 120 s, mindestens eine Minute) legt fest, wie oft der Spa gelesen wird.

## Geräte und Funktionen

Jeder Spa wird ein Gladys-Gerät mit:

- Wasser- und Umgebungstemperatur (nur lesen);
- Zieltemperatur (einstellbar von 10 bis 40 °C);
- Anzeigen für Heizung, Filtration und Online-Status (nur lesen);
- einem Schalter pro Düsenpumpe, Gebläse oder Umwälzpumpe (an / aus);
- je Lichtzone einem Schalter und einer Helligkeit (die letzte Farbe bleibt erhalten).

## Szenen und Dashboards

**Auslöser**: _Spa-Fehler_ (Code, Titel und Beschreibung des neuen Fehlers), _Spa offline_, _Spa wieder online_. Jeder kann nach Spa gefiltert werden.

**Aktionen**: _Spa-Temperatur einstellen_, _Heizmodus wählen_ (Spar, Tag, Automatik, Bereit, Ruhe) und _Spa aktualisieren_, das die Wassertemperatur zurückgibt.

**Widget** _Spa-Status_: Wasser- und Zieltemperatur live, Online-Status, Heizung, Filtration, Heizmodus und laufende Düsen, mit Schaltflächen zum Ändern des Heizmodus und zum Aktualisieren. Wählen Sie den Spa in den Widget-Einstellungen.

## Hilfe

Fragen oder Probleme? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-smarttub/issues). Basiert auf der Home-Assistant-Integration [SmartTub](https://www.home-assistant.io/integrations/smarttub/).
