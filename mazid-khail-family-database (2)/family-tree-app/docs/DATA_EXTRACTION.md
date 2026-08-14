# Data Extraction — from PDF to Database

Source document: **"The Great History of Mazid Khail with Sadaqat Zeb Khan"** (the
uploaded PDF). This file documents exactly what was read from it and how it became
`data/db.json` (built by `scripts/build_seed.py`), so any admin can audit the
transformation against the original pages.

## 1. Extracted hierarchy

```
Generation 1 — the three founding brothers ("Aado Khail")
 ├── Door Muhammad Khan
 ├── Noor Muhammad Shah
 └── Yar Muhammad Shah

Generation 2 — UNVERIFIED (see §2 below)
 ├── Gujar Khan            (father not explicitly stated in source)
 └── Saho Khan             (father not explicitly stated in source; no descendants listed)

Generation 3 — six sons of Gujar Khan, each with an explicit "S/O: Gujar khan" table
 ├── Gul Muhammad Jan
 ├── Khan Faqeer            (no children listed)
 ├── Zarfaraz Khan          (d. 11-05-2003)
 ├── Lal Faraz Khan
 ├── Anwar Faraz Khan       (d. 31-12-2013)
 └── Muhammad Nawaz Khan    (b. 1947, status "Alive" — see §2)

Generation 4 — children of the above (17 people), e.g. Muhammad Nawaz Khan →
 Akbar Zada, Amir Zada

Generation 5 — grandchildren listed in curly braces under each generation-4 person,
 e.g. Amir Zada → Tahir Zeb Khan, Sadaqat Zeb Khan, Liaqat Zeb Khan, Hidayat Zeb Khan,
 Ahmad Zeb Khan
```

**84 people** in total were extracted. Full generation-by-generation lists (every
name, exactly as spelled in the source) are in `scripts/build_seed.py`, which is the
authoritative, line-by-line transformation script.

## 2. Ambiguities flagged for admin verification (`verified: false`)

Nothing below was guessed into a firm relationship. Each is stored with a `notes`
field explaining exactly what the source shows and what is uncertain, and the
Admin Dashboard highlights every such record with a **"needs verification"** flag.

| Record | What the source shows | What's uncertain |
|---|---|---|
| **Gujar Khan** | Listed directly under the three brothers, numbered "1.", with the entire rest of the document as his descendants. | No S/O / father field is given for him (unlike every later person). His link to one of the three founding brothers is implied by position, not stated. |
| **Saho Khan** | Listed as "2." alongside Gujar Khan. | Same as above; also has no descendants listed anywhere in the source. |
| **Zareen Fazal Shah, Gul M. Shah, M. Arif Khan, Noor M. Shah, Saeed Arif** | Appear as a short list on the same page as the three brothers. | The page layout does not show a table, S/O field, or clear connecting line for these names, so their generation and parentage could not be determined. Preserved as standalone unverified records rather than dropped or guessed into a branch. |
| **Muhammad Nawaz Khan** | Table row reads Birth **"1947-July 28, 2025"**, Death **"Alive"**. | Internally inconsistent — a death-style date sits in a field next to a status of "Alive". Birth year (1947) and status (Alive) were kept; the "July 28, 2025" text was preserved in `notes` rather than silently placed into a date field. |

## 3. Fields left empty on purpose

Per the "do not invent missing information" rule, the following were **never**
fabricated, even though the request brief mentions them as possible fields:
mother, spouse, occupation, location, photograph (photographs that clearly exist
in the source images are referenced by filename in `photo`, to be uploaded by the
admin — see `public/uploads/`). Where the source gives only a name, only a name
was stored.

## 4. Spelling

Names are preserved as written in the source (e.g. "Gul M. Shah" expanded from
"Gul M.shah" only by adding a space/period for readability — no name was changed
or corrected). Where a name looked like a possible typo, it was **not** silently
corrected; use the Admin Dashboard's Notes field to record a correction if one is
confirmed with the family.
