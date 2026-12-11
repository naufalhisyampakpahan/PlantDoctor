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
    insufficient_evidence_normal: int = 0
    insufficient_evidence_fault: int = 0

    @property
    def out_of_scope_normal(self) -> int:
        return self.abstain_normal - self.insufficient_evidence_normal

    @property
    def out_of_scope_fault(self) -> int:
        return self.abstain_fault - self.insufficient_evidence_fault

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
    """Score (independent fault label, diagnostic status) pairs."""
    counts = [0] * 8
    for fault, status in samples:
        if type(fault) is not bool:
            raise ValueError("Fault label must be boolean")
        if status == "imbalance":
            index = 0 if fault else 1
        elif status == "consistent":
            index = 3 if fault else 2
        elif status in ("out_of_scope", "insufficient_evidence"):
            index = 5 if fault else 4
            if status == "insufficient_evidence":
                counts[7 if fault else 6] += 1
        else:
            raise ValueError("Unknown diagnostic status")
        counts[index] += 1
    return Metrics(*counts)
