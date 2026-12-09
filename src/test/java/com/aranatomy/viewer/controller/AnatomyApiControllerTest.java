package com.aranatomy.viewer.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class AnatomyApiControllerTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    private MockMvc mockMvc;

    @BeforeEach
    void setup() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    void healthEndpointReturnsUpAndCounts() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")))
                .andExpect(jsonPath("$.applicationName", is("AR Human Anatomy Viewer")))
                .andExpect(jsonPath("$.coreBonesCount", is(9)))
                .andExpect(jsonPath("$.handBonesCount", is(5)));
    }

    @Test
    void coreBonesEndpointReturnsNineBones() throws Exception {
        mockMvc.perform(get("/api/anatomy/core-bones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(9)));
    }

    @Test
    void getBoneByIdReturnsDetailsOrNotFound() throws Exception {
        mockMvc.perform(get("/api/anatomy/bones/humerus"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name", is("Humerus")))
                .andExpect(jsonPath("$.scientificName", is("Os Humeri")));

        mockMvc.perform(get("/api/anatomy/bones/unknown-bone"))
                .andExpect(status().isNotFound());
    }

    @Test
    void handBonesEndpointReturnsHandStructures() throws Exception {
        mockMvc.perform(get("/api/anatomy/hand-bones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(5))));
    }
}
