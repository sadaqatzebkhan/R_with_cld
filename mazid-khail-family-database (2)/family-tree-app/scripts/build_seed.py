#!/usr/bin/env python3
"""
Seed builder for the Mazid Khail Family Database.

This script is the documented, auditable transformation of the source PDF
("The Great History of Mazid Khail with Sadaqat Zeb Khan") into the
relational seed data used by the application (data/db.json).

RULES FOLLOWED (see /docs/DATA_EXTRACTION.md for the full write-up):
  - Only names, relationships and dates explicitly present in the PDF are
    included.
  - Any relationship the PDF does not clearly state is marked
    verified=False and explained in `notes`, instead of being guessed.
  - Missing fields (dates, status, etc.) are left as null - never invented.

Run with: python3 scripts/build_seed.py
Writes: data/db.json, data/audit.json, data/config.json (if missing)
"""
import json
import os
import hashlib
import binascii
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT, "data")

NOW = "2026-08-10T00:00:00.000Z"

people = []
_counter = {"n": 0}


def add(full_name, father=None, birth=None, death=None, status=None,
        branch=None, sub_branch=None, generation=None, notes=None,
        verified=True, photo=None):
    _counter["n"] += 1
    pid = f"p{_counter['n']:03d}"
    people.append({
        "id": pid,
        "fullName": full_name,
        "fatherId": father,
        "motherId": None,
        "birthDate": birth,
        "deathDate": death,
        "status": status,
        "generation": generation,
        "branch": branch,
        "subBranch": sub_branch,
        "notes": notes,
        "photo": photo,
        "verified": verified,
        "createdAt": NOW,
        "updatedAt": NOW,
    })
    return pid


# ---------------------------------------------------------------------------
# Generation 1 - "Three brothers" (Aado Khail / Mazid Khail founding line)
# ---------------------------------------------------------------------------
door = add("Door Muhammad Khan", branch="Founding Brothers",
           generation=1,
           notes="One of the three founding brothers named at the start of "
                 "the source (\"Aado Khail\" / Mazid Khail lineage).")
noor_shah = add("Noor Muhammad Shah", branch="Founding Brothers",
                generation=1,
                notes="One of the three founding brothers. The source does "
                      "not list descendants for this line beyond the "
                      "ambiguous names noted below.")
yar_shah = add("Yar Muhammad Shah", branch="Founding Brothers",
               generation=1,
               notes="One of the three founding brothers. The source does "
                     "not list descendants for this line beyond the "
                     "ambiguous names noted below.")

# ---------------------------------------------------------------------------
# Generation 2 - Gujar Khan / Saho Khan
# The source page layout places "1. Gujar khan  2. Saho khan" beneath the
# three brothers, but does NOT explicitly label which brother is their
# father - no connecting line or "S/O" field is given for them (unlike every
# later person, who has an explicit S/O field in a table). Per the "do not
# invent relationships" rule, they are entered WITHOUT a fatherId and
# flagged for admin verification rather than guessed.
# ---------------------------------------------------------------------------
gujar = add("Gujar Khan", father=None, branch="Gujar Khan Branch",
            generation=2, verified=False,
            notes="Listed directly beneath the three founding brothers in "
                  "the source, numbered \"1.\", but no explicit father / "
                  "S/O field is given for him in the PDF. All of chapter 1's "
                  "detailed family data descends from him. Flagged for "
                  "admin verification of his father.")
saho = add("Saho Khan", father=None, branch="Unverified Records",
           generation=2, verified=False,
           notes="Listed directly beneath the three founding brothers in "
                 "the source, numbered \"2.\", with no explicit S/O field "
                 "and no further descendants listed in the PDF. Flagged for "
                 "admin verification.")

# The same source page also contains a partial, visually unclear line:
# "Zareen Fazal shah" and "Gul M.shah  M.arif khan  Noor M.shah  Saeed arif"
# These names are preserved as unverified stand-alone records rather than
# guessed into a parent/child chain, since the PDF gives no table, S/O
# field, or clear connecting line for them.
for raw_name in ["Zareen Fazal Shah", "Gul M. Shah", "M. Arif Khan",
                  "Noor M. Shah", "Saeed Arif"]:
    add(raw_name, father=None, branch="Unverified Records",
        generation=None, verified=False,
        notes="Name appears on the first content page of the source in a "
              "layout that does not clearly indicate parentage or "
              "generation. Preserved as written; needs admin verification.")

# ---------------------------------------------------------------------------
# Generation 3 - the six confirmed children of Gujar Khan (each has an
# explicit "S/O: Gujar khan" table entry in the source)
# ---------------------------------------------------------------------------
gul_m_jan = add("Gul Muhammad Jan", father=gujar, branch="Gujar Khan Branch",
                sub_branch="Gul Muhammad Jan", generation=3,
                photo="gul-muhammad-jan.jpg")
khan_faqeer = add("Khan Faqeer", father=gujar, branch="Gujar Khan Branch",
                   sub_branch="Khan Faqeer", generation=3,
                   notes="No children are listed for this line in the "
                         "source.")
zarfaraz = add("Zarfaraz Khan", father=gujar, branch="Gujar Khan Branch",
               sub_branch="Zarfaraz Khan", generation=3,
               death="2003-05-11", status="deceased",
               photo="zarfaraz-khan.jpg")
lal_faraz = add("Lal Faraz Khan", father=gujar, branch="Gujar Khan Branch",
                sub_branch="Lal Faraz Khan", generation=3,
                photo="lal-faraz-khan.jpg")
anwar_faraz = add("Anwar Faraz Khan", father=gujar, branch="Gujar Khan Branch",
                   sub_branch="Anwar Faraz Khan", generation=3,
                   death="2013-12-31", status="deceased",
                   photo="anwar-faraz-khan.jpg")
nawaz = add("Muhammad Nawaz Khan", father=gujar, branch="Gujar Khan Branch",
            sub_branch="Muhammad Nawaz Khan", generation=3,
            birth="1947", status="alive",
            notes="The source's D-Birth/D-death cells for this row read "
                  "\"1947-July 28, 2025\" / \"Alive\", which is internally "
                  "inconsistent (a death-style date next to a status of "
                  "\"Alive\"). Birth year 1947 and status \"Alive\" are "
                  "kept as written; the \"July 28, 2025\" text is preserved "
                  "here in notes rather than silently placed into a date "
                  "field. Flagged for admin verification.",
            verified=False, photo="muhammad-nawaz-khan.jpg")


def add_children(father_id, branch, sub_branch, generation, names):
    return [add(n, father=father_id, branch=branch, sub_branch=sub_branch,
                generation=generation) for n in names]


# ---------------------------------------------------------------------------
# Generation 4 - children of the generation-3 sons
# ---------------------------------------------------------------------------
darviz = add("Muhammad Darviz Khan", father=gul_m_jan,
             branch="Gujar Khan Branch", sub_branch="Gul Muhammad Jan",
             generation=4)
manan = add("Abdul Manan", father=gul_m_jan, branch="Gujar Khan Branch",
            sub_branch="Gul Muhammad Jan", generation=4)
talib = add("Talib Jan", father=gul_m_jan, branch="Gujar Khan Branch",
            sub_branch="Gul Muhammad Jan", generation=4)

sultan_khan = add("Sultan Khan", father=zarfaraz, branch="Gujar Khan Branch",
                   sub_branch="Zarfaraz Khan", generation=4)
alam_khan = add("Muhammad Alam Khan", father=zarfaraz,
                 branch="Gujar Khan Branch", sub_branch="Zarfaraz Khan",
                 generation=4)
saeed_bacha = add("Saeed Bacha", father=zarfaraz, branch="Gujar Khan Branch",
                   sub_branch="Zarfaraz Khan", generation=4)
gul_bacha = add("Gul Bacha", father=zarfaraz, branch="Gujar Khan Branch",
                 sub_branch="Zarfaraz Khan", generation=4)

zarawar = add("Zarawar Khan", father=lal_faraz, branch="Gujar Khan Branch",
              sub_branch="Lal Faraz Khan", generation=4)
sultan_bacha = add("Sultan Bacha", father=lal_faraz,
                    branch="Gujar Khan Branch", sub_branch="Lal Faraz Khan",
                    generation=4)

mehtab = add("Mehtab Khan", father=anwar_faraz, branch="Gujar Khan Branch",
             sub_branch="Anwar Faraz Khan", generation=4)
nawshad = add("Nawshad Khan", father=anwar_faraz, branch="Gujar Khan Branch",
              sub_branch="Anwar Faraz Khan", generation=4)
walayat = add("Walayat Khan", father=anwar_faraz, branch="Gujar Khan Branch",
              sub_branch="Anwar Faraz Khan", generation=4)
ihsan = add("Ihsan Ullah", father=anwar_faraz, branch="Gujar Khan Branch",
            sub_branch="Anwar Faraz Khan", generation=4)
rahman = add("Rahman Ullah", father=anwar_faraz, branch="Gujar Khan Branch",
             sub_branch="Anwar Faraz Khan", generation=4)

akbar_zada = add("Akbar Zada", father=nawaz, branch="Gujar Khan Branch",
                  sub_branch="Muhammad Nawaz Khan", generation=4)
amir_zada = add("Amir Zada", father=nawaz, branch="Gujar Khan Branch",
                 sub_branch="Muhammad Nawaz Khan", generation=4)

# ---------------------------------------------------------------------------
# Generation 5 - the grandchildren listed in curly braces under each
# generation-4 person
# ---------------------------------------------------------------------------
add_children(darviz, "Gujar Khan Branch", "Gul Muhammad Jan", 5,
             ["Abid Ullah", "Saeed Ullah", "Ibrahim Khan"])
add_children(manan, "Gujar Khan Branch", "Gul Muhammad Jan", 5,
             ["Abid Urahman", "Saeed Urahman", "Najeeb Khan", "Attaurahman"])
add_children(talib, "Gujar Khan Branch", "Gul Muhammad Jan", 5,
             ["Bilal", "Muzamil", "Rehan"])

add_children(sultan_khan, "Gujar Khan Branch", "Zarfaraz Khan", 5,
             ["Bacha Nat Khan", "Hasham Khan", "Sultan Muhammad"])
add_children(alam_khan, "Gujar Khan Branch", "Zarfaraz Khan", 5,
             ["Ajab Khan", "Adam Khan"])
add_children(saeed_bacha, "Gujar Khan Branch", "Zarfaraz Khan", 5,
             ["Lal Bacha"])
add_children(gul_bacha, "Gujar Khan Branch", "Zarfaraz Khan", 5,
             ["Suleman Khan", "Roman Khan", "Luqman Khan", "Usam Khan"])

add_children(zarawar, "Gujar Khan Branch", "Lal Faraz Khan", 5,
             ["Alam Zeb", "Umar Zeb", "Raham Zeb", "Inayat Zeb", "Shan Zeb",
              "Akram Zeb", "Mubarak Zeb"])
add_children(sultan_bacha, "Gujar Khan Branch", "Lal Faraz Khan", 5,
             ["Umar Farooq", "Umar Sadiq", "Khalid Sultan", "Sajid", "Abass"])

add_children(mehtab, "Gujar Khan Branch", "Anwar Faraz Khan", 5,
             ["Usman Ullah", "Bacha Zeb"])
add_children(nawshad, "Gujar Khan Branch", "Anwar Faraz Khan", 5,
             ["Irshad Khan", "Zakria Khan"])
add_children(walayat, "Gujar Khan Branch", "Anwar Faraz Khan", 5,
             ["Shakir Ullah", "Imran Shahid", "Kamran Shahid",
              "Adnan Shahid"])
add_children(ihsan, "Gujar Khan Branch", "Anwar Faraz Khan", 5,
             ["Salman Shahid", "Mehran Shahid", "Saeed Ahmad"])
add_children(rahman, "Gujar Khan Branch", "Anwar Faraz Khan", 5,
             ["Muhammad Rayan", "Muhammad Hamdan"])

add_children(akbar_zada, "Gujar Khan Branch", "Muhammad Nawaz Khan", 5,
             ["Sultan Zeb Khan", "Shahid Zeb Khan"])
sadaqat_line = add_children(
    amir_zada, "Gujar Khan Branch", "Muhammad Nawaz Khan", 5,
    ["Tahir Zeb Khan", "Sadaqat Zeb Khan", "Liaqat Zeb Khan",
     "Hidayat Zeb Khan", "Ahmad Zeb Khan"])

# ---------------------------------------------------------------------------
# Write output
# ---------------------------------------------------------------------------
os.makedirs(DATA_DIR, exist_ok=True)

with open(os.path.join(DATA_DIR, "db.json"), "w", encoding="utf-8") as f:
    json.dump({"people": people}, f, ensure_ascii=False, indent=2)

audit_path = os.path.join(DATA_DIR, "audit.json")
if not os.path.exists(audit_path):
    with open(audit_path, "w", encoding="utf-8") as f:
        json.dump([{
            "id": "a001",
            "action": "Data imported",
            "actor": "system",
            "target": None,
            "before": None,
            "after": f"{len(people)} people seeded from source PDF",
            "timestamp": NOW,
        }], f, ensure_ascii=False, indent=2)

config_path = os.path.join(DATA_DIR, "config.json")
if not os.path.exists(config_path):
    # Default admin credentials: username "admin", password "MazidKhail2026!"
    # Stored as PBKDF2-SHA256(password, salt) - see server.js `hashPassword`.
    salt = binascii.hexlify(os.urandom(16)).decode()
    pwd = "MazidKhail2026!"
    dk = hashlib.pbkdf2_hmac("sha256", pwd.encode(), bytes.fromhex(salt),
                              100000)
    with open(config_path, "w", encoding="utf-8") as f:
        json.dump({
            "adminUsername": "admin",
            "salt": salt,
            "passwordHash": binascii.hexlify(dk).decode(),
            "sessionSecret": binascii.hexlify(os.urandom(32)).decode(),
        }, f, indent=2)

print(f"Seeded {len(people)} people -> data/db.json")
