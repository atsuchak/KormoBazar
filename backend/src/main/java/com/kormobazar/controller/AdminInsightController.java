package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.dto.AdminDtos.Page;
import com.kormobazar.dto.InsightDtos.AnnouncementRow;
import com.kormobazar.dto.InsightDtos.Audience;
import com.kormobazar.dto.InsightDtos.ChangeSettings;
import com.kormobazar.dto.InsightDtos.CheckHint;
import com.kormobazar.dto.InsightDtos.Dashboard;
import com.kormobazar.dto.InsightDtos.DemandArea;
import com.kormobazar.dto.InsightDtos.FailedSearches;
import com.kormobazar.dto.InsightDtos.Hints;
import com.kormobazar.dto.InsightDtos.SendAnnouncement;
import com.kormobazar.dto.InsightDtos.SettingRow;
import com.kormobazar.dto.MessageResponse;
import com.kormobazar.service.AdminSettingsService;
import com.kormobazar.service.AnnouncementService;
import com.kormobazar.service.InsightService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Dashboard, insights, settings and announcements of the admin panel.
 * SecurityConfig checks the role in the database before any of this runs.
 */
@RestController
@RequestMapping("/api/admin")
public class AdminInsightController {

    private static final int MAX_PAGE = 100_000;
    private static final int MAX_DAYS = 90;

    private final InsightService insightService;
    private final AdminSettingsService settingsService;
    private final AnnouncementService announcementService;

    public AdminInsightController(
            InsightService insightService, AdminSettingsService settingsService, AnnouncementService announcementService) {
        this.insightService = insightService;
        this.settingsService = settingsService;
        this.announcementService = announcementService;
    }

    @GetMapping("/dashboard")
    public Dashboard getDashboard(@RequestParam(defaultValue = "7") @Min(1) @Max(MAX_DAYS) int days) {
        return insightService.getDashboard(days);
    }

    @GetMapping("/insights/demand")
    public List<DemandArea> getDemand(
            @RequestParam(required = false) Long category,
            @RequestParam(defaultValue = "30") @Min(1) @Max(MAX_DAYS) int days) {
        return insightService.getDemand(category, days);
    }

    @GetMapping("/insights/failed")
    public List<FailedSearches> getFailedSearches(
            @RequestParam(required = false) Long category,
            @RequestParam(defaultValue = "30") @Min(1) @Max(MAX_DAYS) int days) {
        return insightService.getFailedSearches(category, days);
    }

    @GetMapping("/insights/hints")
    public Hints getHints() {
        return insightService.getHints();
    }

    @PostMapping("/insights/hints/check")
    public MessageResponse checkHint(@CurrentUserId Long adminId, @Valid @RequestBody CheckHint body) {
        insightService.checkHint(adminId, body);
        return new MessageResponse("Saved");
    }

    @GetMapping("/settings")
    public List<SettingRow> getSettings() {
        return settingsService.getSettings();
    }

    @PostMapping("/settings")
    public List<SettingRow> changeSettings(@CurrentUserId Long adminId, @Valid @RequestBody ChangeSettings body) {
        return settingsService.change(adminId, body);
    }

    @GetMapping("/announcements")
    public Page<AnnouncementRow> getAnnouncements(@RequestParam(defaultValue = "0") @Min(0) @Max(MAX_PAGE) int page) {
        return announcementService.getAnnouncements(page);
    }

    @GetMapping("/announcements/audience")
    public int countRecipients(@RequestParam Audience audience) {
        return announcementService.countRecipients(audience);
    }

    @PostMapping("/announcements")
    @ResponseStatus(HttpStatus.CREATED)
    public MessageResponse announce(@CurrentUserId Long adminId, @Valid @RequestBody SendAnnouncement body) {
        announcementService.create(adminId, body);
        return new MessageResponse("Saved");
    }
}
