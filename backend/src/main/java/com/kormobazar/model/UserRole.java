package com.kormobazar.model;

/** Account roles supported by KormoBazar. */
public enum UserRole {
    CUSTOMER,
    WORKER,
    MACHINE_OWNER,
    SERVICE_PROVIDER,
    ADMIN;

    public boolean isSelfAssignable() {
        return this != ADMIN;
    }
}
