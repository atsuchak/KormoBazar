package com.kormobazar.dto;

import com.kormobazar.model.UserRole;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Why someone cancels. @param note the reason in own words, only kept with OTHER */
public record CancelRequest(@NotNull Reason reason, @Size(max = 300) String note) {

    @AssertTrue(message = "Write the reason")
    public boolean isNoteGiven() {
        return reason != Reason.OTHER || (note != null && !note.isBlank());
    }

    public enum Reason {
        CHANGED_PLAN(UserRole.CUSTOMER),
        WRONG_DETAILS(UserRole.CUSTOMER),
        TIME_CHANGED(UserRole.CUSTOMER),
        FOUND_SOMEONE_ELSE(UserRole.CUSTOMER),
        TAKING_TOO_LONG(UserRole.CUSTOMER),
        WORKER_LATE(UserRole.CUSTOMER),
        WORKER_UNREACHABLE(UserRole.CUSTOMER),
        WORKER_ASKED(UserRole.CUSTOMER),
        SICK_OR_EMERGENCY(UserRole.WORKER),
        TOO_FAR(UserRole.WORKER),
        CANNOT_MAKE_TIME(UserRole.WORKER),
        OTHER_WORK(UserRole.WORKER),
        WORK_IS_DIFFERENT(UserRole.WORKER),
        CUSTOMER_UNREACHABLE(UserRole.WORKER),
        CUSTOMER_ASKED(UserRole.WORKER),
        OTHER(null);

        private final UserRole side;

        Reason(UserRole side) {
            this.side = side;
        }

        public boolean isFor(UserRole role) {
            return side == null || side == role;
        }
    }
}
