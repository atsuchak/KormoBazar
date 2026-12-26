package com.kormobazar.service;

import com.kormobazar.config.HintProperties;
import com.kormobazar.config.MatchingProperties;
import com.kormobazar.dto.AdminDtos.AuditAction;
import com.kormobazar.dto.InsightDtos.CheckHint;
import com.kormobazar.dto.InsightDtos.Dashboard;
import com.kormobazar.dto.InsightDtos.DemandArea;
import com.kormobazar.dto.InsightDtos.FailedSearches;
import com.kormobazar.dto.InsightDtos.Hint;
import com.kormobazar.dto.InsightDtos.Hints;
import com.kormobazar.dto.InsightDtos.Numbers;
import com.kormobazar.exception.ApiException;
import com.kormobazar.repository.AdminPaymentRepository;
import com.kormobazar.repository.AuditRepository;
import com.kormobazar.repository.InsightRepository;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The start page and the insights of the admin panel. */
@Service
public class InsightService {

    private static final ZoneId DHAKA = ZoneId.of("Asia/Dhaka");
    private static final int CHART_DAYS = 7;

    private final InsightRepository insightRepository;
    private final AdminPaymentRepository paymentRepository;
    private final AuditRepository auditRepository;
    private final MatchingProperties matching;
    private final HintProperties limits;

    public InsightService(
            InsightRepository insightRepository,
            AdminPaymentRepository paymentRepository,
            AuditRepository auditRepository,
            MatchingProperties matching,
            HintProperties limits
    ) {
        this.insightRepository = insightRepository;
        this.paymentRepository = paymentRepository;
        this.auditRepository = auditRepository;
        this.matching = matching;
        this.limits = limits;
    }

    /** @param days 1 is today, more end with today. Compared with the days before up to the same time of day */
    @Transactional(readOnly = true)
    public Dashboard getDashboard(int days) {
        OffsetDateTime now = OffsetDateTime.now();
        LocalDate today = now.atZoneSameInstant(DHAKA).toLocalDate();
        LocalDate first = today.minusDays(days - 1L);
        OffsetDateTime from = start(first);
        return new Dashboard(
                first,
                today,
                insightRepository.findOpenCases(),
                numbers(from, now),
                numbers(from.minusDays(days), now.minusDays(days)),
                insightRepository.countOnline(matching.presenceTimeoutSeconds()),
                insightRepository.findDays(today.minusDays(Math.max(days, CHART_DAYS) - 1L), today),
                insightRepository.findCategoryCounts(from));
    }

    public List<DemandArea> getDemand(Long categoryId, int days) {
        return insightRepository.findDemand(categoryId, since(days), matching.presenceTimeoutSeconds());
    }

    public List<FailedSearches> getFailedSearches(Long categoryId, int days) {
        return insightRepository.findFailedSearches(categoryId, since(days));
    }

    public Hints getHints() {
        return new Hints(insightRepository.findHints(limits), limits.cancellationDays());
    }

    /** It comes back when there is something new. Nothing happens to the users. */
    @Transactional
    public void checkHint(Long adminId, CheckHint body) {
        Hint hint = insightRepository.findHints(limits).stream().filter(open -> open.key().equals(body.key())).findFirst()
                .filter(open -> insightRepository.checkHint(open.key(), adminId))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT, "This hint was already checked or has changed"));
        hint.users().forEach(user -> auditRepository.save(
                adminId, AuditAction.CHECK_HINT, AuditRepository.USER, user.id(), body.reason().trim(),
                null, Map.of("hint", hint.kind().name(), "count", hint.count())));
    }

    private Numbers numbers(OffsetDateTime from, OffsetDateTime to) {
        return insightRepository.findNumbers(from, to, paymentRepository.findTotals(from, to).kept());
    }

    private static OffsetDateTime since(int days) {
        return start(LocalDate.now(DHAKA).minusDays(days - 1L));
    }

    private static OffsetDateTime start(LocalDate day) {
        return day.atStartOfDay(DHAKA).toOffsetDateTime();
    }
}
