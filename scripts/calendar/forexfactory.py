# SPDX-License-Identifier: GPL-3.0-only
# Openfund integration runner for the GPL-3.0 Forex Factory scraper.
# This file and the separately invoked scraper are conveyed under GPL-3.0.
"""Real Forex Factory retrieval. No saved/demo events and no access bypass."""
import argparse
import hashlib
import json
import sys
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from urllib.error import HTTPError
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parents[2]
VENDOR = ROOT / "third_party" / "forexfactory-scraper"
sys.path.insert(0, str(VENDOR))
from src.forexfactory.providers.forexfactory_export import ForexFactoryExportProvider
from src.forexfactory.providers.forexfactory_html import ForexFactoryHtmlProvider
from src.forexfactory.normalizer import normalize_events
from src.forexfactory.providers import forexfactory_html, forexfactory_export
from src.forexfactory.providers.http import HttpResult, classify_http_calendar, extract_title
from src.forexfactory.providers.base import ProviderError

EXPORT = "https://nfs.faireconomy.media/ff_calendar_thisweek.json"
LIMIT = 2 * 1024 * 1024


def source_timezone(html):
    """Require explicit source IANA metadata; never infer timezone from caller IP."""
    names = set(re.findall(r'''\btimezone_name["']?\s*[:=]\s*["']([A-Za-z0-9_/+\-]{1,64})["']''', html))
    if not names and re.search(r'''(?:timezone|time_zone|timeZone)["']?\s*[:=]\s*["'](?:UTC|Etc/UTC)["']''', html):
        names.add("UTC")
    if len(names) == 1:
        name = next(iter(names))
        try:
            ZoneInfo(name)
            return name
        except (ZoneInfoNotFoundError, ValueError):
            pass
    raise ProviderError("source_timezone_unverified", "HTML source did not establish a unique supported timezone")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None


def fetch_url(url, headers=None, timeout=15):
    if not (url == EXPORT or url.startswith("https://www.forexfactory.com/calendar?week=")):
        raise RuntimeError("Unapproved scraper destination")
    request = Request(url, headers={"Accept": "application/json,text/html", "User-Agent": "Openfund-Calendar/0.9.4 (+https://github.com/algomanlife/openfund)"})
    try:
        response = build_opener(NoRedirect).open(request, timeout=min(timeout, 15))
    except HTTPError as error:
        response = error
    with response:
        body = response.read(LIMIT + 1)
        if len(body) > LIMIT:
            raise RuntimeError("Provider response exceeds limit")
        result = HttpResult(url, response.code, response.geturl(), response.headers.get("Content-Type", ""), body.decode("utf-8", "replace"))
        if url != EXPORT and response.code >= 300:
            raise ProviderError("upstream_http_" + str(response.code), "Forex Factory HTML returned HTTP " + str(response.code))
        if url != EXPORT:
            issue = classify_http_calendar(result)
            if issue:
                raise ProviderError(issue, "Forex Factory HTML returned " + issue)
        if url != EXPORT:
            source_timezone(result.text)
        return result


# Supply bounded transport and source-confirmed timezone at adapter seams.
# The separately documented upstream patch only changes diagnostic body text.
forexfactory_html.fetch_url = fetch_url
forexfactory_export.fetch_url = fetch_url
_parse_calendar_html = forexfactory_html.parse_calendar_html


# The days the last parsed page actually showed: (timezone, sorted local dates).
page_days = None


def source_days(html, zone):
    """Local dates the page declares, including days without an event."""
    tz = ZoneInfo(zone)
    return sorted({datetime.fromtimestamp(int(value), tz).date()
                   for value in re.findall(r'''data-day-dateline=["'](\d{9,11})["']''', html)})


def page_window(week, week_end, start, end):
    """The instants one page proves, or None. The page must show the requested
    week as seven consecutive days; a shorter or different page proves nothing."""
    if page_days is None:
        return None
    zone, days = page_days
    if days != [week.date() + timedelta(days=n) for n in range(7)]:
        return None
    # The upstream provider keeps local dates up to week_end only.
    last = min(days[-1], week_end.date())
    midnight = lambda day: datetime(day.year, day.month, day.day, tzinfo=ZoneInfo(zone)).astimezone(timezone.utc)
    low, high = max(start, midnight(days[0])), min(end, midnight(last + timedelta(days=1)))
    return (low, high) if low < high else None


def parse_source_html(html, base_url, fallback_date, _requested_timezone):
    global page_days
    zone = source_timezone(html)
    page_days = (zone, source_days(html, zone))
    return _parse_calendar_html(html, base_url, fallback_date.replace(tzinfo=ZoneInfo(zone)), zone)


forexfactory_html.parse_calendar_html = parse_source_html


def normalize_timed_html_events(events, tzname, default_source=""):
    # Date ranges, tentative releases and all-day labels have no exact instant.
    # Do not let dateutil guess an offset from strings such as "18th-24th" or
    # invent midnight for them. Coverage remains explicitly incomplete.
    clock = re.compile(r"^(?:(?:0?[1-9]|1[0-2]):[0-5][0-9](?:am|pm)|(?:[01]?[0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?)$", re.I)
    timed = [row for row in events if clock.fullmatch(str(row.get("time", "")).strip())]
    return normalize_events(timed, tzname, default_source=default_source)


forexfactory_html.normalize_events = normalize_timed_html_events


def verify_source():
    manifest = json.loads((VENDOR / "PROVENANCE.json").read_text())
    for name, digest in manifest["files"].items():
        if hashlib.sha256((VENDOR / name).read_bytes()).hexdigest() != digest:
            raise RuntimeError("Pinned scraper integrity failed: " + name)


def retrieve(start, end, historical=True):
    """The ordinary public export is independent of the HTML site's access.
    Never solve challenges, spoof cookies or call private/export mirrors."""
    global page_days
    events, observations, windows = [], [], []
    try:
        response = fetch_url(EXPORT)
        if response.status_code >= 300:
            observations.append({"source": EXPORT, "status": response.status_code, "reason": "upstream_access_restricted"})
        else:
            if "json" not in response.content_type.lower():
                raise RuntimeError("Export did not return JSON")
            raw = ForexFactoryExportProvider(export_format="json")._parse_json(response.text)
            # Reject ambiguous dates before the upstream normalizer can guess.
            raw = [row for row in raw if isinstance(row.get("datetime"), str) and
                   (row["datetime"].endswith("Z") or row["datetime"][-6:-5] in ["+", "-"])]
            for row in raw:
                for key in ["actual", "forecast", "previous"]:
                    if row.get(key) is not None:
                        row[key] = str(row[key])
            parsed = normalize_events(raw, "UTC", default_source="forexfactory-export")
            events.extend(parsed)
            observations.append({"source": EXPORT, "status": response.status_code, "events": len(parsed)})
            # The export states no boundaries: it proves the span between its
            # first and last event and nothing beyond.
            instants = sorted(datetime.fromisoformat(row["datetime_utc"]) for row in parsed if row.get("datetime_utc"))
            if instants and max(start, instants[0]) < min(end, instants[-1]):
                windows.append({"source": "forexfactory-export", "from": max(start, instants[0]).isoformat(), "to": min(end, instants[-1]).isoformat()})
    except HTTPError as error:
        observations.append({"source": EXPORT, "status": error.code, "reason": "upstream_access_restricted"})
    except Exception as error:
        observations.append({"source": EXPORT, "reason": type(error).__name__, "detail": str(error)[:200]})
    if historical:
        # Keep successful real weeks when a later page is unavailable. Stop on
        # the first restriction/error rather than retrying or bypassing it.
        for week in forexfactory_html.iter_weeks(start, end - timedelta(microseconds=1)):
            source = "https://www.forexfactory.com/calendar?week=" + forexfactory_html._ff_date(week)
            page_days = None
            try:
                week_end = min(week + timedelta(days=7), end) - timedelta(microseconds=1)
                parsed = ForexFactoryHtmlProvider(timeout=10).fetch_events(week, week_end, "UTC")
                events.extend(parsed)
                observations.append({"source": source, "status": 200, "events": len(parsed)})
                window = page_window(week, week_end, start, end) if parsed else None
                if window:
                    windows.append({"source": "forexfactory-html", "from": window[0].isoformat(), "to": window[1].isoformat()})
            except Exception as error:
                reason = getattr(error, "reason", type(error).__name__)
                observations.append({"source": source, "reason": reason if isinstance(reason, str) else type(reason).__name__, "detail": str(error)[:200]})
                break
    selected = {}
    for event in events:
        try:
            instant = datetime.fromisoformat(event["datetime_utc"].replace("Z", "+00:00"))
        except (KeyError, ValueError):
            continue
        if not start <= instant < end or not event.get("event") or len(event.get("currency", "")) != 3:
            continue
        key = (event["datetime_utc"], event["currency"], event["event"])
        # Preserve export observations when HTML has no revised value.
        previous = selected.get(key, {})
        selected[key] = {**event, **{k: previous[k] for k in ["actual", "forecast", "previous"] if not event.get(k) and previous.get(k)}}
    return {
        "version": 1, "source": {"name": "Forex Factory", "url": "https://www.forexfactory.com/calendar"},
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds"),
        "coverage": {"from": start.isoformat(), "to": end.isoformat(), "complete": False},
        "events": list(selected.values()), "retrieval": observations,
        # Windows that were really retrieved; trading-rule coverage uses only these.
        "windows": windows,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--from", dest="start", required=True)
    parser.add_argument("--to", dest="end", required=True)
    parser.add_argument("--export-only", action="store_true")
    parser.add_argument("--evidence")
    args = parser.parse_args()
    start = datetime.fromisoformat(args.start).replace(tzinfo=timezone.utc)
    end = datetime.fromisoformat(args.end).replace(tzinfo=timezone.utc)
    if not timedelta(0) < end - start <= timedelta(days=93):
        parser.error("Use an explicit range of at most 93 days")
    verify_source()
    result = retrieve(start, end, not args.export_only)
    if args.evidence:
        Path(args.evidence).write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    if not result["events"]:
        print(json.dumps({"error": "forexfactory_real_retrieval_failed", "retrieval": result["retrieval"]}), file=sys.stderr)
        return 4
    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
