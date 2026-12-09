package com.aranatomy.viewer.service;

import com.aranatomy.viewer.model.BoneInfo;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

class AnatomyKnowledgeServiceTest {

    private final AnatomyKnowledgeService service = new AnatomyKnowledgeService();

    @Test
    void containsAllNineRequiredCoreBones() {
        List<BoneInfo> core = service.getCoreBones();
        Set<String> names = core.stream().map(BoneInfo::name).collect(Collectors.toSet());

        assertThat(names).containsExactlyInAnyOrder(
                "Skull", "Spine", "Rib Cage",
                "Humerus", "Radius", "Ulna",
                "Femur", "Tibia", "Fibula"
        );
    }

    @Test
    void containsHandBonesForHandScanningMode() {
        List<BoneInfo> handBones = service.getHandBones();
        assertThat(handBones).hasSize(5);
        assertThat(handBones)
                .extracting(BoneInfo::id)
                .contains("carpals", "metacarpals", "proximal-phalanges", "middle-phalanges", "distal-phalanges");
    }

    @Test
    void filtersByCategoryAndQueryCaseInsensitively() {
        List<BoneInfo> results = service.getAllBones("core", "FEMUR");
        assertThat(results).hasSize(1);
        assertThat(results.get(0).id()).isEqualTo("femur");
    }
}
