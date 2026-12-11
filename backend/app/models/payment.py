from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum

from sqlalchemy import Boolean, DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class PaymentStatus(str, Enum):
    SUCCESS = "success"
    FAILED = "failed"


class Payment(Base):
    """Simulated payment record linked 1-to-1 with an Order."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id", ondelete="CASCADE"), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(50), nullable=False, default="simulated_card")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default=PaymentStatus.SUCCESS.value)
    transaction_ref: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    order = relationship("Order", back_populates="payment")
