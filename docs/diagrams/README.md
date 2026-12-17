# UML-діаграми MedBook

Вихідні файли — PlantUML (`*.puml`), спільний стиль — `_style.iuml`.
Згенеровані зображення лежать у `docs/images/`.

| Діаграма | Файл | Що показує |
|---|---|---|
| Прецедентів | `use-case.puml` | ролі (гість, пацієнт, лікар, адміністратор, планувальник) і їхні сценарії |
| Класів | `class-diagram.puml` | шари системи і 11 GoF-патернів (кольорова легенда) |
| Класів: сповіщення | `classes-notifications.puml` | Observer + Factory Method + Decorator + Adapter |
| Станів | `state-appointment.puml` | життєвий цикл запису (патерн State) |
| Послідовності: запис | `sequence-booking.puml` | Facade → Chain of Responsibility → Builder → Observer |
| Послідовності: нагадування | `sequence-reminder.puml` | ReminderService і доставка e-mail/SMS |
| Архітектура | `architecture.puml` | клієнт-сервер і шари бекенду |
| ER-діаграма | `er-diagram.puml` | таблиці SQLite і зв'язки |

## Як перегенерувати

Потрібні Java і Graphviz, а також `plantuml.jar` (https://plantuml.com/download):

```bash
cd docs
java -DPLANTUML_LIMIT_SIZE=16384 -jar plantuml.jar -tpng -o ../images diagrams/*.puml
```

Або відкрити `.puml` у VS Code з розширенням PlantUML.
