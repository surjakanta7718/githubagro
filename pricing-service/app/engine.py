"""Pure, deterministic reference valuation. All money uses Decimal."""
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP, localcontext
from math import exp
from statistics import median

D = Decimal
VERSION = "1.0.0"
MAX_AGE_DAYS = 7
MIN_MARKETS = 3

class PricingError(ValueError):
    pass

def number(value, label, low, high):
    try:
        if isinstance(value, bool):
            raise ValueError()
        n = D(str(value))
        if not n.is_finite() or not D(str(low)) <= n <= D(str(high)):
            raise ValueError()
        return n
    except (ValueError, ArithmeticError, TypeError):
        raise PricingError("Invalid " + label) from None

def timestamp(value):
    try:
        t = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if t.tzinfo is None:
            raise ValueError()
        return t.astimezone(timezone.utc)
    except (ValueError, TypeError, AttributeError):
        raise PricingError("Invalid observation timestamp") from None

def weighted_median(items):
    ordered = sorted(items, key=lambda x: x[0])
    half = sum(w for _, w in ordered) / 2
    running = 0
    for index, (price, weight) in enumerate(ordered):
        running += weight
        if running == half and index + 1 < len(ordered):
            return (price + ordered[index + 1][0]) / 2
        if running > half:
            return price
    return ordered[-1][0]

def money(value):
    return str(value.quantize(D("0.01"), rounding=ROUND_HALF_UP))

def calculate(payload, now=None):
    with localcontext() as ctx:
        ctx.prec = 34
        return _calculate(payload, now or datetime.now(timezone.utc))

def _calculate(payload, now):
    qty = number(payload["quantityKg"], "quantity", "0.001", 1000000)
    actual = number(payload["actualMoisturePct"], "actual moisture", 0, 40)
    standard = number(payload["referenceMoisturePct"], "reference moisture", 0, 40)
    impurity = number(payload["actualForeignMatterPct"], "foreign matter", 0, 30)
    reference_impurity = number(payload["referenceForeignMatterPct"], "reference foreign matter", 0, 30)
    # Rejection limits are supplied by a reviewed policy, not learned from prices.
    max_moisture = number(payload["maxMoisturePct"], "moisture limit", standard, 40)
    max_impurity = number(payload["maxForeignMatterPct"], "foreign matter limit", reference_impurity, 30)
    if actual > max_moisture or impurity > max_impurity:
        raise PricingError("Quality exceeds policy limits; manual review required")
    latest = {}
    for row in payload["observations"]:
        t = timestamp(row["observedAt"])
        age = (now - t).total_seconds() / 86400
        if age < 0 or age > MAX_AGE_DAYS:
            continue
        p = number(row["price"], "market price", "0.01", 10000000)
        units = {"kg": D(1), "quintal": D(100), "tonne": D(1000)}
        if row["unit"] not in units:
            raise PricingError("Unsupported price unit")
        p /= units[row["unit"]]
        distance = number(row["distanceKm"], "distance", 0, 1000)
        weight = D(str(exp(-age / 3 - float(distance) / 100)))
        market = row["marketId"].strip().casefold()
        if not market:
            raise PricingError("Market identifier required")
        if market not in latest or t > latest[market][0]:
            latest[market] = (t, p, weight)
        elif t == latest[market][0] and (p, weight) != latest[market][1:]:
            raise PricingError("Conflicting observations for market and timestamp")
    if len(latest) < MIN_MARKETS:
        raise PricingError("At least three distinct recent comparable markets required")
    prices = [x[1] for x in latest.values()]
    center = median(prices)
    mad = median(abs(p - center) for p in prices)
    flagged = []
    for market, (_, p, _) in latest.items():
        if (mad and abs(D("0.6745") * (p - center) / mad) > D("3.5")) or (not mad and p != center):
            flagged.append(market)
    # Flag rather than silently delete potential genuine price movements.
    reference = weighted_median([(p, w) for _, p, w in latest.values()])
    # Assumes moisture is measured on cleaned grain, and both lots share the same reference basis.
    factor = (100 - impurity) / (100 - reference_impurity) * (100 - actual) / (100 - standard)
    equivalent = qty * factor
    rate = (reference * factor).quantize(D("0.01"), rounding=ROUND_HALF_UP)
    return {
        "engineVersion": VERSION,
        "currency": "INR", "unit": "kg",
        "marketReferenceRate": money(reference),
        "normalizedWeightKg": str(equivalent.quantize(D("0.001"), rounding=ROUND_HALF_UP)),
        "normalizedRate": money(rate),
        "grossAmount": money(rate * qty),
        "marketCount": len(latest),
        "flaggedMarkets": sorted(flagged),
        "requiresReview": True,
        "referenceSpread": {"min": money(min(prices)), "max": money(max(prices))},
        "physicalFactor": str(factor.quantize(D("0.000001"), rounding=ROUND_HALF_UP)),
        "calculatedAt": now.isoformat(),
        "warnings": ["Reference spread is not a calibrated prediction interval", "Preview only; verify crop comparability and quality policy", "No processing cost, safety clearance, logistics or ML adjustment applied"]
    }
