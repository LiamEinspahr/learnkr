import { EngineAlterationTemplate } from "../structure/engine-template/EngineAlterationTemplate";
import { EngineConstructionTemplate } from "../structure/engine-template/EngineConstructionTemplate";
import { EngineMorphemeTemplate } from "../structure/engine-template/EngineMorphemeTemplate";
import { EnginePatternTemplate } from "../structure/engine-template/EnginePatternTemplate";

export const engineMorphemeTemplateTestData: EngineMorphemeTemplate[] = [
    new EngineMorphemeTemplate(
        "degreeAdverbTemplate",
        "DegreeAdverb",
        ["degree_adverb"],
        ["common_spoken"],
        "neutral",
        true,
        ["DegreeModifier"],
        ["id", "korean", "english"],
        true,
        "Blueprint for adding common degree adverbs."
    ),
    new EngineMorphemeTemplate(
        "counterTemplate",
        "Counter",
        ["counter"],
        ["learner_friendly"],
        "neutral",
        true,
        ["CounterClassifier"],
        ["id", "korean", "english", "compatibility_tag"],
        true,
        "Blueprint for counters/classifiers."
    ),
];

export const enginePatternTemplateTestData: EnginePatternTemplate[] = [
    new EnginePatternTemplate(
        "preferencePatternTemplate",
        "Preference",
        "{subject}{subjectParticle} {object} {degree} 좋아해요",
        "{subject} {degree} like {object}",
        [
            {
                id: "subject",
                category: "Pronoun",
                role: "Subject",
                allowedTags: ["first_person"],
                notes: "First person pronoun, chosen by register.",
            },
            {
                id: "subjectParticle",
                category: "Particle",
                role: "ParticleMarker",
                allowedTags: ["topic_particle"],
                linkedSlotId: "subject",
                alterationDefinitionIds: ["topicParticle"],
                notes: "Topic particle agreeing with the pronoun's batchim.",
            },
            {
                id: "object",
                category: "Object",
                role: "Object",
                isRequired: true,
                allowedTags: [],
                blockedTags: [],
                chanceToInclude: 1,
                linkedSlotId: null,
                fallbackMorphemeId: null,
                alterationDefinitionIds: [],
                notes: "Thing being liked.",
            },
            {
                id: "degree",
                category: "DegreeAdverb",
                role: "DegreeModifier",
                isRequired: false,
                allowedTags: [],
                blockedTags: [],
                chanceToInclude: 0.35,
                linkedSlotId: null,
                fallbackMorphemeId: null,
                alterationDefinitionIds: [],
                notes: "Optional degree modifier.",
            },
        ],
        [],
        ["preference", "beginner"],
        ["learner_friendly"],
        [],
        [],
        true,
        "Reusable preference sentence blueprint."
    ),
];

export const engineAlterationTemplateTestData: EngineAlterationTemplate[] = [
    new EngineAlterationTemplate(
        "linkedParticleTemplate",
        "Linked Particle",
        "particle",
        "linkedSlot",
        false,
        ["hasBatchim"],
        ["set"],
        ["set"],
        true,
        "Blueprint for particles like 은/는, 이/가, 을/를."
    ),
    new EngineAlterationTemplate(
        "aeoConjugationTemplate",
        "AEO Conjugation",
        "conjugation",
        "currentSlot",
        true,
        ["categoryIs"],
        ["removeEnding", "applyAEO"],
        ["removeEnding", "applyAEO", "append"],
        true,
        "Blueprint for 아/어 based conjugations."
    ),
];

export const engineConstructionTemplateTestData: EngineConstructionTemplate[] = [
    new EngineConstructionTemplate(
        "preferenceConstructionTemplate",
        "Preference",
        ["preferencePatternTemplate"],
        ["aeoConjugationTemplate"],
        ["degreeAdverbTemplate"],
        ["Subject", "Object", "PredicateAction"],
        ["preference", "beginner"],
        ["learner_friendly"],
        [],
        ["politeConversation", "casualConversation"],
        true,
        "Umbrella blueprint for preference constructions."
    ),
];
