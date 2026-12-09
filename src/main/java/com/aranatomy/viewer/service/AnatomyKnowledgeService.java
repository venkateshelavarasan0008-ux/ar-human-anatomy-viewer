package com.aranatomy.viewer.service;

import com.aranatomy.viewer.model.BoneInfo;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

/**
 * Provides curated human skeletal anatomy data mapped to MediaPipe pose and hand landmarks.
 */
@Service
public class AnatomyKnowledgeService {

    private final Map<String, BoneInfo> bonesById;

    public AnatomyKnowledgeService() {
        Map<String, BoneInfo> map = new LinkedHashMap<>();
        for (BoneInfo bone : buildCatalog()) {
            map.put(bone.id(), bone);
        }
        this.bonesById = Collections.unmodifiableMap(map);
    }

    public List<BoneInfo> getAllBones(String category, String query) {
        String normalizedCategory = category == null ? "" : category.trim().toLowerCase(Locale.ROOT);
        String normalizedQuery = query == null ? "" : query.trim().toLowerCase(Locale.ROOT);

        return bonesById.values().stream()
                .filter(b -> normalizedCategory.isEmpty() || b.category().equalsIgnoreCase(normalizedCategory))
                .filter(b -> normalizedQuery.isEmpty()
                        || b.name().toLowerCase(Locale.ROOT).contains(normalizedQuery)
                        || b.scientificName().toLowerCase(Locale.ROOT).contains(normalizedQuery)
                        || b.region().toLowerCase(Locale.ROOT).contains(normalizedQuery)
                        || b.summary().toLowerCase(Locale.ROOT).contains(normalizedQuery))
                .toList();
    }

    public List<BoneInfo> getCoreBones() {
        return bonesById.values().stream()
                .filter(BoneInfo::featured)
                .toList();
    }

    public List<BoneInfo> getHandBones() {
        return bonesById.values().stream()
                .filter(b -> "hand".equalsIgnoreCase(b.category()))
                .toList();
    }

    public Optional<BoneInfo> getBoneById(String id) {
        if (id == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(bonesById.get(id.trim().toLowerCase(Locale.ROOT)));
    }

    public int getTotalCount() {
        return bonesById.size();
    }

    private static List<BoneInfo> buildCatalog() {
        return List.of(
                // --- 9 Core Information Panel Bones ---
                new BoneInfo(
                        "skull",
                        "Skull",
                        "Cranium & Mandible",
                        "Axial Skeleton",
                        "core",
                        22,
                        "~21 cm cranial length",
                        "Bony framework of the head composed of 8 cranial bones enclosing the brain and 14 facial bones supporting sensory organs and mastication.",
                        "Protects the brain, brainstem, eyes, and inner ear structures while anchoring facial muscles and housing upper and lower teeth.",
                        List.of("C1 Atlas (Occipital Condyles)", "Temporomandibular Joint"),
                        "The mandible is the only freely movable bone of the skull; cranial sutures fuse progressively through adulthood.",
                        List.of(0, 2, 5, 7, 8, 9, 10),
                        true
                ),
                new BoneInfo(
                        "spine",
                        "Spine",
                        "Columna Vertebralis",
                        "Axial Skeleton",
                        "core",
                        33,
                        "~70 cm adult length",
                        "Segmented central axis made of 7 cervical, 12 thoracic, and 5 lumbar vertebrae plus the fused sacrum and coccyx separated by intervertebral discs.",
                        "Transmits upper-body weight to the pelvis, enables multi-axis trunk flexion/rotation, and shields the spinal cord.",
                        List.of("Skull (Atlanto-occipital)", "Rib Cage (Costovertebral)", "Pelvis (Sacroiliac)"),
                        "Natural S-shaped cervical, thoracic, and lumbar curves act as a mechanical shock absorber during walking and running.",
                        List.of(11, 12, 23, 24),
                        true
                ),
                new BoneInfo(
                        "rib-cage",
                        "Rib Cage",
                        "Cavea Thoracis",
                        "Axial Skeleton",
                        "core",
                        25,
                        "12 pairs + Sternum",
                        "Osteocartilaginous thoracic enclosure formed by 12 pairs of curved ribs, costal cartilages, the sternum anteriorly, and thoracic vertebrae posteriorly.",
                        "Protects the heart, lungs, and great vessels while expanding and recoiling during pulmonary ventilation.",
                        List.of("Thoracic Vertebrae (T1-T12)", "Sternum (Manubrium & Body)", "Clavicles"),
                        "Ribs 1-7 are true ribs attached directly to the sternum, 8-10 are false ribs, and 11-12 are floating ribs.",
                        List.of(11, 12, 23, 24),
                        true
                ),
                new BoneInfo(
                        "humerus",
                        "Humerus",
                        "Os Humeri",
                        "Upper Limb",
                        "core",
                        2,
                        "~30-35 cm",
                        "Single long bone of the upper arm extending from the hemispherical humeral head at the shoulder to the trochlea and capitulum at the elbow.",
                        "Provides wide-arc leverage for shoulder abduction, flexion, rotation, and anchors major muscles including deltoid, biceps, and triceps.",
                        List.of("Scapula (Glenohumeral Joint)", "Radius", "Ulna"),
                        "The ulnar nerve passes directly behind the medial epicondyle of the humerus—commonly felt as the 'funny bone'.",
                        List.of(11, 13, 12, 14),
                        true
                ),
                new BoneInfo(
                        "radius",
                        "Radius",
                        "Os Radii",
                        "Upper Limb",
                        "core",
                        2,
                        "~24-27 cm",
                        "Lateral forearm long bone (thumb side in anatomical position) with a disc-shaped proximal head and broad distal wrist articulation.",
                        "Rotates around the ulna during pronation and supination of the forearm and bears ~80% of axial load across the wrist.",
                        List.of("Humerus (Capitulum)", "Ulna (Radioulnar Joints)", "Carpals (Wrist)"),
                        "Distal radius fractures (Colles' fractures) are among the most common orthopedic injuries from falls onto an outstretched hand.",
                        List.of(13, 15, 14, 16),
                        true
                ),
                new BoneInfo(
                        "ulna",
                        "Ulna",
                        "Os Ulnae",
                        "Upper Limb",
                        "core",
                        2,
                        "~26-28 cm",
                        "Medial forearm long bone (little-finger side) featuring the prominent olecranon process that forms the point of the elbow.",
                        "Stabilizes the forearm and forms the primary hinge joint with the humerus for elbow flexion and extension.",
                        List.of("Humerus (Trochlea)", "Radius (Proximal & Distal)"),
                        "Unlike the radius, the ulna stays relatively fixed while the radius crosses over it when turning the palm downward.",
                        List.of(13, 15, 14, 16),
                        true
                ),
                new BoneInfo(
                        "femur",
                        "Femur",
                        "Os Femoris",
                        "Lower Limb",
                        "core",
                        2,
                        "~45-48 cm",
                        "Longest, heaviest, and strongest bone in the human body, spanning from the hip acetabulum via an angled femoral neck to the knee condyles.",
                        "Supports full standing and dynamic locomotion loads and transmits forces between the pelvis and lower leg.",
                        List.of("Pelvis (Hip Joint)", "Tibia (Knee Joint)", "Patella"),
                        "Typically measures roughly 26% of an adult's total height and can withstand axial compression forces exceeding several kilonewtons.",
                        List.of(23, 25, 24, 26),
                        true
                ),
                new BoneInfo(
                        "tibia",
                        "Tibia",
                        "Os Tibiae",
                        "Lower Limb",
                        "core",
                        2,
                        "~36-40 cm",
                        "Large medial shinbone and primary weight-bearing bone of the lower leg, with wide tibial plateaus superiorly and the medial malleolus inferiorly.",
                        "Transfers body weight from the femur to the talus of the ankle and anchors quadriceps and calf musculature.",
                        List.of("Femur (Knee)", "Fibula (Tibiofibular)", "Talus (Ankle)"),
                        "Its anterior crest lies directly beneath the skin with minimal soft-tissue padding, making shins particularly sensitive to impact.",
                        List.of(25, 27, 26, 28),
                        true
                ),
                new BoneInfo(
                        "fibula",
                        "Fibula",
                        "Os Fibulae",
                        "Lower Limb",
                        "core",
                        2,
                        "~35-39 cm",
                        "Slender lateral bone of the lower leg running parallel to the tibia from the fibular head near the knee to the lateral malleolus at the ankle.",
                        "Provides crucial lateral stability to the ankle mortise and serves as an attachment site for peroneal and soleus muscles.",
                        List.of("Tibia (Proximal & Distal)", "Talus (Lateral Ankle)"),
                        "Carries only ~10-17% of lower-leg weight, allowing surgeons to harvest sections of fibular shaft for reconstructive bone grafts.",
                        List.of(25, 27, 26, 28),
                        true
                ),

                // --- Hand Bones (Hand Scanning Mode) ---
                new BoneInfo(
                        "carpals",
                        "Carpals",
                        "Ossa Carpi",
                        "Hand & Wrist",
                        "hand",
                        16,
                        "8 bones per wrist",
                        "Two compact rows of four short bones per wrist (scaphoid, lunate, triquetrum, pisiform; trapezium, trapezoid, capitate, hamate).",
                        "Enable multi-directional wrist flexion, extension, radial/ulnar deviation, and form the carpal tunnel protecting median nerve & flexor tendons.",
                        List.of("Radius", "Metacarpals (I-V)"),
                        "The scaphoid bridges both carpal rows and is the most frequently fractured carpal bone.",
                        List.of(0, 1, 5, 17),
                        false
                ),
                new BoneInfo(
                        "metacarpals",
                        "Metacarpals",
                        "Ossa Metacarpi",
                        "Hand & Palm",
                        "hand",
                        10,
                        "5 bones per hand",
                        "Five tubular bones forming the structural skeleton of the palm, numbered I (thumb) through V (little finger).",
                        "Support thumb opposition, form the knuckles (MCP heads), and transmit grip forces from fingers into the wrist.",
                        List.of("Carpals", "Proximal Phalanges"),
                        "The first metacarpal has a saddle joint with the trapezium, giving humans opposable thumbs for precision grip.",
                        List.of(0, 1, 2, 5, 9, 13, 17),
                        false
                ),
                new BoneInfo(
                        "proximal-phalanges",
                        "Proximal Phalanges",
                        "Phalanges Proximales",
                        "Hand & Fingers",
                        "hand",
                        10,
                        "5 per hand",
                        "First and longest segment of each finger and the thumb, articulating directly with the metacarpal heads at the knuckles.",
                        "Initiate finger flexion and grasping around objects while providing leverage for intrinsic hand muscles.",
                        List.of("Metacarpals (MCP Joints)", "Middle / Distal Phalanges"),
                        "Each hand contains 14 phalanges in total: 3 in digits II-V and 2 in the thumb (pollex).",
                        List.of(2, 3, 5, 6, 9, 10, 13, 14, 17, 18),
                        false
                ),
                new BoneInfo(
                        "middle-phalanges",
                        "Middle Phalanges",
                        "Phalanges Mediae",
                        "Hand & Fingers",
                        "hand",
                        8,
                        "4 per hand (absent in thumb)",
                        "Intermediate digital bones present in the index, middle, ring, and little fingers between the proximal and distal interphalangeal joints.",
                        "Allow fine finger curling, cylindrical grip conformity, and independent tendon action via flexor digitorum superficialis.",
                        List.of("Proximal Phalanges (PIP)", "Distal Phalanges (DIP)"),
                        "The thumb lacks a middle phalanx, giving it two phalanges instead of three for higher stability under pinch loads.",
                        List.of(6, 7, 10, 11, 14, 15, 18, 19),
                        false
                ),
                new BoneInfo(
                        "distal-phalanges",
                        "Distal Phalanges",
                        "Phalanges Distales",
                        "Hand & Fingertips",
                        "hand",
                        10,
                        "5 per hand",
                        "Terminal fingertip bones with a flattened tuft (ungual tuberosity) supporting the nail bed and sensitive palmar pulp.",
                        "Enable precision pinch, tactile sensation, and fine manipulation such as writing or surgical tool handling.",
                        List.of("Middle Phalanges (DIP)", "Thumb Proximal Phalanx (IP)"),
                        "Terminal phalangeal tufts distribute fingertip pressure and support specialized sensory mechanoreceptors.",
                        List.of(3, 4, 7, 8, 11, 12, 15, 16, 19, 20),
                        false
                ),

                // --- Supporting Skeletal Structures ---
                new BoneInfo(
                        "clavicle",
                        "Clavicle",
                        "Clavicula",
                        "Shoulder Girdle",
                        "supporting",
                        2,
                        "~14-15 cm",
                        "S-shaped horizontal strut connecting the sternum to the acromion of the scapula.",
                        "Maintains shoulder width away from the rib cage and transmits upper-limb forces to the axial skeleton.",
                        List.of("Sternum", "Scapula"),
                        "First bone to begin ossification in the human embryo (around week 5-6) and one of the last to finish fusing.",
                        List.of(11, 12),
                        false
                ),
                new BoneInfo(
                        "scapula",
                        "Scapula",
                        "Scapula",
                        "Shoulder Girdle",
                        "supporting",
                        2,
                        "~15 cm height",
                        "Triangular flat bone on the posterior thorax bearing the glenoid cavity and acromion process.",
                        "Floats across the posterior rib cage to multiply shoulder range of motion and anchor 17 muscles.",
                        List.of("Humerus", "Clavicle"),
                        "Scapulothoracic gliding accounts for roughly one-third of full overhead arm elevation.",
                        List.of(11, 12),
                        false
                ),
                new BoneInfo(
                        "pelvis",
                        "Pelvis",
                        "Cingulum Pelvicum",
                        "Pelvic Girdle",
                        "supporting",
                        2,
                        "2 hip bones + Sacrum",
                        "Basin-shaped ring formed by the left and right os coxae (ilium, ischium, pubis) joined posteriorly at the sacrum.",
                        "Transfers axial loads to both femurs, houses pelvic viscera, and anchors core and hip musculature.",
                        List.of("Spine (Sacrum)", "Femur (Acetabulum)"),
                        "Pelvic shape displays clear anatomical dimorphism adapted to bipedal gait and obstetrics.",
                        List.of(23, 24),
                        false
                ),
                new BoneInfo(
                        "patella",
                        "Patella",
                        "Os Patellae",
                        "Lower Limb",
                        "supporting",
                        2,
                        "~4.5 cm diameter",
                        "Triangular sesamoid bone embedded within the quadriceps tendon at the anterior knee.",
                        "Increases the mechanical lever arm of the quadriceps muscle by up to 30% during knee extension.",
                        List.of("Femur (Patellofemoral Groove)"),
                        "Largest sesamoid bone in the human body; infants are born with cartilaginous patellae that ossify between ages 3-6.",
                        List.of(25, 26),
                        false
                ),
                new BoneInfo(
                        "foot-bones",
                        "Tarsals & Metatarsals",
                        "Ossa Pedis",
                        "Lower Limb",
                        "supporting",
                        52,
                        "26 bones per foot",
                        "Arch-forming complex of 7 tarsals, 5 metatarsals, and 14 phalanges per foot including the talus and calcaneus (heel).",
                        "Absorbs ground reaction forces during gait and converts the foot into a rigid lever for push-off.",
                        List.of("Tibia", "Fibula"),
                        "Nearly one-quarter of all bones in the human body reside in the two feet.",
                        List.of(27, 29, 31, 28, 30, 32),
                        false
                )
        );
    }
}
