from typing import List, Literal
from pydantic import BaseModel, Field

class NewsItem(BaseModel):
    date: str
    one_line_summary: str
    source: str

class PersonalizationHook(BaseModel):
    fact: str
    citation: str
    email_angle: str

class CompanyProfile(BaseModel):
    company_name: str
    value_proposition: str
    industry: str
    employee_count_range: str
    core_products_services: List[str]
    recent_news: List[NewsItem]
    personalization_hooks: List[PersonalizationHook]
    research_confidence: Literal["low", "medium", "high"] = Field(
        ...,
        description=(
            "'low' = fewer than 2 verifiable facts found via search; "
            "'medium' = some facts found but limited depth; "
            "'high' = multiple specific, dated, citable facts found."
        )
    )

class DraftOutput(BaseModel):
    subject: str = Field(..., description="Subject line under 5 words, open-ended, non-spammy.")
    body: str = Field(..., description="Email body under 125 words, single clear CTA.")
    hook_used: str = Field(..., description="Which personalization hook was referenced.")