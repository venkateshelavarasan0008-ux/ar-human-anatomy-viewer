package com.aranatomy.viewer.model;

import java.time.Instant;

/**
 * Health and metadata summary returned by /api/health.
 */
public record ApiStatusDto(
        String status,
        String applicationName,
        String version,
        int totalBonesLoaded,
        int coreBonesCount,
        int handBonesCount,
        Instant timestamp
) {
}
