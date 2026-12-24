package com.kormobazar.model;

/** Account roles supported by KormoBazar. */
public enum UserRole {
    CUSTOMER,
    WORKER,
    MACHINE_OWNER,
    SERVICE_PROVIDER,
    ADMIN;

    /** Worker covers home services too. Machine owner is granted later through an application. */
    public boolean isSelfAssignable() {
        return this == CUSTOMER || this == WORKER;
    }
}
