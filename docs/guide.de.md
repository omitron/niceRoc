# niceRoc 0.33.0-beta.2

## Namen und Mehrfachumbenennung

1. **Namen** neben **Hardware** öffnen und die Objektart auswählen. Die Liste zeigt die sichtbaren Objekte der aktiven Ebene von oben nach unten, innerhalb einer Zeile von links nach rechts.
2. Auf **Alt** oder **Neu** klicken. Der Plan zentriert das Objekt und markiert es orange. Mit Tab zum nächsten Eingabefeld springen.
3. Die Spalte **Vorschlag** wird automatisch berechnet. Mit dem Pfeil den Vorschlag einer Zeile nach **Neu** kopieren oder das Feld direkt bearbeiten. **Unveränderte füllen** übernimmt Vorschläge für alle Zeilen, in denen **Neu** noch **Alt** entspricht. Bei genau zwei Blöcken pro Rasterzeile kann die A/B-Option beide unter einer Gleisnummer zusammenfassen. Die Zuordnung nach Position vor dem Übernehmen prüfen. **Zurücksetzen** verwirft die Vorschläge und Eingaben der Liste.
4. **Übernehmen** ändert die angezeigte Liste in einem Schritt. Auch ein Tausch zweier Kennungen ist möglich. Der Editor prüft auf Konflikte über alle Ebenen hinweg und aktualisiert bekannte Verweise wie Blockzuordnungen, Melderereignisse, Weichenbefehle, Fahrstraßen und Hardwarezuordnungen. Erkannte unklare Verweise blockieren die Änderung. Externe Skripte und Freitext bitte separat prüfen. Mit ⌘Z oder Strg+Z die gesamte Änderung rückgängig machen.

Unter **Namen → Namenskonventionen** Bereich und Muster einstellen. Die automatische Vergabe ist anfangs ausgeschaltet. Beim Anlegen von Makros dient der Bereich als änderbares Präfix. Beispiel für zwei Abschnitte auf Gleis 1 mit Bereich SB1 und den Standardmustern sind `SB1-01-A` und `SB1-01-B`. Der erste Melder heißt dann `SB1-01-A-RM01`. Ohne Blockzuordnung wird der Bereich als Ersatz verwendet. Bei Signalvorschlägen leitet der Editor P/M aus der Ausrichtung ab. Die Seite vor dem Übernehmen prüfen.

Regeln im Projektformat `.niceroc` sichern. Die Rocrail-XML enthält nur die vergebenen Kennungen und Verweise. Offene Eingaben vor dem Neuladen übernehmen.

## Datenschutz im Online-Editor

Nur die Version unter `https://omitron.github.io/niceRoc/` zählt Seitenaufrufe mit [GoatCounter](https://www.goatcounter.com/help/privacy). Beim Laden übermittelt sie einen festen Seitennamen und ggf. den Hostnamen der verweisenden Website. GoatCounter verarbeitet IP-Adresse und Browserdaten, um Besuche zu schätzen und Statistiken zu Region, Browser und Betriebssystem zu erstellen. Der Zähler verwendet keine Cookies und erhält keine Pläne, Dateinamen, Einstellungen oder URL-Parameter.

Unter **Datenschutz** in der Fußzeile lässt sich die Zählung für künftige Aufrufe in diesem Browser abschalten. Für die Statistik speichert der Editor nur diese Deaktivierung lokal. Auch Do Not Track und Global Privacy Control verhindern die Zählung. Heruntergeladene und lokal bereitgestellte Versionen senden keine Statistik.

## Wechsel zur Beta

In der bisherigen Version das Projekt als `.niceroc` und die Bibliothek separat exportieren. Den alten Ordner und die Sicherungen behalten. Lokale Entwürfe, Verlauf und Sicherungen können vom Dateipfad abhängen.

Das ZIP in einen neuen Ordner entpacken und `index.html` öffnen. Das Projekt laden und bei Bedarf die Bibliothek importieren. Die Versionsnummer unten öffnet die Kurzanleitung und den Lizenztext. Auf kleinen Bildschirmen lassen sich die Werkzeugleisten seitlich verschieben. Bei aktiver RocWeb-Verbindung zeigt die Fußzeile „Monitor aktiv“.

Bitte nur mit Kopien und einer virtuellen Testanlage arbeiten. Für Fehlermeldungen Version, Browser, Gerät, Schritte und das erwartete Ergebnis angeben. Keine privaten Gleispläne oder Netzwerkdaten mitsenden.

Lokaler Gleisplaneditor für Rocrail. Im Projektordner [index.html](../index.html) direkt im Browser öffnen. Keine Installation oder Build-Schritte.

## Sprache und Projekte

Oben rechts mit **DE** und **EN** wechseln. Der Browser merkt sich die Sprache. Eigene Ebenennamen, IDs, Texte und der Bearbeitungsverlauf bleiben erhalten.

- **Projekt exportieren** lädt eine `.niceroc`-Datei mit allen Ebenen, aktueller Ebene, Modulen und Zuordnungen herunter. Über **Öffnen** auf einem anderen Gerät laden. Die Datei unverändert lassen. Neu gepackte ZIP-Dateien werden abgewiesen.
- **Speichern**, Cmd/Strg+S und **XML exportieren** bleiben für Rocrail-XML zuständig. Die Hardwareplanung ist nur im Projekt enthalten. Ein Punkt bei „Projekt exportieren“ weist auf Änderungen an der Hardware hin. Er kann nach dem Download bleiben, da der Browser die Speicherung nicht bestätigt. Datei prüfen, bevor der Plan geschlossen wird.
- Der lokale Entwurf und eigene Stände enthalten auch die Hardwareplanung. Verlauf, Sprache und Ansicht werden nicht in die Projektdatei übernommen.

## Hardware und Blockvorlage

1. Optional unter **Hardware** ein Modul mit eindeutigem Namen und 1 bis 4096 Kanälen anlegen. Eingänge sind für Melder vorgesehen, Ausgänge für Weichen und Signale. Pro Kanal und Element ist eine Zuordnung möglich. Vor dem Löschen eines belegten Moduls oder Elements zuerst die Zuordnung trennen.
2. **+ Blockvorlage** neben den Ebenen wählen oder in „Auswahl“ ein leeres Feld antippen und dort **Blockvorlage** wählen.
3. ID-Präfix, physische Blocklänge im Längenmaß des Plans und unabhängige Darstellungsbreite von 7 bis 64 Feldern einstellen. Für Einfahrt, Hauptabschnitt und Ausfahrt jeweils einen Melder aktivieren oder deaktivieren. Bei Auswahl eines Eingangsmoduls zeigt die Vorschau die nächsten freien Kanäle.
4. **Vorschau platzieren**, ziehen oder das Ziel antippen. Drehen und Spiegeln sind möglich. Rot bedeutet, dass die Fläche blockiert ist. Mit ✓ alle Teile und Kanalzuordnungen in einem Schritt übernehmen, mit × abbrechen.
5. Für weitere Gleise erneut die Vorlage aufrufen. Die Eingaben bleiben während der Sitzung erhalten. Jede Platzierung erhält eigene IDs und kann unabhängig bearbeitet werden. Melder und Gleise verweisen auf die Block-ID. Rocrail-Adressen separat konfigurieren. Eine Kanalzuordnung allein ändert keine Adressen.

### Abschnitte und Adressen

Bei einer Blocklänge von 240 die Grenzen verschieben oder **30 / 180 / 30** eingeben. Pfeiltasten verschieben die gewählte Grenze um eine Einheit, mit Umschalttaste um zehn. Eine Änderung der Gesamtlänge oder Melderzahl verteilt die Länge erneut gleichmäßig. Zusätzliche mittlere Melder ermöglichen bis zu zwölf Abschnitte. Bei insgesamt 20 Einheiten Reserve bleiben 220 für den Zug. Für beide Fahrtrichtungen lassen sich die Haltepunkte und z. B. ein Bremsweg von 60 anzeigen. Diese Werte dienen der Planung. Im XML bleibt die Blocklänge 240.

Für jeden Melder lassen sich Modul und Kanal einzeln wählen. Vorlagen übernehmen die Maße, die Verdrahtung erfolgt je Platzierung. Unter **Hardware** das Modul auswählen und die Kanalübersicht prüfen. Startadresse eingeben und die Vorschläge kontrollieren. Erst die Übernahme schreibt die Adressen ins lokale XML. Sie lässt sich in einem Schritt rückgängig machen. Vorhandene Adressen bleiben erhalten. Bei Ausgängen wird nur das erste Adress- und Portpaar ergänzt. Weitere Antriebe und Signalbilder von Hand prüfen. Maße, Kanalzuordnungen und Adressbereiche im **.niceroc**-Projekt sichern.

### Blockeinstellungen und Melderereignisse

Für die Hilfe kurz mit der Maus über einem Eingabefeld oder seiner Beschriftung verweilen. Beim Antippen oder Fokussieren mit der Tabulatortaste erscheint der Hinweis sofort. Escape blendet zuerst den Hinweis aus und lässt den Dialog offen. „Standard“ zeigt die Rocrail-Vorgabe. Beim Anlegen bleibt das entsprechende XML-Attribut dann frei. Ein ausdrücklich gesetzter Wert lässt sich im Eigenschaftenfenster durch „Standard“ oder Leeren des optionalen Zahlenfeldes zurücksetzen.

Für einen Schattenbahnhof mit Verkehr in beiden Richtungen die beiden äußeren Melder aktivieren und **Melderereignisse → Beide Richtungen** wählen. Bei Ankunft von + löst der Einfahrmelder das Ereignis `enter` aus, der Ausfahrmelder `in`. Von der Minusseite tauschen die Melder ihre Aufgaben. Der mittlere Melder bleibt dem Block zugeordnet. **Nur Blockzuordnung** erzeugt keine Ereignisse und ist für bestehende Vorlagen voreingestellt.

Für einen Halt von 35 Sekunden **Warten → Ja**, **Wartemodus → Fest** und **Wartezeit → 35** einstellen. Die Ereigniszeiten haben dagegen die Einheit Millisekunden. Prozentangaben zur Geschwindigkeit gelten bei der Auswahl „Prozent“. Die Blocklänge ist unabhängig von der Anzahl der Rasterfelder.

In der Gleisharfe zuerst die Blockvorlage wählen. Ein Wechsel lädt deren Einstellungen neu. Änderungen gelten für alle neu erzeugten Blöcke. Einzelne Ausnahmen und Hauptsignale nach dem Platzieren per Doppelklick einstellen. Vorlagen separat als Bibliothek sichern. Ältere Versionen können die neuen Einstellungen beim Import verwerfen.

Eine Gleisharfe besteht aus normalen Blöcken (`bk`). Rocrails spezieller Aufstellblock (`sb`) mit Abschnitten ist ein anderer Objekttyp. Die [Objektreferenz](rocrail-objects.md) erläutert die Unterschiede und die XML-Felder auf Englisch.

## Bibliothek und Gleisharfen

**Bibliothek** in der Ebenenleiste öffnet und schließt die Seitenleiste. Die Titelleiste am gepunkteten Griff mit Maus oder Finger ziehen. Über dem Gleisplan loslassen, um die Bibliothek frei zu platzieren. Zum Andocken den Zeiger an den linken, rechten, oberen oder unteren Rand der Zeichenfläche ziehen. Die türkis markierte Fläche zeigt das Ziel. Esc bricht das Ziehen ab.

Das Symbol neben dem × öffnet das Positionsmenü. Alternativ den Griff mit der Tabulatortaste auswählen und die Bibliothek mit den Pfeiltasten verschieben. Der Browser merkt sich die Position unabhängig vom Gleisplan. Auf schmalen Bildschirmen überlagert die Bibliothek den Plan und schließt sich zur Platzierung.

Unter **Hardware** zeigt jedes Modul die Kanalbelegung an. Das Modul antippen, um Zuordnungen zu bearbeiten.

1. In der **Blockvorlage** die Einstellungen wählen, einen Namen eingeben und **Vorlage sichern** drücken. Das geht auch ohne Platzierung. Bei gleichem Namen ersetzt eine bestätigte neue Version die bisherige Vorlage. Für zusätzliche Varianten einen anderen Namen verwenden.
2. **Gleisharfe erstellen** wählen. Durchfahrt oder Stumpfgleise, 2 bis 12 Gleise, Blockvorlage und ID-Präfix auswählen. Markierte Gleise erhalten zwei Blöcke hintereinander. Bei sechs Gleisen und einem markierten Gleis ergeben sich sieben Blöcke mit insgesamt 21 Meldern, wenn alle drei Melder pro Block aktiv sind.
3. Optional freie Eingänge für Melder und Ausgänge für Weichen in Modulreihenfolge zuweisen. Die vorgeschlagenen Kanäle können vor dem Platzieren geprüft werden. Bei fehlender Kapazität bleibt die Vorschau gesperrt.
4. Die Gleisharfe bei Bedarf als eigene Vorlage sichern. Sie enthält eine Kopie der Blockeinstellungen. Spätere Änderungen an der Blockvorlage ändern weder die gespeicherte Gleisharfe noch vorhandene Platzierungen.
5. Vorschau verschieben, drehen oder spiegeln und mit ✓ übernehmen. Ein Rückgängig-Schritt entfernt die gesamte Platzierung samt Kanalzuordnungen. Die Elemente lassen sich danach einzeln bearbeiten.

Die Bibliothek wird lokal im Browser für alle Pläne gespeichert. Für Sicherung und Austausch in der Bibliothek **Exportieren** und **Importieren** nutzen. Die JSON-Datei enthält die Vorlagen ohne Hardwarebelegung. Beim Import erhalten abweichende Vorlagen gleichen Namens einen Namenszusatz. Die Projektdatei enthält die platzierten Elemente und Zuordnungen.

## Ausprobieren

- Beim ersten Start zeigt der Beispielplan einen synthetischen Schattenbahnhof mit sechs Gleisen. „Neu“ erzeugt einen leeren Plan. Über „Öffnen“ eine UTF-8-Kopie der plan.xml laden.
- Die Reiter unter den Werkzeugen zeigen auch leere Ebenen. Sind die Reiterpositionen (`tabidx`) vollständig, eindeutig und nicht negativ, gilt diese Reihenfolge. Sonst gilt die Reihenfolge im XML. Auf schmalen Bildschirmen seitlich scrollen. Zoom und Ausschnitt bleiben je Ebene erhalten. Bei geänderter Fenstergröße wird der Plan neu eingepasst. „Einpassen“ berücksichtigt auch einzelne abseits liegende Gleise.
- „Gleis / L“ wählen und auf freier Fläche ziehen. Für ein L zuerst waagerecht oder senkrecht losziehen, dann abbiegen. Beim ersten Rasterwechsel zählt die längere Strecke, bei Gleichstand beginnt der Zug waagerecht. Die Vorschau zeigt die Kurve. Alle Felder einschließlich beider Enden müssen frei sein. Ein Zug umfasst maximal 1001 Felder und lässt sich in einem Schritt rückgängig machen. Kurven, Weichen, Melder und Blöcke einzeln setzen. Vor dem Platzieren mit ↻ drehen. Bei Rot ist das Ziel blockiert.
- Mit „Auswahl“ auf freier Fläche einen Rahmen aufziehen, dann ein markiertes Element ziehen. Die Werkzeugleiste erscheint direkt an der Auswahl und wechselt am Rand die Seite. Beim Ziehen zeigt sie die Verschiebung in Rasterfeldern.
- Zwei Finger verschieben und zoomen, ein Finger bedient das Werkzeug. Alternativ Mausrad, Plus/Minus, Verschieben und Einpassen. Rückgängig mit ↶ oder Cmd-Z.
- Cmd-S speichert den bestätigten Plan mit allen Ebenen. Die Datei in einem separaten Rocrail-Testarbeitsbereich als plan.xml prüfen. Original und Sicherung getrennt behalten.

## Ebenen & Export

- Rechts neben den Reitern „Ebenen & Export“ öffnen. Die Übersicht zeigt Z-ID, Name und Anzahl sichtbarer Elemente je Ebene. „Weitere“ zählt ausgeblendete oder nicht dargestellte Listeneinträge mit Position oder expliziter Z-ID. Auch Daten ohne Planposition bleiben in der Datei.
- Namen direkt bearbeiten, mit ↑ und ↓ die Reihenfolge ändern, mit „+ Ebene“ eine freie Z-ID von 0 bis 9 vergeben. Bestehende IDs und Elementzuordnungen bleiben erhalten. Auch **+** neben den Reitern öffnet die Eingabe für eine neue Ebene. Mit „Übernehmen“ wird sie aktiv. Die letzte sichtbare Ebene bleibt bestehen. Bei doppelten Z-IDs ist die Bearbeitung gesperrt.
- **×** merkt die Ebene zum Löschen vor. „Vormerkung aufheben“ stellt die Zeilen wieder her. „Abbrechen“ verwirft alle Änderungen. Unter **Löschen prüfen** die Ebene, die Anzahl sichtbarer und aller Elemente einschließlich ausgeblendeter Einträge und die verknüpften Änderungen kontrollieren. Die angezeigte Kennung (z. B. `Z 2`) eingeben und „Löschen bestätigen“ wählen.
- Bei verknüpften Elementen zeigt die Prüfung betroffene Fahrstraßen, Blockzuordnungen, Melderereignisse und Hardwarekanäle. Unbekannte Verweise oder nicht unterstützte Objekte sperren das Löschen. Das angezeigte Objekt und Attribut in den Eigenschaften oder in RocView prüfen. Vor der Bestätigung bleibt der Plan unverändert. Ohne lokale Sicherung unter „Zuletzt & Stände“ bricht der Vorgang ab. Einmal Rückgängig stellt auch die Zuordnungen wieder her. Unverknüpfte Einzelelemente lassen sich weiterhin direkt löschen.
- „Start“ markiert die gewünschte Startebene. Vorausgewählt ist der angezeigte Reiter. Beim Öffnen einer Datei berücksichtigt niceRoc die Markierung `active`, beim Neuladen des Browsers bleibt die lokale Ansicht erhalten.
- „Übernehmen“ setzt die XML-Reihenfolge, fortlaufende `tabidx` ab 0 und genau eine aktive Ebene. Cmd-Z macht die Änderungen zusammen rückgängig. „Gesamtplan exportieren“ lädt zusätzlich die komplette Datei herunter. Normales Speichern und Exportieren ohne diesen Schritt behält die bisherigen Ebenendaten bei.
- **RocView-Import** erstellt eine Zeichnung für „Datei → Ebene importieren“ in einer leeren Testebene. Sie enthält nur sichtbare Gleise, Weichen, Blöcke, Melder, Signale und Texte mit neuen IDs (`NR_…`). Hardware, Ereignisse, Verknüpfungen, Fahrstraßen, Loklisten und Variablen bleiben draußen. Für eine vollständige Sicherung den Gesamtplan verwenden.
- **Einzelexport** mit „XML“ in der jeweiligen Zeile oder „Alle einzeln · ZIP“. Im ZIP liegt je Ebene eine `plan.xml` in einem eigenen Ordner mit ursprünglicher Z-ID und Namen. Auch leere Ebenen sind enthalten. Die einzige Ebene jeder Kopie erhält Z 0. Der Einzelexport benutzt die Namen im Dialog, ohne dessen Änderungen in den Gesamtplan zu übernehmen. Er ändert weder den Verlauf noch das Speicherziel.
- Die Einzelpläne dienen dem Test in RocView. Versteckte Melder ohne Position bleiben bei den zugehörigen Blockereignissen. Fehlt ein dort benötigter Melder, bricht der Export mit einem Hinweis ab. Fahrstraßen mit erkannten Verweisen auf Blöcke oder Weichen anderer Ebenen entfallen. Globale Daten wie Loklisten bleiben enthalten. Andere Verweise, Automatik und Hardwarezuordnungen können weiterhin Ebenengrenzen überschreiten. Den Gesamtplan als vollständige Sicherung behalten.
- Zum Testen die exportierte Kopie als `plan.xml` in einem separaten Rocrail-Arbeitsbereich mit virtueller Zentrale öffnen. Reiter, Startansicht und Elemente je Ebene in RocView prüfen. Die erfolgreiche Rückspeicherung durch den Rocrail-Server allein bestätigt die Darstellung in RocView noch nicht.

## Speichern und prüfen

- **Speichern** (Cmd-S, auch Strg-S) öffnet bei direktem Dateizugriff zunächst eine Dateiauswahl. Einen neuen Dateinamen wählen. Bereits gefüllte Dateien werden beim ersten Speichern abgewiesen. Weitere Speicherungen benutzen diese Ausgabedatei bis zum Neuladen oder Planwechsel. Vor dem Überschreiben vergleicht niceRoc ihren Inhalt mit dem letzten Schreibstand und sichert die vorherige Fassung im Browser. Bei externen Änderungen oder fehlgeschlagener Sicherung bricht der Vorgang ab. Anschließend wird die geschriebene Datei erneut gelesen.
- **Speichern unter …** (Umschalt-Cmd-S) wählt ein neues Ziel. Der ursprüngliche Name dient als Vorschlag mit dem Zusatz `-niceRoc`. Die Importdatei bleibt unverändert.
- **XML exportieren** lädt eine UTF-8-Datei herunter. Ohne direkten Dateizugriff startet auch Cmd-S diesen Download unter dem bisherigen Namen. Umschalt-Cmd-S fragt nach einem Dateinamen. Der Browser entscheidet über Zielordner und Namenskonflikte. Das Zeichen • bleibt bei Änderungen sichtbar, solange kein direkter Schreibvorgang bestätigt ist. Ein Download lässt sich vom Editor nicht bestätigen.
- Vor der Ausgabe prüft niceRoc, ob das erneut eingelesene XML dem aktuellen Dokument entspricht. **Plan prüfen** nennt geänderte XML-Bereiche gegenüber dem zuletzt geöffneten oder direkt gespeicherten Stand. Beim Wiederherstellen eines lokalen Stands kann der Vergleich fehlen.
- Die Prüfung umfasst Gleise, Weichen, Melder, Blöcke, Signale und Texte auf allen Ebenen. Sie meldet doppelte IDs innerhalb eines Typs, gleiche erste Adressen desselben Typs auf derselben Schnittstelle und demselben Bus (bei Weichen mit gleichem Port), fehlende Block- und Melderzuordnungen, auffällige Weichendaten und offene oder blockierte Gleisenden. Auf einen sichtbaren Eintrag klicken, um zum Element zu springen. Offene Enden sind Hinweise.

## Einfügen auf einem leeren Feld

**Weiche L** oder **Weiche R** wählen und auf das Gleis zeigen. Mit der Maus erscheint die Vorschau beim Darüberfahren, auf dem Touchscreen beim Auflegen und Ziehen. Klicken oder loslassen setzt die Weiche. In einer Diagonale bleibt der Gleisverlauf über die abzweigende Stellung erhalten. **R** oder **↻** wechselt die Variante. In Kurven wechselt dabei auch der Weichentyp zwischen links und rechts. Auf Geraden bleibt der Typ erhalten. Werkzeug erneut wählen, um zur Automatik zurückzukehren.

Bei einer Diagonale von links oben nach rechts unten soll die Weiche nach unten statt nach rechts führen? **Weiche L** wählen, auf die vorhandene Weiche zeigen und **R zweimal** drücken. Wenn die Vorschau **↓** zeigt, auf die ursprüngliche Weiche klicken. Auf dem Touchscreen vorher zweimal **↻** antippen. Die Weiche wechselt auf die Nachbarkurve und behält ID und Adresse. Die bisherige Zelle wird wieder zur Kurve. Bereits angeschlossene Abzweige oder geschützte Nachbargleise verhindern den Wechsel. Ein Undo-Schritt stellt den vorherigen Zustand wieder her.

Um eine falsch ausgerichtete Weiche zwischen zwei passenden Nachbargleisen zu korrigieren, denselben Weichentyp wählen und direkt auf die Weiche tippen. ID und Adressen bleiben erhalten. Vorhandene Fahrstraßen nach dem Umbau prüfen. niceRoc ändert deren Befehle nicht automatisch.

Mit **Diagonal** vom Startfeld zum Zielfeld ziehen. Bei gleichem Abstand in beiden Achsen entsteht eine 45°-Strecke aus abwechselnd gedrehten Rocrail-Kurven. Überzählige Felder werden gerade ergänzt. Bei gleichwertigen Varianten wechselt „Drehen“ die Startseite. Die Vorschau zeigt den gesamten Verlauf. Rückgängig entfernt die Strecke in einem Schritt.

**Kurve** oder ein einzelner Tipp mit **Diagonal** richtet die Kurve automatisch an den Nachbargleisen aus, auch beim Ersetzen. „Drehen“ gibt die Ausrichtung von Hand vor. Das Werkzeug erneut wählen, um wieder automatisch zu verbinden.

Im Werkzeug „Auswahl“ ein freies Rasterfeld antippen. „Intelligent verbinden“ sucht passende Gleisenden entlang freier Reihen und Spalten. Bei einer Ecke das Feld antippen, in dem die Kurve liegen soll. Bei unklarer Lage führt „Enden wählen“ zur manuellen Auswahl der beiden Enden. Die übrigen Symbole aktivieren wie die obere Leiste ein dauerhaftes Werkzeug. Erst der nächste Klick oder Zug setzt Elemente. Mit „Gleis / L“ beliebig viele Geraden und L-Züge hintereinander zeichnen oder einzelne Gleise antippen. Jede Geste zählt als ein Undo-Schritt. Mit „Auswahl“ oder Escape das Zeichnen beenden. Das Menü lässt sich mit × oder Escape schließen. Ziehen auf freier Fläche bleibt die Rechteckauswahl.

## Verbindungen beim Verschieben erhalten

- „Verbindungen erhalten“ unten einschalten. Ein einzelnes Element oder eine markierte Gruppe ziehen. Die Option gilt auch für Pfeiltasten und die exakte Verschiebung. Beim Ziehen nahe am Feldrand kann ein freies Ende am passenden Nachbargleis einrasten.
- Türkis zeigt die vorgeschlagenen Gleise. ✓ übernimmt die Verschiebung und alle Anpassungen in einem Undo-Schritt. × oder Escape verwirft die Vorschau. Bei Rot ist das Ziel blockiert oder es fehlt ein Weg für mindestens einen Anschluss. Das Ziehen auf ein anderes Element ersetzt in diesem Modus kein Ziel.
- niceRoc verfolgt die bisherigen Anschlüsse am Rand der Auswahl bis zum nächsten festen Element oder Gleisende. Es darf einfache Geraden und Kurven verlängern, kürzen oder neu verlegen. Erkannte Verweise, besondere Einstellungen, Melder, Weichen und Blöcke außerhalb der Auswahl bleiben fest. Verbindungen innerhalb einer Gruppe bleiben erhalten.
- Die Wegsuche arbeitet nur auf der aktuellen Ebene und probiert bei mehreren Anschlüssen zwei Reihenfolgen. Nicht jede mögliche Lösung wird gefunden. Fahrstraßen und Blockzuordnungen werden nicht neu berechnet. Geänderte Gleise vor dem Betrieb in RocView prüfen.

## Ersetzen und Verbinden

- **Durch Antippen ersetzen** – Werkzeug oben oder im Einfügemenü wählen, bei Bedarf mit ↻ drehen und direkt auf ein belegtes Gleis tippen. Das Werkzeug bleibt aktiv. Bei gleicher XML-Elementart bleiben ID und Einstellungen bestehen. Ein Wechsel der Elementart ist bei erkannten Verweisen gesperrt. Cmd-Z macht den Tausch rückgängig.
- **Durch Ziehen ersetzen** – in „Auswahl“ ein einzelnes Element auf ein anderes ziehen. Orange und „Ersetzen“ zeigen den Tausch an. Loslassen verschiebt das gezogene Element mit ID und Einstellungen und entfernt das Ziel. Cmd-Z stellt beide wieder her. Auch mit einem aktiven Einzelwerkzeug wie „Kurve“ kann man von einem freien Feld auf das Ziel ziehen. Gruppen und Gleiszüge überschreiben nichts. Erkannte Verweise auf das Ziel, mehrere Treffer und nur teilweise überdeckte Ziele blockieren den Tausch.
- **Ersetzen** – mit „Auswahl“ ein einzelnes Element antippen. Die zwei gegenläufigen Pfeile öffnen die Ersatzliste. „Automatisch“ bevorzugt eine freie Ausrichtung mit möglichst vielen passenden Nachbarn. Die Richtung lässt sich auch von Hand wählen. „Übernehmen“ bestätigt den Tausch.
- Innerhalb derselben XML-Elementart bleiben ID und Einstellungen bestehen, etwa beim Wechsel zwischen Gerade und Kurve. Beim Wechsel der Elementart, etwa vom Gleis zum Melder, erhält das neue Element eine eigene ID und keine bisherigen Zuordnungen oder Hardwaredaten. Erkannte Verweise auf das Original blockieren einen solchen Wechsel.
- **Verbinden** – bei einem einzelnen freien Rasterfeld zwischen zwei Anschlüssen direkt in die Lücke tippen. niceRoc schlägt die passende Gerade oder Kurve vor. Für längere Verbindungen zwei offene Endfelder antippen oder vom ersten zum zweiten ziehen. Der Start ist türkis markiert. Erneut antippen hebt ihn auf.
- ✓ übernimmt die Vorschau als einen Schritt, × verwirft sie. Die Suche läuft auf der aktiven Ebene und umfährt belegte Felder. Sie erzeugt weder Weichen noch Kreuzungen. Bei drei Anschlüssen an einem Feld die Weiche selbst wählen. Die Suche ist auf sechs Felder Umweg pro Seite, 1001 neue Gleisfelder und 30 000 Suchschritte begrenzt. Sie prüft keine realen Kurvenradien oder Fahrstraßen.

## Eigenschaften und Anschlüsse

- In „Auswahl“ ein Element doppelt anklicken, rechts anklicken oder nach der Auswahl das grüne Reglersymbol antippen. Ein Klick außerhalb schließt das Panel, solange die Eingaben unverändert sind. Änderungen erscheinen als Vorschau. „Übernehmen“ speichert sie als einen Schritt. „Abbrechen“ oder Escape verwirft sie. Pfeiltasten verschieben die Auswahl außerhalb des Panels um ein Rasterfeld.
- Gleise bieten Typ, Richtung und Blockzuordnung. Bei Links-, Rechts- und Dreiwegweichen lässt sich der Typ wechseln. Die Dreiwegweiche (Rocrail `sw` mit `type="threeway"`) bietet vier Anschlüsse und nach dem Einfügen auch Adresse 2 und Port 2. Bei Weichen, Signalen und Meldern sind Beschreibung, Schnittstelle und Bus einstellbar. Signale bieten bis zu vier Adress- und Portpaare sowie die Anzahl der Signalbilder. Bei Meldern entspricht eine Zeiteinheit der Abfallzeit 100 ms. Texte bieten Inhalt, Schriftgröße, Breite, Höhe und Zentrierung.
- Beim Block lassen sich Beschreibung, Länge, Symbol und Melder bearbeiten. Unter „Melderzuordnung“ bleiben bestehende Ereignisse nach Richtung und Fahrweg getrennt. Neue einfache enter/in-Ereignisse lassen sich für beide Richtungen getrennt zuordnen. Komplexere Ereignisse in RocView konfigurieren.
- Erkannte verknüpfte IDs sind schreibgeschützt. Beim Umbenennen werden bereits vorhandene IDs abgewiesen. Das Panel warnt bei fehlenden Block- oder Melderverweisen sowie übereinstimmenden positiven Adressen desselben Typs auf derselben Schnittstelle und demselben Bus (bei Weichen zusätzlich gleicher Port). „Plan prüfen“ berücksichtigt auch weitere Ausgänge.
- „Anschlüsse“ markiert freie Enden gelb und unpassende Nachbaranschlüsse rot. Bei aktivierter Anzeige mit „Gleis / L“ vom Endfeld in die offene Richtung ziehen oder auf einem passenden Endfeld loslassen. Die vorhandenen Elemente bleiben erhalten. Bei einem Konflikt wird der Zug verworfen. Die Anzeige prüft die Geometrie unterstützter Symbole auf der aktuellen Ebene. Offene Enden können beabsichtigt sein.

## Bearbeitungsverlauf

„Verlauf“ zeigt alle verfügbaren Schritte mit Aktion und Ebene. Ein Klick springt direkt zum gewählten Stand. Cmd-Z macht einen Schritt rückgängig, Umschalt-Cmd-Z stellt ihn wieder her. Nach einer neuen Änderung verfallen die nachfolgenden Schritte. Für die laufende Sitzung gibt es keine feste Schrittgrenze.

## Gruppen bearbeiten

- Das Symbol mit vier Pfeilen öffnet die exakte Verschiebung. ΔX zählt Rasterfelder nach rechts, ΔY nach unten. Negative Zahlen verschieben nach links oder oben. Mit ✓ bestätigen oder mit × abbrechen.

- „Kopieren“ übernimmt die Auswahl in die interne Zwischenablage. Bei Bedarf die Ebene wechseln und „Einfügen“ wählen. „Duplizieren“ startet direkt mit einer leicht versetzten Kopie. Tastenkürzel sind Cmd/Ctrl mit C, V oder D. Die Zwischenablage gilt bis zum Neuladen oder Planwechsel.
- „Drehen“ dreht Gruppen um 90° im Uhrzeigersinn um die gemeinsame Mitte, auf das Raster gerundet. Einzelne Elemente behalten ihren Anker. ↔ tauscht links und rechts, ↕ oben und unten. Links- und Rechtsweichen wechseln beim Spiegeln den Typ.
- Vorschau ziehen oder außerhalb auf die neue linke obere Ecke tippen. Bei Rot ist das Ziel blockiert. „Übernehmen“ oder Enter bestätigt alle Änderungen in einem Schritt. „Abbrechen“ oder Escape verwirft die Vorschau. Auch ein Werkzeug- oder Ebenenwechsel verwirft die Vorschau. Drehen und Spiegeln verändern keine angrenzenden Gleise.
- Kopien erhalten freie IDs und nur Darstellungsattribute. Hardwareadressen, Aktionen, Lokzuordnungen und Referenzen werden nicht übernommen. Vor dem Löschen und Kopieren sucht der Editor nach IDs in XML-Attributen außerhalb der Auswahl. Treffer blockieren das Löschen. Sonst entfernt der Editor die Auswahl ohne Rückfrage. Cmd-Z macht das Löschen rückgängig. Die Prüfung kann gleichlautende Werte finden und zusammengesetzte Verweise übersehen.

## Lokal weiterarbeiten

Unter „Zuletzt & Stände“ stehen bis zu fünf automatische, datierte Kopien von geöffneten, exportierten oder gesicherten Plänen. Diese Kopien werden nicht mit externen Dateien synchronisiert. Bei wenig Speicher können ältere automatische Kopien entfallen. Dort lässt sich der gesamte Plan mit allen Ebenen unter einem Namen sichern, später wiederherstellen oder ein einzelner Stand löschen. Die Stände bleiben auch bei „Neu“ erhalten und teilen den begrenzten Browserspeicher mit der automatischen Sicherung. Wiederherstellen beginnt einen neuen Bearbeitungsverlauf.

niceRoc sichert den zuletzt geöffneten Plan und Änderungen im lokalen Browserspeicher. Beim Neuladen im selben Browser unter derselben Adresse öffnet sich die letzte Ebene. Der Verlauf wird mitgesichert. Bei knappem Browserspeicher werden zuerst die am weitesten entfernten Schritte aus der lokalen Sicherung weggelassen. „Neu“ oder das Öffnen einer anderen Datei ersetzt die lokale Kopie. Die ursprüngliche XML-Datei bleibt unverändert.

Der Status unten zeigt an, ob die Sicherung gelungen ist. Bei vollem oder gesperrtem Speicher bitte direkt exportieren. Private Fenster, gelöschte Browserdaten oder ein anderer Dateipfad können die Wiederherstellung verhindern. Eine exportierte Sicherung separat aufbewahren. Auf gemeinsam genutzten Geräten kann das gleiche Browserprofil die lokale Kopie öffnen.

## Planwerkzeuge und Geräteprofile

**Plan prüfen** öffnet die Planwerkzeuge. Den Griff am Titel ziehen oder das Positionsmenü verwenden. Bibliothek und Planwerkzeuge lassen sich unabhängig voneinander frei platzieren oder an jeder Kante andocken.

- Unter **Hardware → Geräteprofile** stehen GBM16TS mit 16 Eingängen und ReadyServo8 mit acht Ausgängen bereit. Für eigene Geräte die Kanalart und Anzahl einstellen und das Profil benennen. Profile und Abschnittslängen werden im Projekt (.niceroc) gespeichert. Decoderadressen separat einrichten.
- Im Bahnhofsgenerator **Zwei Gleisharfen mit Hosenträgern** wählen. Die Gleiszahl gilt pro Harfe. Die zweite erhält die entgegengesetzte Vorzugsrichtung. Bei je sechs Gleisen, insgesamt drei Doppelbelegungen und drei Meldern pro Block werden 45 Eingänge und 28 Weichenausgänge benötigt.
- Unter **Prüfung → Längen der Meldeabschnitte** dieselbe Einheit wie beim Block verwenden. Die Prüfung vergleicht die Summe mit der Blocklänge. Ein Klick auf eine Meldung zu einem sichtbaren Objekt springt zur betroffenen Stelle. Hinweise wie offene Gleisenden erlauben den Export. Bei Warnungen öffnet **Abbrechen** die Prüfung.
- Unter **Fahrstraßen** zwei Blöcke auf der aktuellen Ebene antippen oder in den Listen auswählen. Hervorgehobenen Weg und Weichenbefehle prüfen und die Fahrstraße anlegen. Für die Gegenrichtung Start und Ziel tauschen. Die Suche beachtet Richtungspfeile und hält an Zwischenblöcken. Sie unterstützt Links- und Rechtsweichen sowie feste Kreuzungen. Dreiweg- und Doppelkreuzungsweichen beenden die Suche. Nur einfache Weichenbefehle lassen sich neu berechnen. Ergebnisse in einer virtuellen Testanlage prüfen.

## Optionaler RocWeb-Monitor

Unter **Plan prüfen → Monitor** die RocWeb-Adresse eingeben und **Verbinden** wählen. Falls der Browser den Zugriff sperrt, mit dem passenden RocWeb-Port beispielsweise `python3 serve.py --rocweb http://127.0.0.1:8088` ausführen. Dann `http://127.0.0.1:8765/` auf demselben Rechner öffnen und das Adressfeld leer lassen. Dieser Modus ist auf den lokalen Rechner beschränkt. Für eine andere Browseradresse gilt ein eigener Entwurfsspeicher.

Der Monitor ruft alle fünf Sekunden einen Stand von RocWeb ab. Er zeigt Blöcke, Melder, Weichen und Signale getrennt vom Entwurf. Ein Strich bedeutet fehlende Zustandsangaben. Der Vergleich zählt abweichende IDs nach Typ. Geometrie und Einstellungen werden nicht verglichen. **Trennen**, Schließen oder Wechsel der Werkzeugregisterkarte beendet den Abruf. Auch bei Fehlern endet die Verbindung. Keine Steuerbefehle, keine Übertragung des Entwurfs. Die Anzeige kann zeitlich zurückliegen.

## Tablet im eigenen WLAN

Mit Python 3 auf dem Modellbahnrechner im Projektordner `python3 serve.py` ausführen und die angezeigte Adresse im Tablet-Browser öffnen. Der Server liefert nur den Editor aus, keine Pläne. Nur in einem vertrauenswürdigen privaten Netz verwenden. Strg+C beendet den Server. Dateien werden auf dem jeweiligen Gerät geöffnet und exportiert.

## Grenzen

Offline-Entwurf ohne Serververbindung. Der Editor verändert das eingelesene XML-Dokument im Speicher. Formatierung kann sich ändern. Farben und Loknamen beruhen auf gespeicherten XML-Werten. Der separate Monitor verändert die Zeichnung nicht. Belegte Fahrwege werden nicht berechnet. Signale und Texte können als Teil der Auswahl bearbeitet werden. Beschriftungen bleiben waagerecht. Ausgeblendete Objekte (`show="false"`) bleiben im XML. Sondertypen sind vereinfacht oder Platzhalter, ihre Abmessungen können abweichen. Die Kollisionsprüfung berücksichtigt nur dargestellte Flächen. Keine vollständige Prüfung von Fahrwegen, Referenzen, Adressen oder elektrischen Anschlüssen. Entfernen kann verwaiste Verweise hinterlassen. Neue Objekte haben automatisch erzeugte IDs, keine Hardwarezuordnung. Konfiguration und Prüfung weiterhin in RocView. Keine Freigabe für den Anlagenbetrieb.

Hinweise zu Entwicklung und automatisierten Tests stehen in [CONTRIBUTING.md](../CONTRIBUTING.md).
