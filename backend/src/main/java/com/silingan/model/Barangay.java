package com.silingan.model;

import jakarta.persistence.*;

/**
 * Barangay entity – the smallest local government unit.
 */
@Entity
@Table(name = "barangays")
public class Barangay {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    private String description;

    /** GeoJSON Polygon defining the geographic area used by FR-003 and FR-023. */
    @Column(name = "boundary_geo_json", columnDefinition = "TEXT")
    private String boundaryGeoJson;

    public Barangay() {}

    public Barangay(Long id, String name, String description) {
        this.id = id;
        this.name = name;
        this.description = description;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getBoundaryGeoJson() {
        return boundaryGeoJson;
    }

    public void setBoundaryGeoJson(String boundaryGeoJson) {
        this.boundaryGeoJson = boundaryGeoJson;
    }
}
