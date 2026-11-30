package com.silingan.model;

/** Categories available when a resident creates a community post. */
public enum PostCategory {
    GENERAL("General"),
    RECOMMENDATION("Recommendation"),
    CONCERN("Concern"),
    ANNOUNCEMENT("Announcement");

    private final String label;

    PostCategory(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}
