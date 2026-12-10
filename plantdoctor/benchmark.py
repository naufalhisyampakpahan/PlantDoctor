"""Evaluate binary diagnostic decisions, preserving abstentions."""
from dataclasses import dataclass
from typing import Iterable, Optional

@dataclass(frozen=True)
class Metrics:
    tp: int
    fp: int
    tn: int
    fn: int
    abstain_normal: int
    abstain_fault: int

    @property
    def coverage(self) -> Optional[float]:
        total = self.tp + self.fp + self.tn + self.fn + self.abstain_normal + self.abstain_fault
        return (self.tp + self.fp + self.tn + self.fn) / total if total else None

    @property
    def recall(self) -> Optional[float]:
        total = self.tp + self.fn + self.abstain_fault
        return self.tp / total if total else None

    @property
    def false_alarm_rate(self) -> Optional[float]:
        total = self.fp + self.tn + self.abstain_normal
        return self.fp / total if total else None

def evaluate(samples: Iterable[tuple[bool, str]]) -> Metrics:
    """Score (injected fault label, diagnostic status) pairs."""
    counts = [0] * 6
    for fault, status in samples:
        if type(fault) is not bool:
            raise ValueError("Fault label must be boolean")
        if status == "imbalance":
            index = 0 if fault else 1
        elif status == "consistent":
            index = 3 if fault else 2
        elif status == "out_of_scope":
            index = 5 if fault else 4
        else:
            raise ValueError("Unknown diagnostic status")
        counts[index] += 1
    return Metrics(*counts)
