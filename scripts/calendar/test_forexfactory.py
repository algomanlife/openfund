"""Synthetic parser/adapter regressions, never evidence of real retrieval."""
import unittest
from datetime import datetime, timezone
from unittest.mock import patch
import forexfactory as runner
from src.forexfactory.providers.http import HttpResult


class ForexFactoryAdapter(unittest.TestCase):
    def test_later_timeout_preserves_prior_real_observations_and_serializable_diagnostics(self):
        import json
        from urllib.error import URLError
        event = {"datetime_utc": "2035-03-01T12:30:00+00:00", "event": "Synthetic retention only", "currency": "USD", "actual": "0"}
        response = HttpResult(runner.EXPORT, 200, runner.EXPORT, "application/json", "[]")
        with patch.object(runner, "fetch_url", return_value=response), patch.object(runner.ForexFactoryHtmlProvider, "fetch_events", side_effect=[[event], URLError(TimeoutError("timed out"))]) as provider:
            result = runner.retrieve(datetime(2035, 3, 1, tzinfo=timezone.utc), datetime(2035, 3, 20, tzinfo=timezone.utc))
        self.assertEqual(provider.call_count, 2, "stop after the first upstream error")
        self.assertEqual(result["events"], [event])
        self.assertEqual(result["retrieval"][-1]["reason"], "TimeoutError")
        json.dumps(result)

    def test_ambiguous_source_time_labels_never_abort_timed_historical_events(self):
        rows = [{"date": "2026-12-18", "time": time, "currency": "GBP", "event": "Synthetic time only", "actual": "0"}
                for time in ["18th-24th", "All Day", "Tentative", "", "24:30", "8:30am"]]
        result = runner.normalize_timed_html_events(rows, "America/Los_Angeles")
        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["datetime_utc"], "2026-12-18T16:30:00+00:00")
        self.assertEqual(result[0]["actual"], "0")

    def test_explicit_iana_source_timezone_preserves_winter_and_summer_instants(self):
        for day, expected in [("2035-01-15", "16:30:00+00:00"), ("2035-07-16", "15:30:00+00:00")]:
            html = "<script>var settings = {timezone_name: 'America/Los_Angeles'};</script>" + "<table><tr class='calendar__row'><td class='calendar__time'>8:30am</td><td class='calendar__currency'>USD</td><td class='calendar__event'>Synthetic timezone only</td><td class='calendar__actual'>0</td></tr></table>"
            rows = runner.parse_source_html(html, "https://www.forexfactory.com/calendar", datetime.fromisoformat(day).replace(tzinfo=timezone.utc), "UTC")
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["datetime_utc"], day + "T" + expected)
            self.assertEqual(rows[0]["actual"], "0")

    def test_missing_invalid_and_conflicting_source_timezones_are_refused(self):
        for html in ["<p>no metadata</p>", "timezone: '-8'", "timezone_name: 'Invalid/Nowhere'", "timezone_name: 'UTC'; timezone_name: 'America/Los_Angeles'"]:
            with self.assertRaises(runner.ProviderError):
                runner.source_timezone(html)

    def test_pinned_source_is_intact(self):
        runner.verify_source()

    def test_actual_reference_parser_preserves_zero_and_explicit_offset(self):
        body = '[{"title":"Synthetic event","country":"USD","date":"2035-03-05T08:30:00-04:00","impact":"High","actual":0,"forecast":"2.10%","previous":"-1K"}]'
        response = HttpResult(runner.EXPORT, 200, runner.EXPORT, "application/json", body)
        with patch.object(runner, "fetch_url", return_value=response):
            result = runner.retrieve(datetime(2035, 3, 1, tzinfo=timezone.utc), datetime(2035, 3, 8, tzinfo=timezone.utc), historical=False)
        self.assertEqual(result["events"][0]["actual"], "0")
        self.assertEqual(result["events"][0]["forecast"], "2.10%")
        self.assertEqual(result["events"][0]["datetime_utc"], "2035-03-05T12:30:00+00:00")
        self.assertRegex(result["generatedAt"], r"\.\d{3}\+00:00$")
        self.assertFalse(result["coverage"]["complete"])

    def test_denied_export_creates_no_events_or_fake_complete_coverage(self):
        with patch.object(runner, "fetch_url", return_value=HttpResult(runner.EXPORT, 403, runner.EXPORT, "text/html", "Access denied")):
            result = runner.retrieve(datetime(2035, 3, 1, tzinfo=timezone.utc), datetime(2035, 3, 8, tzinfo=timezone.utc), historical=False)
        self.assertEqual(result["events"], [])
        self.assertEqual(result["retrieval"][0]["status"], 403)
        self.assertFalse(result["coverage"]["complete"])

    def test_unapproved_destinations_are_refused_before_network(self):
        for url in ["http://127.0.0.1/", "https://example.test/feed", "https://www.forexfactory.com/private"]:
            with self.assertRaisesRegex(RuntimeError, "Unapproved"):
                runner.fetch_url(url)

    def test_diagnostic_text_parses_script_style_closures_and_entities(self):
        from src.forexfactory.providers.http import body_text
        for end in ["</script>", "</script >", "</SCRIPT\t>", "</script\n>"]:
            self.assertEqual(body_text("<p>Visible &amp; safe</p><script>hidden" + end + "<b>tail</b>"), "Visible & safe tail")
        self.assertEqual(body_text("<style>hidden</style ><p>visible</p>"), "visible")
        self.assertEqual(body_text("before<script>unterminated"), "before")
        self.assertEqual(body_text("<p>&lt;script&gt;text&lt;/script&gt;</p>"), "<script>text</script>")
