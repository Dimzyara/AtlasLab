"""Read an Atlas A2 request from stdin and return proposals on stdout."""

import json
import re
import sys
from datetime import datetime


MAX_INPUT = 512 * 1024
MAX_OUTPUT = 1024 * 1024
MAX_ITEMS = 4096
MAX_TEXT = 4096
ISO_UTC = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{3})?(Z|\+00:00)")
PROPOSAL_REASON = "Актуальные подтверждённые наблюдения источников с наивысшим приоритетом согласуются."


def require(condition):
    if not condition:
        raise ValueError("Invalid request")


def unique_properties(pairs):
    record = dict(pairs)
    require(len(record) == len(pairs))
    return record


def fields(record, names):
    require(type(record) is dict and record.keys() == set(names.split()))
    return record


def bounded_text(value):
    require(type(value) is str and value.strip() and len(value.encode("utf-16-le")) <= MAX_TEXT * 2)
    return value


def utc_date(value):
    require(type(value) is str and ISO_UTC.fullmatch(value))
    return datetime.fromisoformat(value)


def rows(value, names):
    require(type(value) is list and len(value) <= MAX_ITEMS)
    for row in value:
        yield fields(row, names)


def store_unique(index, key, value):
    require(key not in index)
    index[key] = value


def read_request():
    encoded = sys.stdin.buffer.read(MAX_INPUT + 1)
    require(0 < len(encoded) <= MAX_INPUT)
    request = fields(json.loads(encoded.decode("utf-8"), object_pairs_hook=unique_properties),
                     "protocolVersion jobId baseId operation modelVersion profile data")
    require(type(request["protocolVersion"]) is int and request["protocolVersion"] == 1)
    require(type(request["modelVersion"]) is int and request["modelVersion"] == 2)
    require(request["operation"] == "analyze-crm" and request["profile"] == "crm")
    bounded_text(request["jobId"])
    bounded_text(request["baseId"])
    fields(request["data"], "asOf bindings snapshots rules observations decisions")
    return request


def index_inputs(data, as_of):
    bindings = {}
    for row in rows(data["bindings"], "id sourceId entityKey"):
        entity = bounded_text(row["entityKey"])
        require(entity.startswith(("o:", "r:")) and len(entity) > 2)
        store_unique(bindings, bounded_text(row["id"]), (bounded_text(row["sourceId"]), entity))

    snapshots = {}
    for row in rows(data["snapshots"], "id sourceId observedAt importedAt"):
        imported = utc_date(row["importedAt"])
        observed = utc_date(row["observedAt"]) if row["observedAt"] is not None else None
        require(observed is None or observed <= imported)
        store_unique(snapshots, bounded_text(row["id"]), (bounded_text(row["sourceId"]), observed, imported))

    rules = {}
    for row in rows(data["rules"], "id priority ttlDays"):
        ttl = row["ttlDays"]
        require(type(ttl) is int and 1 <= ttl <= 36500)
        require(type(row["priority"]) is list and len(row["priority"]) <= MAX_ITEMS)
        ranks = {}
        for rank, source in enumerate(row["priority"]):
            store_unique(ranks, bounded_text(source), rank)
        store_unique(rules, bounded_text(row["id"]), (ranks, ttl * 86400))

    decided = set()
    historical = {}
    for row in rows(data["decisions"], "entityKey field value decidedAt"):
        key = (bounded_text(row["entityKey"]), bounded_text(row["field"]))
        date = utc_date(row["decidedAt"])
        value = bounded_text(row["value"])
        decided.add(key)
        if date <= as_of and (key not in historical or date >= historical[key][0]):
            historical[key] = (date, value)

    return bindings, snapshots, rules, decided, historical


def collect_observations(data, bindings, snapshots, rules, as_of):
    groups = {}
    errors = []
    ids = set()
    for row in rows(data["observations"], "id bindingId snapshotId field value certainty"):
        record_id = bounded_text(row["id"])
        require(record_id not in ids)
        ids.add(record_id)
        binding_id = bounded_text(row["bindingId"])
        binding = bindings.get(binding_id)
        snapshot = snapshots.get(bounded_text(row["snapshotId"]))
        field = bounded_text(row["field"])
        value = bounded_text(row["value"])
        certainty = row["certainty"]
        require(certainty in ("confirmed", "hypothesis", "unknown"))
        if binding is None:
            code = "unknown-binding"
        elif snapshot is None:
            code = "unknown-snapshot"
        elif field not in rules:
            code = "unknown-field"
        elif binding[0] != snapshot[0]:
            code = "source-mismatch"
        else:
            source, entity = binding
            _, observed, imported = snapshot
            if imported <= as_of:
                groups.setdefault((entity, field), []).append((record_id, binding_id, source, observed, value, certainty))
            continue
        errors.append({"recordId": record_id, "code": code})
    errors.sort(key=lambda item: item["recordId"])
    return groups, errors


def analyze(request):
    data = request["data"]
    as_of = utc_date(data["asOf"])
    bindings, snapshots, rules, decided, historical = index_inputs(data, as_of)
    groups, errors = collect_observations(data, bindings, snapshots, rules, as_of)
    proposals = []
    conflicts = []
    for key, group in sorted(groups.items()):
        entity, field = key
        newest = {}
        for _, binding, _, observed, _, _ in group:
            if observed is not None:
                newest[binding] = max(observed, newest.get(binding, observed))
        active = [row for row in group if row[3] is None or row[3] == newest[row[1]]]
        values = {row[4] for row in active}
        if key in historical:
            values.add(historical[key][1])
        if len(values) > 1:
            conflicts.append({"entityKey": entity, "field": field, "values": sorted(values),
                              "basis": sorted(row[0] for row in active)})
            continue
        if key in decided:
            continue
        ranks, ttl_seconds = rules[field]
        eligible = [row for row in active if row[5] == "confirmed" and row[3] is not None
                    and (as_of - row[3]).total_seconds() < ttl_seconds]
        if not eligible:
            continue
        best_rank = min(ranks.get(row[2], len(ranks)) for row in eligible)
        basis = sorted(row[0] for row in eligible if ranks.get(row[2], len(ranks)) == best_rank)
        proposals.append({"entityKey": entity, "field": field, "value": eligible[0][4], "basis": basis,
                          "reason": PROPOSAL_REASON})
    return {
        "protocolVersion": 1,
        "jobId": request["jobId"],
        "baseId": request["baseId"],
        "proposals": proposals,
        "conflicts": conflicts,
        "stats": {"records": len(data["observations"]), "proposed": len(proposals),
                  "conflicts": len(conflicts), "errors": len(errors)},
        "errors": errors,
    }


def main():
    if len(sys.argv) != 1:
        return 2
    try:
        result = analyze(read_request())
        output = json.dumps(result, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
        require(len(output) <= MAX_OUTPUT)
    except (ValueError, RecursionError, OverflowError):
        return 2
    sys.stdout.buffer.write(output)
    return 0


if __name__ == "__main__":
    sys.exit(main())
