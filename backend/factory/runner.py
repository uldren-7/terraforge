import math

from backend.schemas import TestCase


def fixed_cases(threshold):
    # Subtracting from zero preserves the exact threshold when it fits in NDVI range.
    earlier = max(0.0, threshold - 1.0)
    return [
        TestCase(description="Inclusive boundary", earlier=earlier,
                 later=earlier - threshold, expected_alert=True),
        TestCase(description="Decline below threshold", earlier=0,
                 later=-threshold / 2, expected_alert=False),
        TestCase(description="Reference decline of 0.15", earlier=0.5,
                 later=0.35, expected_alert=threshold <= 0.15),
        TestCase(description="Vegetation increases", earlier=-0.25,
                 later=0.25, expected_alert=False),
        TestCase(description="Unchanged vegetation", earlier=0.5,
                 later=0.5, expected_alert=False),
        TestCase(description="Maximum possible decline", earlier=1,
                 later=-1, expected_alert=True),
    ]


def run(evaluate, threshold, generated_cases):
    results = []
    for source, cases in (("fixed", fixed_cases(threshold)), ("agent", generated_cases)):
        for case in cases:
            actual_delta, actual_alert = evaluate(case.earlier, case.later)
            expected_delta = case.later - case.earlier
            results.append({
                **case.model_dump(), "source": source,
                "expected_delta": expected_delta, "actual_delta": actual_delta,
                "actual_alert": actual_alert,
                "passed": actual_alert == case.expected_alert
                and math.isclose(actual_delta, expected_delta, abs_tol=1e-12),
            })
    passed = sum(result["passed"] for result in results)
    return {
        "passed": passed == len(results),
        "summary": {"total": len(results), "passed": passed, "failed": len(results) - passed},
        "results": results,
    }
