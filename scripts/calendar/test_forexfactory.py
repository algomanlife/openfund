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

    def html(self, first, days=7, zone="America/Denver", time="8:30am"):
        from zoneinfo import ZoneInfo
        tz = ZoneInfo(zone)
        rows = ""
        for n in range(days):
            day = first + __import__("datetime").timedelta(days=n)
            stamp = int(datetime(day.year, day.month, day.day, tzinfo=tz).timestamp())
            rows += f'<tr class="calendar__row" data-day-dateline="{stamp}"><td class="calendar__time">{time}</td><td class="calendar__currency">USD</td><td class="calendar__impact"><span title="High Impact Expected"></span></td><td class="calendar__event">Synthetic {n}</td></tr>'
        return f"<script>timezone_name: '{zone}'</script><table class='calendar__table'>{rows}</table>"

    def run_pages(self, pages, start, end):
        def fetch(url, headers=None, timeout=15):
            if url == runner.EXPORT:
                return HttpResult(url, 200, url, "application/json", "[]")
            body = pages.pop(0)
            if isinstance(body, Exception):
                raise body
            return HttpResult(url, 200, url, "text/html", body)
        with patch.object(runner, "fetch_url", side_effect=fetch), patch.object(runner.forexfactory_html, "fetch_url", side_effect=fetch):
            return runner.retrieve(datetime(*start, tzinfo=timezone.utc), datetime(*end, tzinfo=timezone.utc))

    def test_windows_are_the_days_each_page_really_shows(self):
        from datetime import date
        result = self.run_pages([self.html(date(2035, 2, 26)), self.html(date(2035, 3, 5)), self.html(date(2035, 3, 12))], (2035, 2, 27), (2035, 3, 19))
        # Denver: -07:00 in winter, -06:00 after 2035-03-11 (daylight saving).
        self.assertEqual([(w["from"], w["to"]) for w in result["windows"]], [
            ("2035-02-27T00:00:00+00:00", "2035-03-05T07:00:00+00:00"),
            ("2035-03-05T07:00:00+00:00", "2035-03-12T06:00:00+00:00"),
            ("2035-03-12T06:00:00+00:00", "2035-03-19T00:00:00+00:00")])
        self.assertTrue(all(w["source"] == "forexfactory-html" for w in result["windows"]))

    def test_failed_second_week_ends_the_windows_at_the_first_boundary(self):
        from datetime import date
        pages = [self.html(date(2035, 2, 26)), runner.ProviderError("upstream_http_403", "denied"), self.html(date(2035, 3, 12))]
        result = self.run_pages(pages, (2035, 2, 27), (2035, 3, 19))
        self.assertEqual([w["to"] for w in result["windows"]], ["2035-03-05T07:00:00+00:00"])
        self.assertEqual(len(pages), 1, "stopped at the first error")

    def test_short_or_different_week_or_untimed_page_proves_no_window(self):
        from datetime import date
        for page in [self.html(date(2035, 2, 26), days=6), self.html(date(2035, 2, 19)), self.html(date(2035, 2, 26), time="Tentative")]:
            result = self.run_pages([page], (2035, 2, 27), (2035, 3, 5))
            self.assertEqual(result["windows"], [])

    def test_page_east_of_utc_never_claims_dates_the_provider_dropped(self):
        from datetime import date
        result = self.run_pages([self.html(date(2035, 2, 26), zone="Asia/Tokyo")], (2035, 2, 27), (2035, 3, 2))
        self.assertEqual(result["windows"][0]["to"], "2035-03-01T15:00:00+00:00")

    def test_export_proves_only_the_span_of_its_events(self):
        body = '[{"title":"A","country":"USD","date":"2035-03-05T08:30:00-05:00","impact":"High"},{"title":"B","country":"USD","date":"2035-03-07T10:00:00-05:00","impact":"Low"}]'
        with patch.object(runner, "fetch_url", return_value=HttpResult(runner.EXPORT, 200, runner.EXPORT, "application/json", body)):
            result = runner.retrieve(datetime(2035, 3, 1, tzinfo=timezone.utc), datetime(2035, 3, 12, tzinfo=timezone.utc), historical=False)
        self.assertEqual(result["windows"], [{"source": "forexfactory-export", "from": "2035-03-05T13:30:00+00:00", "to": "2035-03-07T15:00:00+00:00"}])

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
