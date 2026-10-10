---
name: Procurement fit policy
description: The user's distinction between admission and a relevance score.
---

Закупки с критическим несоответствием должны показывать «Не подходит», а не искусственный процент. Регион и бюджет — условия допуска, но не доказательство соответствия деятельности компании. Конкретное совпадение продукции или услуг обязательно; другая отрасль также не допускается.

**Why:** The user reported unrelated furniture, medical and IT purchases receiving apparent relevance from region or budget alone and explicitly requested a two-stage system to prevent those false positives.

**How to apply:** Any future scoring change must retain rejection independent of weights, explain failed and passed criteria, and distinguish suitable purchases from rejected ones in filtering. Do not restore small numeric scores for rejected purchases.

Диагностика должна использовать фактически сохранённые ограничения профиля. Нельзя расширять регионы, бюджет или ассортимент ради повышения оценок. Русские словоформы должны распознаваться, но это не разрешение автоматически подменять товарные группы синонимами или отбрасывать уточняющие слова в фразах.

**Why:** The user explicitly requested investigation of false furniture rejections without changing company restrictions.

**How to apply:** Separate incorrect text matching from justified hard-constraint failures; demonstrate positive cases with clearly labeled synthetic test fixtures rather than edits to the saved company or demo records.
