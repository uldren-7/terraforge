import os
from functools import lru_cache

from openai import OpenAI


@lru_cache
def client():
    if not os.environ.get("OPENAI_API_KEY"):
        raise RuntimeError("OpenAI API key is missing. Set OPENAI_API_KEY in .env.")
    return OpenAI(timeout=35, max_retries=1)


def model():
    return os.getenv("OPENAI_MODEL", "gpt-6.2-sol")


def parse(instructions, input_text, schema):
    response = client().responses.parse(
        model=model(),
        instructions=instructions,
        input=input_text,
        text_format=schema,
        store=False,
    )
    if response.status != "completed" or response.output_parsed is None:
        raise ValueError("OpenAI did not return a complete structured response.")
    return response.output_parsed


if __name__ == "__main__":
    from dotenv import load_dotenv
    from openai import APIError

    load_dotenv()
    try:
        client().models.retrieve(model())
        print(f"Model is visible to this API account: {model()}")
    except APIError as exc:
        raise SystemExit(f"Model check failed ({type(exc).__name__}).") from None
    except RuntimeError as exc:
        raise SystemExit(str(exc)) from None
