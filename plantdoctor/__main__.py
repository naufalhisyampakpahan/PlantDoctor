import json
from .core import Reading, diagnose

for name, reading in [('balanced', Reading(2, 2, 80, 60, 20, 40)),
                      ('synthetic sensor bias', Reading(2, 2, 80, 60, 20, 37))]:
    print(json.dumps({'scenario': name, **diagnose(reading)}, indent=2))
