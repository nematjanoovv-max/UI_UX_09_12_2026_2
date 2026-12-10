# ER diagram

```mermaid
erDiagram
  DRUGS ||--o{ SCAN_HISTORY : "mos kelishi mumkin"
  DRUGS { string id PK string name string active_ingredient }
  SCAN_HISTORY { int id PK string drug_id FK int confidence string created_at }
```

Rasm ma’lumoti hech bir jadvalda saqlanmaydi.
