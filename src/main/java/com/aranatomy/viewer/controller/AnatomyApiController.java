package com.aranatomy.viewer.controller;

import com.aranatomy.viewer.model.ApiStatusDto;
import com.aranatomy.viewer.model.BoneInfo;
import com.aranatomy.viewer.service.AnatomyKnowledgeService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

/**
 * REST endpoints serving human and hand skeletal anatomy data and backend status.
 */
@RestController
@RequestMapping("/api")
public class AnatomyApiController {

    private final AnatomyKnowledgeService anatomyService;

    public AnatomyApiController(AnatomyKnowledgeService anatomyService) {
        this.anatomyService = anatomyService;
    }

    @GetMapping("/health")
    public ApiStatusDto health() {
        return new ApiStatusDto(
                "UP",
                "AR Human Anatomy Viewer",
                "1.0.0",
                anatomyService.getTotalCount(),
                anatomyService.getCoreBones().size(),
                anatomyService.getHandBones().size(),
                Instant.now()
        );
    }

    @GetMapping("/anatomy/bones")
    public List<BoneInfo> listBones(
            @RequestParam(required = false) String category,
            @RequestParam(required = false, name = "q") String query
    ) {
        return anatomyService.getAllBones(category, query);
    }

    @GetMapping("/anatomy/core-bones")
    public List<BoneInfo> listCoreBones() {
        return anatomyService.getCoreBones();
    }

    @GetMapping("/anatomy/hand-bones")
    public List<BoneInfo> listHandBones() {
        return anatomyService.getHandBones();
    }

    @GetMapping("/anatomy/bones/{id}")
    public ResponseEntity<BoneInfo> getBone(@PathVariable String id) {
        return anatomyService.getBoneById(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
