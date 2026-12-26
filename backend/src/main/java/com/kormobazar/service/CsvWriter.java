package com.kormobazar.service;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.io.Writer;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/** Rows for a spreadsheet. Starts with a BOM, so Excel shows Bangla. */
class CsvWriter {

    private static final DateTimeFormatter TIME =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(ZoneId.of("Asia/Dhaka"));

    private final Writer out;

    CsvWriter(Writer out) throws IOException {
        this.out = out;
        out.write('\uFEFF');
    }

    /** Null is an empty cell, times are written as in Bangladesh. */
    void row(Object... cells) {
        try {
            for (int i = 0; i < cells.length; i++) {
                out.write(i == 0 ? "\"" : ",\"");
                out.write(text(cells[i]).replace("\"", "\"\""));
                out.write('"');
            }
            out.write("\r\n");
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    /** A spreadsheet runs text that starts like this as a formula. An apostrophe in front keeps it text. */
    private static String text(Object cell) {
        if (cell == null) {
            return "";
        }
        if (cell instanceof OffsetDateTime time) {
            return TIME.format(time);
        }
        String text = cell.toString();
        return cell instanceof String && text.stripLeading().matches("(?s)[=+\\-@\uFF1D\uFF0B\uFF0D\uFF20].*")
                || text.startsWith("\t") || text.startsWith("\r") ? "'" + text : text;
    }
}
