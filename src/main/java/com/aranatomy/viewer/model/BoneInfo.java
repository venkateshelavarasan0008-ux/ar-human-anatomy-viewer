package com.aranatomy.viewer.model;

import java.util.List;

/**
 * Represents anatomical reference metadata for a human bone or skeletal structure.
 */
public record BoneInfo(
        String id,
        String name,
        String scientificName,
        String region,
        String category,
        int count,
        String averageSize,
        String summary,
        String physiologicalRole,
        List<String> articulations,
        String clinicalFact,
        List<Integer> mediaPipeLandmarks,
        boolean featured
) {
}
