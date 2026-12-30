#!/usr/bin/env python3
"""scan() on what looks like an IPv6 address: code passes, addresses do not."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from allowlist import Leak, scan  # noqa: E402

PASS = [
    ".la-fold > summary::marker {", "p::after{", "std::vector",
    "li::first-letter", "11:26:13", "localhost:8080", "2001:db8::12",
]
# Built here so that this file holds no address either.
j = ":".join
LEAK = [
    j(["2607", "f8b0", "", "1"]), j(["fe80", "", "1"]), j(["2607", "f8b0", "4004", "c07"]),
    "p::after{} " + j(["2607", "f8b0", "", "2"]),
]


def leaks(value):
    try:
        scan(value, "test")
    except Leak:
        return True
    return False


bad = [v for v in PASS if leaks(v)] + [v for v in LEAK if not leaks(v)]
print(f"{len(PASS) + len(LEAK) - len(bad)} passed, {len(bad)} failed", *bad, sep="\n")
sys.exit(bool(bad))
