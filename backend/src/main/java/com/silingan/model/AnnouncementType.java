package com.silingan.model;

/** Types used to group official barangay announcements. */
public enum AnnouncementType {
    MEETING("Meeting"),
    RELIEF_DISTRIBUTION("Relief Distribution"),
    HEALTH_CAMPAIGN("Health Campaign"),
    EMERGENCY_ALERT("Emergency Alert");

    private final String label;

    AnnouncementType(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
