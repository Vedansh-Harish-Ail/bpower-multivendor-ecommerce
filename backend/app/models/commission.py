from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
from typing import Optional

from sqlalchemy import DateTime, ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base


class SettlementStatus(str, Enum):
    PENDING = "pending"
    SETTLED = "settled"


class Commission(Base):
    """Platform commission & vendor payout calculation per order item."""

    __tablename__ = "commissions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    order_item_id: Mapped[int] = mapped_column(
        ForeignKey("order_items.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    vendor_id: Mapped[int] = mapped_column(ForeignKey("vendors.id", ondelete="RESTRICT"), index=True, nullable=False)
    gross_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    commission_rate: Mapped[Decimal] = mapped_column(Numeric(5, 4), nullable=False)
    commission_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    vendor_payable: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    settlement_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default=SettlementStatus.PENDING.value, index=True
    )
    settled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    order_item = relationship("OrderItem", back_populates="commission")
    vendor = relationship("Vendor", back_populates="commissions")
