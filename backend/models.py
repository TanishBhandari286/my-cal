import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, LargeBinary, String, Table, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, nullable=False, index=True)
    ai_provider = Column(String, nullable=False, server_default="openai")  # "openai" | "deepseek"
    ai_api_key_encrypted = Column(Text, nullable=True)

    google_id = Column(String, unique=True, nullable=True, index=True)
    name = Column(String, nullable=True)
    picture = Column(String, nullable=True)
    google_access_token_encrypted = Column(Text, nullable=True)
    google_refresh_token_encrypted = Column(Text, nullable=True)
    google_token_expires_at = Column(DateTime(timezone=True), nullable=True)
    google_sync_token = Column(Text, nullable=True)
    google_last_synced_at = Column(DateTime(timezone=True), nullable=True)

    # Custom email banner (overrides the app's default in every lifecycle email).
    # Stored as bytes rather than in object storage — small (capped ~200KB), 1:1 with
    # the user row, and served straight back out through /api/public/banner/{user_id}.
    banner_image = Column(LargeBinary, nullable=True)
    banner_content_type = Column(String, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String, nullable=False)  # "user" | "assistant"
    content = Column(Text, nullable=False)
    actions = Column(JSONB, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


event_contacts = Table(
    "event_contacts",
    Base.metadata,
    Column("event_id", UUID(as_uuid=True), ForeignKey("events.id", ondelete="CASCADE"), primary_key=True),
    Column("contact_id", UUID(as_uuid=True), ForeignKey("contacts.id", ondelete="CASCADE"), primary_key=True),
)


class Event(Base):
    __tablename__ = "events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    start_time = Column(DateTime(timezone=True), nullable=False)
    end_time = Column(DateTime(timezone=True), nullable=False)
    location = Column(String, nullable=True)
    meet_link = Column(String, nullable=True)
    color = Column(String, default="#3B82F6")
    pre_meeting_reminder_sent = Column(Boolean, nullable=False, server_default="false")
    thank_you_sent = Column(Boolean, nullable=False, server_default="false")
    completion_status = Column(String, nullable=False, server_default="pending")  # "pending" | "completed" | "missed"
    google_event_id = Column(String, nullable=True, index=True)
    google_calendar_id = Column(String, nullable=True, server_default="primary")
    google_updated_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    contacts = relationship("Contact", secondary=event_contacts, back_populates="events", lazy="selectin")


class Contact(Base):
    __tablename__ = "contacts"
    __table_args__ = (UniqueConstraint("user_id", "email", name="uq_contacts_user_id_email"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False)
    phone = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    events = relationship("Event", secondary=event_contacts, back_populates="contacts", lazy="selectin")
