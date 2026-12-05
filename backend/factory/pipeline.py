import logging

from openai import APIError
from pydantic import ValidationError

from backend.agents import qa, requirements
from backend.schemas import MonitorSpec
from backend.monitoring import build as monitoring
from backend.factory import delivery, generator, runner, sources

ARTIFACTS = (
    "requirements.json", "app_config.json", "vegetation_rule.py",
    "test_cases.json", "qa_results.json", "sources.json",
)
logger = logging.getLogger(__name__)


def set_status(directory, status, error=None):
    previous = generator.read_json(directory / "status.json")["status"] if status == "failed" else None
    generator.write_json(directory / "status.json", {
        "pipeline_version": 2, "id": directory.name, "status": status, "error": error, "failed_stage": previous,
    })


def execute(directory, customer_request, dataset_path):
    try:
        set_status(directory, "generating_requirements")
        specification = requirements.extract(customer_request)
        set_status(directory, "generating_application")
        if isinstance(specification, MonitorSpec):
            monitoring.build(directory, customer_request, specification, set_status)
            return
        generator.generate(directory, specification)
        set_status(directory, "preparing_observations")
        sources.prepare(directory, specification, customer_request, dataset_path)
        set_status(directory, "generating_tests")
        cases = qa.generate(specification)
        generator.write_json(directory / "test_cases.json", [case.model_dump() for case in cases])
        set_status(directory, "running_tests")
        results = runner.run(generator.load_rule(directory), specification.decline_threshold, cases)
        generator.write_json(directory / "qa_results.json", results)
        if results["passed"]:
            set_status(directory, "packaging_application")
            delivery.package(directory)
            set_status(directory, "completed")
        else:
            set_status(directory, "failed", "One or more rule tests failed. See QA results.")
    except (ValidationError, APIError) as exc:
        set_status(directory, "failed", f"Agent request failed or returned invalid data ({type(exc).__name__}).")
    except (ValueError, RuntimeError) as exc:
        set_status(directory, "failed", str(exc))
    except Exception:
        logger.exception("Unexpected build failure for %s", directory.name)
        set_status(directory, "failed", "An unexpected backend error interrupted the build.")
