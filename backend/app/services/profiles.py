from .common import fail


def skill_id(name):
    return " ".join(name.casefold().split())


def ensure_skill(db, name):
    normalized = skill_id(name)
    db.run("INSERT INTO skills VALUES (?, ?) ON CONFLICT (id) DO NOTHING", (normalized, name))
    return normalized


def profile(db, account):
    person = db.one("SELECT * FROM profiles WHERE id = ?", (account,))
    if not person:
        fail(404, "Profile unavailable.")
    return hydrate(db, [person])[0]


def hydrate(db, people):
    if not people:
        return []
    by_id = {person["id"]: {**person, "skills": [], "portfolio": [], "slots": [],
                            "discoverable": bool(person["discoverable"]), "onboarded": bool(person["onboarded"])}
             for person in people}
    placeholders = ",".join("?" for _ in by_id)
    ids = tuple(by_id)
    for row in db.all(f"""SELECT u.profile_id, s.label AS name, u.proficiency, u.learning
                   FROM user_skills u JOIN skills s ON s.id = u.skill_id
                   WHERE u.profile_id IN ({placeholders}) ORDER BY s.label""", ids):
        owner = row.pop("profile_id")
        row["learning"] = bool(row["learning"])
        by_id[owner]["skills"].append(row)
    for row in db.all(f"SELECT * FROM portfolio_evidence WHERE profile_id IN ({placeholders}) ORDER BY url", ids):
        by_id[row["profile_id"]]["portfolio"].append(row["url"])
    for row in db.all(f"SELECT * FROM availability WHERE profile_id IN ({placeholders}) ORDER BY slot", ids):
        by_id[row["profile_id"]]["slots"].append(row["slot"])
    return list(by_id.values())


def replace_profile(db, account, data):
    db.run("""UPDATE profiles SET name=?, bio=?, interests=?, preferences=?, discoverable=?, onboarded=1
           WHERE id=?""", (data.name, data.bio, data.interests, data.preferences, int(data.discoverable), account))
    for table in ("user_skills", "portfolio_evidence", "availability"):
        db.run(f"DELETE FROM {table} WHERE profile_id=?", (account,))
    for skill in data.skills:
        key = ensure_skill(db, skill.name)
        db.run("""INSERT INTO user_skills VALUES (?, ?, ?, ?)
               ON CONFLICT (profile_id, skill_id, learning) DO UPDATE SET proficiency=excluded.proficiency""",
               (account, key, skill.proficiency, int(skill.learning)))
    for url in sorted({str(url) for url in data.portfolio}):
        db.run("INSERT INTO portfolio_evidence VALUES (?, ?)", (account, url))
    for slot in sorted(set(data.slots)):
        db.run("INSERT INTO availability VALUES (?, ?)", (account, slot))
    return profile(db, account)
