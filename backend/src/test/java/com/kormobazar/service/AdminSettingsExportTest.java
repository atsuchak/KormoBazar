package com.kormobazar.service;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.config.MatchingSettings;
import com.kormobazar.exception.ApiException;
import java.io.IOException;
import java.io.StringWriter;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.io.support.ResourcePropertySource;

/** Rules of the settings and the CSV cells. Needs no database. */
class AdminSettingsExportTest {

    private static MatchingProperties with(Map<String, ?> changed) throws IOException {
        StandardEnvironment environment = new StandardEnvironment();
        environment.getPropertySources().addLast(new ResourcePropertySource("file:src/main/resources/application.properties"));
        return MatchingSettings.bind(environment, changed);
    }

    private static void refused(Map<String, Integer> sent, Map<String, ?> next) {
        assertThrows(ApiException.class, () -> AdminSettingsService.check(sent, with(next)));
    }

    @Test
    void changedValuesWinAndTheOthersKeepTheirDefault() throws IOException {
        MatchingProperties changed = with(Map.of("hold-minutes", 9, "advance-amount", 700));
        assertEquals(9, changed.holdMinutes());
        assertEquals(700, changed.advanceAmount());
        assertEquals(60, changed.responseWindowSeconds());
        assertEquals(3.5, changed.lowRating());
    }

    @Test
    void refusesWrongSettings() {
        refused(Map.of("HOLD_MINUTES", 0), Map.of());
        refused(Map.of("JWT_SECRET", 20), Map.of());
        refused(Map.of("RADIUS_START_KM", 30), Map.of("radius-start-km", 30));
        refused(Map.of("CANCEL_WORKER_SHARE", 301), Map.of("cancel-worker-share", 301));
        assertDoesNotThrow(() -> AdminSettingsService.check(
                Map.of("CANCEL_WORKER_SHARE", 300), with(Map.of("cancel-worker-share", 300))));
    }

    @Test
    void userTextCannotBecomeAFormula() throws IOException {
        StringWriter out = new StringWriter();
        CsvWriter csv = new CsvWriter(out);
        csv.row("=1+1", " @SUM(A1)", "\t=1", "রহিম \"ভাই\", ঢাকা", null, new BigDecimal("-5.50"),
                OffsetDateTime.parse("2026-01-01T20:00:00Z"));
        assertEquals("\uFEFF\"'=1+1\",\"' @SUM(A1)\",\"'\t=1\",\"রহিম \"\"ভাই\"\", ঢাকা\",\"\",\"-5.50\",\"2026-01-02 02:00\"\r\n",
                out.toString());
    }
}
