from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, StrictInt, field_validator

Language = Literal["en-IN", "hi-IN", "mr-IN"]


class Booking(BaseModel):
    moves: StrictInt = Field(default=0, ge=0)
    title: str = Field(max_length=4000)
    day: date
    start: StrictInt = Field(ge=0, lt=1440)
    minutes: StrictInt = Field(gt=0, le=1440)


class PlanRequest(BaseModel):
    period: str | None = Field(default=None, pattern=r"^20[0-9]{2}(-(0[1-9]|1[0-2]))?$")
    preferences: dict[str, str] = Field(default_factory=dict, max_length=6)
    text: str = Field(min_length=1, max_length=3000)
    day: date = Field(lt=date.max)
    context: list[Booking] = Field(max_length=40)

    @field_validator("text")
    @classmethod
    def clean_text(cls, text: str) -> str:
        if not text.strip():
            raise ValueError("Missing request")
        return text.strip()


class Item(Booking):
    draft: str | None = Field(default=None, max_length=20000)


class Plan(BaseModel):
    period: str | None = None
    items: list[Item]
    local: bool


class Suggestion(BaseModel):
    title: str = Field(min_length=1, max_length=4000)
    day: date
    clock: str = Field(pattern=r"^([01]?\d|2[0-3]):[0-5]\d$")
    minutes: StrictInt = Field(gt=0, le=960)
    draft: str | None = Field(default=None, max_length=20000)

    def to_item(self, base: date) -> Item:
        if self.day < base or not self.title.strip(" .\t\n\r"):
            raise ValueError("Invalid agenda entry")
        hour, minute = map(int, self.clock.split(":"))
        return Item(
            title=self.title.strip(),
            day=self.day,
            start=hour * 60 + minute,
            minutes=self.minutes,
            draft=self.draft or None,
        )


class Suggestions(BaseModel):
    items: list[Suggestion] = Field(min_length=1, max_length=40)


class Narration(BaseModel):
    text: str = Field(min_length=1, max_length=1400, pattern=r"\S")
    language: Language
