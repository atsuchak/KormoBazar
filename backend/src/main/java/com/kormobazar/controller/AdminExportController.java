package com.kormobazar.controller;

import com.kormobazar.config.CurrentUserId;
import com.kormobazar.service.ExportService;
import com.kormobazar.service.ExportService.Filters;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.time.LocalDate;
import java.util.Locale;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** CSV files of the admin panel. SecurityConfig checks the role in the database before any of this runs. */
@RestController
@RequestMapping("/api/admin/export")
public class AdminExportController {

    private final ExportService exportService;

    public AdminExportController(ExportService exportService) {
        this.exportService = exportService;
    }

    /** A POST, since every export is written to the audit log. The rows go straight to the response. */
    @PostMapping("/{list:work|jobs|rentals|payments|payouts}")
    public void export(
            @CurrentUserId Long adminId,
            @PathVariable String list,
            @RequestParam(defaultValue = "") @Size(max = 100) String q,
            @RequestParam(required = false) @Size(max = 30) String status,
            @RequestParam(required = false) @Size(max = 30) String kind,
            @RequestParam(required = false) Long category,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            HttpServletResponse response
    ) throws IOException {
        ExportService.List type = ExportService.List.valueOf(list.toUpperCase(Locale.ROOT));
        Filters filters = new Filters(q, status, kind, category, from, to);
        exportService.log(adminId, type, filters);
        response.setContentType("text/csv;charset=UTF-8");
        response.setHeader("Content-Disposition", "attachment; filename=\"kormobazar-" + list + ".csv\"");
        exportService.write(type, filters, response.getWriter());
    }
}
