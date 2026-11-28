import json

from .db import ROOT
from .schemas import ProfileInput, ProjectInput, SkillInput
from .services.profiles import replace_profile
from .services.projects import create_project


def demo_data():
    return json.loads((ROOT / "database" / "seeds" / "demo.json").read_text(encoding="utf-8"))


def accounts():
    return {person["id"]: person["name"] for person in demo_data()["profiles"]}


def seed_demo(db):
    if db.postgres:
        db.run("SELECT pg_advisory_xact_lock(104027)")
    seed = demo_data()
    created = set()
    for person in seed["profiles"]:
        account = person["id"]
        inserted = db.run(
            "INSERT INTO profiles (id, name) VALUES (?, ?) ON CONFLICT (id) DO NOTHING",
            (account, person["name"]),
        ).rowcount
        if inserted:
            created.add(account)
            fields = {key: value for key, value in person.items() if key not in {"id", "skills"}}
            replace_profile(db, account, ProfileInput(**fields, skills=[
                SkillInput(name=name, proficiency=proficiency)
                for name, proficiency in person["skills"].items()
            ]))
    for project in seed["projects"]:
        owner = project["owner"]
        if owner in created:
            create_project(db, owner, ProjectInput(**{key: value for key, value in project.items() if key != "owner"}))
