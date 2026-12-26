package com.kormobazar.dto;

import com.kormobazar.dto.WorkerResponses.Category;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

/** Customer view of a booking after changing it. */
public record WorkRequestResponse(Long id, String status) {

    /**
     * Customer view of one booking in a list.
     *
     * @param kind LIVE, DIRECT or JOB
     * @param secondsLeft for the search while OPEN and for the hold while HELD or AWAITING_PAYMENT, otherwise null
     * @param workersAsked how many workers have received it so far
     * @param worker the chosen or accepted worker, null while searching
     * @param autoAccepted the customer took the listed price, so the worker was not asked
     * @param advanceAmount taka that confirms this booking when it is for a later day
     * @param sharedDays how many days in the same state were booked together with this one and share its advance, 0 for a single day
     * @param completionBy CUSTOMER or WORKER, who says that the work is done while the other side has not answered yet, otherwise null
     * @param cancellable the confirmed work can still be cancelled
     * @param canReportNoShow the booked time has come and the worker has not started
     * @param onTheWay the customer can see where the worker is, from an hour before the booked time until the work starts
     * @param cancelledBy CUSTOMER, WORKER, NO_SHOW when the worker did not come, or ADMIN after a dispute. Only when CANCELLED.
     * @param replacement a new search, because the worker of an earlier request cancelled
     * @param replacedBy the new search that took over from this one, otherwise null
     * @param refund taka of the advance that came back, or would come back by cancelling. Null without a paid advance.
     * @param startedAt when the worker started, null before that
     * @param extraHourlyRate taka per hour beyond the booked time
     * @param bill once one side says that the work is done, null before that
     * @param help about work whose end the two sides do not agree on: ASK when this side can ask KormoBazar for help,
     *             ANSWER when the other side did and this side can add a statement, WAITING while KormoBazar decides
     */
    public record Details(
            Long id,
            String kind,
            String status,
            Category category,
            String note,
            BigDecimal offerAmount,
            String area,
            String address,
            double latitude,
            double longitude,
            OffsetDateTime startAt,
            OffsetDateTime endAt,
            Integer secondsLeft,
            int workersAsked,
            AcceptedWorker worker,
            boolean autoAccepted,
            int advanceAmount,
            int sharedDays,
            String completionBy,
            boolean cancellable,
            boolean canReportNoShow,
            boolean onTheWay,
            String cancelledBy,
            boolean replacement,
            Long replacedBy,
            BigDecimal refund,
            OffsetDateTime startedAt,
            BigDecimal extraHourlyRate,
            Bill bill,
            String help
    ) {}

    /** @param phone null until the customer has confirmed */
    public record AcceptedWorker(
            Long id,
            String username,
            String fullName,
            int experienceYears,
            Double distanceKm,
            String phone
    ) {}
}
