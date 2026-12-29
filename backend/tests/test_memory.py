from app.services.memory import Query, Record, lookup

records = [
    Record(id="1", kind="link", label="GitHub", value="https://github.com/example"),
    Record(
        id="2", kind="link", label="LinkedIn", value="https://linkedin.com/in/example"
    ),
    Record(id="3", kind="text", label="Work email", value="test@example.com"),
    Record(
        id="4",
        kind="pdf",
        label="Résumé",
        value="resume.pdf",
        extracted="GitHub\nSkills: Python and TypeScript",
    ),
]


def search(text):
    return lookup(Query(question=text, records=records))


def test_personal_links():
    assert [m["id"] for m in search("What’s my GitHub URL?")] == ["1"]
    assert [m["id"] for m in search("Show my saved links")] == ["1", "2"]
    assert [m["id"] for m in search("mera linked in kya hai")] == ["2"]
    assert search("What’s my portfolio?") == []


def test_pdf():
    assert (
        search("What skills are on my CV?")[0]["excerpt"]
        == "Skills: Python and TypeScript"
    )
    assert search("show my résumé")[0]["id"] == "4"


def test_planning():
    assert search("Update my LinkedIn tomorrow") is None
    assert search("Tomorrow gym and email Samkit") is None
