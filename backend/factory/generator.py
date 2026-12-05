import importlib.util
import json
from pathlib import Path
from tempfile import NamedTemporaryFile


TEMPLATE = Path(__file__).resolve().parents[1] / "templates" / "vegetation_rule.py.tmpl"


def write_json(path, payload):
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, delete=False) as file:
        temporary = Path(file.name)
        try:
            json.dump(payload, file, indent=2, allow_nan=False)
            file.close()
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def generate(directory, specification):
    requirements = specification.model_dump(mode="json", exclude_none=True)
    write_json(directory / "requirements.json", requirements)
    write_json(directory / "app_config.json", {"build_id": directory.name, **requirements})
    code = TEMPLATE.read_text(encoding="utf-8").format(
        threshold=repr(specification.decline_threshold),
    )
    (directory / "vegetation_rule.py").write_text(code, encoding="utf-8")


def load_rule(directory, name="vegetation_rule"):
    spec = importlib.util.spec_from_file_location(
        f"{name}_{directory.name}", directory / f"{name}.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.evaluate
