import os
import logging
from datetime import datetime, timedelta
from typing import Optional, List

from celery import Celery
from celery.exceptions import MaxRetriesExceededError
from redis import Redis
from google import genai
from google.genai import types
from google.genai.errors import APIError
from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from database import SessionLocal
from models import (
    Lead, Company, CampaignStep, GeneratedDraft, DraftStatus
)
from schemas import CompanyProfile, NewsItem, PersonalizationHook, DraftOutput

logger = logging.getLogger(__name__)

# --- Celery App & Routing ---
REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")
celery_app = Celery("email_automation_tasks", broker=REDIS_URL, backend=REDIS_URL)
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_routes={
        "enrich_company_profile": {"queue": "research_queue"},
        "generate_email_draft": {"queue": "drafting_queue"},
    },
)

redis_client = Redis.from_url(REDIS_URL)

GENERIC_DOMAINS = {
    "gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com",
    "icloud.com", "mail.com", "gmx.com", "zoho.com", "yandex.com",
    "protonmail.com", "proton.me", "live.com"
}

RESEARCH_SYSTEM_PROMPT = (
    "You are an elite market intelligence engine specializing in company research. "
    "Use Google Search to ground your findings in real, verifiable sources.\n\n"
    "CRITICAL INSTRUCTION: If you cannot find at least 2 specific, verifiable, "
    "dated facts about this company through search, do NOT invent generic filler "
    "content. Instead: leave core_products_services and recent_news as empty lists "
    "if nothing concrete was found, leave personalization_hooks as an empty list "
    "rather than fabricating a hook, and set research_confidence to 'low'. A short, "
    "honest, sparse profile is far better than a fabricated detailed one — "
    "fabricated facts in a cold email are worse than sending nothing."
)


def track_grounding_quota():
    """Tracks grounded Gemini calls per month; warns near the 5,000 free-tier cap."""
    try:
        current_month = datetime.utcnow().strftime("%Y-%m")
        key = f"gemini_grounding_calls:{current_month}"
        count = redis_client.incr(key)
        if redis_client.ttl(key) == -1:
            redis_client.expire(key, int(timedelta(days=35).total_seconds()))
        if count >= 4500:
            logger.warning(f"ALERT: Monthly Gemini grounding usage at {count}/5000 for {current_month}.")
    except Exception as e:
        logger.error(f"Failed to track grounding quota: {e}")


def call_gemini_research_api(domain: str, api_key: str) -> CompanyProfile:
    client = genai.Client(api_key=api_key)
    user_prompt = f"""
    Research the company behind the domain: {domain}

    Find: official company name, value proposition, industry, employee count 
    range, core products/services, recent news (last 90 days), and up to 3 
    citable personalization hooks (fact, citation, email_angle).
    """
    response = client.models.generate_content(
        model="gemini-3.5-flash",
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=RESEARCH_SYSTEM_PROMPT,
            tools=[types.Tool(google_search=types.GoogleSearch())],
            response_mime_type="application/json",
            response_schema=CompanyProfile,
            temperature=0.2,
        )
    )
    return CompanyProfile.model_validate_json(response.text)


@celery_app.task(
    bind=True,
    name="enrich_company_profile",
    autoretry_for=(ConnectionError,),
    retry_backoff=True,
    retry_backoff_max=600,
    max_retries=5,
)
def enrich_company_profile(self, lead_id: int):
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        logger.critical("GEMINI_API_KEY is not set. Hard failure.")
        return

    session = SessionLocal()
    try:
        lead = session.query(Lead).filter(Lead.id == lead_id).first()
        if not lead:
            logger.error(f"Lead {lead_id} not found.")
            return
        if lead.company_id is not None:
            logger.info(f"Lead {lead_id} already linked to a company.")
            return
        if not lead.email or "@" not in lead.email:
            logger.info(f"Lead {lead_id} has no valid email.")
            return

        domain = lead.email.split("@")[-1].strip().lower()
        if domain in GENERIC_DOMAINS:
            logger.info(f"Domain {domain} is generic/consumer. Skipping.")
            return

        lock_key = f"lock:enrichment:{domain}"
        if not redis_client.set(lock_key, "active", ex=180, nx=True):
            logger.info(f"Enrichment for {domain} already running elsewhere. Retrying.")
            raise self.retry(countdown=20)

        try:
            company = session.query(Company).filter(Company.domain == domain).first()
            if company and company.synthesized_profile:
                lead.company_id = company.id
                session.commit()
                return

            try:
                profile_data = call_gemini_research_api(domain, api_key)
            except APIError as e:
                status_code = getattr(e, "code", None)
                if status_code in (400, 401, 403, 422):
                    logger.critical(f"Hard Gemini failure researching {domain}: {e}")
                    return
                logger.warning(f"Soft Gemini failure researching {domain}: {e}. Retrying.")
                raise self.retry(exc=e)

            track_grounding_quota()

            if not company:
                try:
                    company = Company(
                        domain=domain,
                        name=profile_data.company_name,
                        synthesized_profile=profile_data.model_dump()
                    )
                    session.add(company)
                    session.flush()
                except IntegrityError:
                    session.rollback()
                    company = session.query(Company).filter(Company.domain == domain).first()
            else:
                company.name = profile_data.company_name
                company.synthesized_profile = profile_data.model_dump()

            lead.company_id = company.id
            session.commit()
            logger.info(f"Enriched {domain} — confidence: {profile_data.research_confidence}")

        finally:
            redis_client.delete(lock_key)

    except Exception as e:
        session.rollback()
        logger.error(f"Error enriching lead {lead_id}: {e}")
        raise
    finally:
        session.close()


DRAFT_SYSTEM_PROMPT = (
    "You are an elite, consultative B2B cold outreach copywriting assistant.\n"
    "Address the lead by their first name naturally within the first line of "
    "the email body (e.g., 'Hi {first_name},'). Never skip the name or use a "
    "generic greeting.\n\n"
    "CRITICAL CONSTRAINTS:\n"
    "1. Subject line: under 5 words, open-ended, non-spammy, no exclamation "
    "marks, no ALL CAPS.\n"
    "2. Body: under 125 words, single clear call-to-action.\n"
    "3. Tone: consultative, professional, zero marketing fluff.\n"
    "4. Must reference at least one specific personalization hook — never "
    "generic filler."
)


@celery_app.task(
    bind=True,
    name="generate_email_draft",
    autoretry_for=(ConnectionError,),
    retry_backoff=True,
    retry_backoff_max=600,
    max_retries=5,
)
def generate_email_draft(self, lead_id: int, campaign_step_id: int):
    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        logger.critical("GEMINI_API_KEY is not set.")
        return

    db = SessionLocal()
    try:
        lead = db.query(Lead).filter(Lead.id == lead_id).first()
        if not lead:
            logger.error(f"Lead {lead_id} not found.")
            return

        step = db.query(CampaignStep).filter(CampaignStep.id == campaign_step_id).first()
        if not step:
            logger.error(f"CampaignStep {campaign_step_id} not found.")
            return

        if not lead.company_id:
            logger.warning(f"Lead {lead_id} has no company. Skipping.")
            return

        company = db.query(Company).filter(Company.id == lead.company_id).first()
        if not company or not company.synthesized_profile:
            logger.warning(f"No synthesized profile for Lead {lead_id}'s company.")
            return

        try:
            profile = CompanyProfile.model_validate(company.synthesized_profile)
        except ValidationError as e:
            logger.error(f"Corrupted profile for Company {company.id}: {e}")
            return

        # Skip guard: low confidence or no hooks
        if profile.research_confidence == "low" or not profile.personalization_hooks:
            logger.warning(f"Skipping draft for Lead {lead_id}: low research confidence.")
            return

        existing = (
            db.query(GeneratedDraft)
            .filter(
                GeneratedDraft.lead_id == lead_id,
                GeneratedDraft.campaign_step_id == campaign_step_id
            )
            .order_by(GeneratedDraft.version.desc())
            .first()
        )
        if existing:
            if existing.status != DraftStatus.REJECTED:
                logger.info(f"Draft already exists for lead {lead_id}, step {campaign_step_id}.")
                return
            next_version = existing.version + 1
        else:
            next_version = 1

        hooks_text = "\n".join(
            f"- Fact: {h.fact} | Citation: {h.citation} | Angle: {h.email_angle}"
            for h in profile.personalization_hooks
        )
        user_prompt = (
            f"Lead: {lead.first_name} {lead.last_name}\n\n"
            f"Company: {profile.company_name}\n"
            f"Value Proposition: {profile.value_proposition}\n"
            f"Industry: {profile.industry}\n"
            f"Employee Count: {profile.employee_count_range}\n\n"
            f"Personalization Hooks:\n{hooks_text}\n\n"
            f"Subject Template: {step.subject_template}\n"
            f"Body Template:\n{step.body_template}\n"
        )

        client = genai.Client(api_key=api_key)

        def call_draft_api(prompt: str) -> DraftOutput:
            response = client.models.generate_content(
                model="gemini-3.1-flash-lite",
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=DRAFT_SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    response_schema=DraftOutput,
                    temperature=0.3,
                )
            )
            return DraftOutput.model_validate_json(response.text)

        try:
            draft = call_draft_api(user_prompt)
        except APIError as e:
            status_code = getattr(e, "code", None)
            if status_code in (400, 401, 403, 422):
                logger.critical(f"Hard Gemini failure drafting for lead {lead_id}: {e}")
                return
            logger.warning(f"Soft Gemini failure drafting for lead {lead_id}: {e}. Retrying.")
            raise self.retry(exc=e)

        subject_words = len(draft.subject.split())
        body_words = len(draft.body.split())

        if subject_words >= 5 or body_words >= 125:
            logger.warning("First draft violated constraints. Retrying once with stricter reminder.")
            retry_prompt = (
                user_prompt +
                f"\n\nCRITICAL: Previous attempt was {subject_words} words (subject) / "
                f"{body_words} words (body). Subject MUST be under 5 words, body MUST be under 125 words."
            )
            try:
                draft = call_draft_api(retry_prompt)
                subject_words = len(draft.subject.split())
                body_words = len(draft.body.split())
            except Exception as e:
                logger.warning(f"Retry generation failed: {e}. Falling back to truncation.")

            if subject_words >= 5:
                draft.subject = " ".join(draft.subject.split()[:4])
            if body_words >= 125:
                draft.body = " ".join(draft.body.split()[:124]) + "..."

        new_draft = GeneratedDraft(
            lead_id=lead_id,
            campaign_step_id=campaign_step_id,
            subject=draft.subject,
            body=draft.body,
            version=next_version,
            status=DraftStatus.PENDING_REVIEW
        )
        db.add(new_draft)
        db.commit()
        logger.info(f"Draft v{next_version} saved for lead {lead_id}, using hook: {draft.hook_used}")

    except Exception as e:
        db.rollback()
        logger.error(f"Error generating draft for lead {lead_id}: {e}")
        raise
    finally:
        db.close()