"""Shared fixtures.

The unit tests import real service modules rather than copies, which means
six different folders all contain a package called `app`. Loading one
without the others leaking in takes a little care: `load()` strips every
other service folder off `sys.path` and evicts any previously imported
`app.*` module before importing.

This is a test-harness convenience and nothing more. The services never
import each other; that is the whole point of them.
"""

from __future__ import annotations

import importlib
import os
import sys
from pathlib import Path

import pytest

SERVICES_ROOT = Path(os.environ.get("SERVICES_ROOT", "/app/services"))
if not SERVICES_ROOT.exists():  # running outside the container
    SERVICES_ROOT = Path(__file__).resolve().parent.parent / "services"

ALL_SERVICE_PATHS = {str(path) for path in SERVICES_ROOT.iterdir() if path.is_dir()}

__all__ = ["SERVICES_ROOT", "load"]


def load(service: str, module: str):
    """Import `app.<module>` from exactly one service."""
    target = str(SERVICES_ROOT / service)
    if target not in ALL_SERVICE_PATHS:
        raise ValueError(f"unknown service: {service}")

    # Take every service folder off the path, then put back only this one,
    # so `import app.x` cannot resolve against a sibling service.
    sys.path[:] = [entry for entry in sys.path if entry not in ALL_SERVICE_PATHS]
    sys.path.insert(0, target)

    for name in [n for n in sys.modules if n == "app" or n.startswith("app.")]:
        del sys.modules[name]

    return importlib.import_module(f"app.{module}")


@pytest.fixture
def gateway_url() -> str:
    return os.environ.get("GATEWAY_URL", "http://localhost:8000")
