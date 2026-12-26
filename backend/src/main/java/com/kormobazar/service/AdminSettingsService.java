package com.kormobazar.service;

import com.kormobazar.config.MatchingProperties;
import com.kormobazar.config.MatchingSettings;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.InsightDtos.ChangeSettings;
import com.kormobazar.dto.InsightDtos.SettingRow;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AuditRepository;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.ToIntFunction;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/** The matching and advance settings that admins can change. A change only counts for what starts after it. */
@Service
public class AdminSettingsService {

    enum Setting {
        RESPONSE_WINDOW_SECONDS(15, 300, MatchingProperties::responseWindowSeconds),
        HOLD_MINUTES(2, 30, MatchingProperties::holdMinutes),
        RADIUS_START_KM(1, 50, MatchingProperties::radiusStartKm),
        RADIUS_STEP_KM(1, 20, MatchingProperties::radiusStepKm),
        RADIUS_MAX_KM(1, 50, MatchingProperties::radiusMaxKm),
        SEARCH_MINUTES(2, 60, MatchingProperties::searchMinutes),
        ADVANCE_AMOUNT(100, 5000, MatchingProperties::advanceAmount),
        CANCEL_CUSTOMER_SHARE(0, 5000, MatchingProperties::cancelCustomerShare),
        CANCEL_WORKER_SHARE(0, 5000, MatchingProperties::cancelWorkerShare);

        private final int min;
        private final int max;
        private final ToIntFunction<MatchingProperties> value;

        Setting(int min, int max, ToIntFunction<MatchingProperties> value) {
            this.min = min;
            this.max = max;
            this.value = value;
        }

        /** As in application.properties. */
        String key() {
            return name().toLowerCase(Locale.ROOT).replace('_', '-');
        }
    }

    private final MatchingSettings settings;
    private final MatchingProperties defaults;
    private final Environment environment;
    private final JdbcTemplate jdbcTemplate;
    private final AuditRepository auditRepository;
    private final TransactionTemplate transaction;

    public AdminSettingsService(
            MatchingSettings settings,
            MatchingProperties defaults,
            Environment environment,
            JdbcTemplate jdbcTemplate,
            AuditRepository auditRepository,
            TransactionTemplate transaction
    ) {
        this.settings = settings;
        this.defaults = defaults;
        this.environment = environment;
        this.jdbcTemplate = jdbcTemplate;
        this.auditRepository = auditRepository;
        this.transaction = transaction;
    }

    public List<SettingRow> getSettings() {
        MatchingProperties now = settings.get();
        return Arrays.stream(Setting.values()).map(setting -> new SettingRow(
                setting.name(), setting.value.applyAsInt(now), setting.value.applyAsInt(defaults), setting.min, setting.max)).toList();
    }

    /** One change after the other, so each is checked against the values that really count. */
    public synchronized List<SettingRow> change(Long adminId, ChangeSettings body) {
        Map<String, Integer> before = new LinkedHashMap<>();
        Map<String, Integer> after = new LinkedHashMap<>();
        Map<String, Integer> all = new LinkedHashMap<>();
        MatchingProperties now = settings.get();
        for (Setting setting : Setting.values()) {
            int old = setting.value.applyAsInt(now);
            int next = body.values().getOrDefault(setting.name(), old);
            all.put(setting.key(), next);
            if (next != old) {
                before.put(setting.name(), old);
                after.put(setting.name(), next);
            }
        }
        if (after.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "These values are already set");
        }
        check(body.values(), MatchingSettings.bind(environment, all));
        transaction.executeWithoutResult(status -> {
            after.forEach((name, value) -> jdbcTemplate.update("""
                    INSERT INTO app_settings (name, value) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET value = EXCLUDED.value
                    """, Setting.valueOf(name).key(), value));
            auditRepository.save(adminId, AuditAction.CHANGE_SETTINGS, AuditRepository.SETTINGS, 0L, body.reason().trim(), before, after);
        });
        settings.reload();
        return getSettings();
    }

    /** @param sent by name. @param next all values as they would be */
    static void check(Map<String, Integer> sent, MatchingProperties next) {
        sent.forEach((name, value) -> {
            Setting setting = Arrays.stream(Setting.values()).filter(known -> known.name().equals(name)).findFirst()
                    .orElseThrow(() -> refused("Unknown setting"));
            if (value < setting.min || value > setting.max) {
                throw refused(setting.key().replace('-', ' ') + " has to be from " + setting.min + " to " + setting.max);
            }
        });
        if (next.radiusStartKm() > next.radiusMaxKm()) {
            throw refused("The first search radius cannot be larger than the last one");
        }
        if (next.cancelCustomerShare() + next.cancelWorkerShare() > next.advanceAmount()) {
            throw refused("The two shares together cannot be more than the advance");
        }
    }

    private static ApiException refused(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }
}
