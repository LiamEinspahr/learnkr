/* Endings the new definitions chain into, lifted verbatim from the stored engine config so the
chain checks run against the real thing rather than a retyped approximation. Extend this list if a
new definition needs a different ending to close it. */

import type { EngineAlterationDefinition } from "../structure/engine-alteration-definition/EngineAlterationDefinition";

export const chainEndingFixtures: EngineAlterationDefinition[] = [
    {
        "canChangeHostWord": true,
        "rules": [
            {
                "priority": 10,
                "id": "digeut-irregular",
                "operations": [
                    {
                        "target": "currentSlot",
                        "type": "removeEnding",
                        "value": "다"
                    },
                    {
                        "to": "ㄹ",
                        "target": "currentSlot",
                        "type": "replaceFinalBatchim",
                        "from": "ㄷ"
                    },
                    {
                        "target": "currentSlot",
                        "suffix": "요",
                        "type": "applyAEO"
                    }
                ],
                "conditions": [
                    {
                        "values": [
                            "Action",
                            "DescriptiveState"
                        ],
                        "target": "currentSlot",
                        "type": "categoryIs"
                    },
                    {
                        "value": "digeut_irregular",
                        "type": "hasTag",
                        "target": "currentSlot"
                    },
                    {
                        "type": "finalBatchimIs",
                        "values": [
                            "ㄷ"
                        ],
                        "target": "currentSlot"
                    }
                ],
                "notes": "ㄷ irregular before 아/어."
            },
            {
                "notes": "ㅂ irregular before 아/어.",
                "conditions": [
                    {
                        "target": "currentSlot",
                        "values": [
                            "Action",
                            "DescriptiveState"
                        ],
                        "type": "categoryIs"
                    },
                    {
                        "type": "hasTag",
                        "value": "bieup_irregular",
                        "target": "currentSlot"
                    },
                    {
                        "type": "finalBatchimIs",
                        "values": [
                            "ㅂ"
                        ],
                        "target": "currentSlot"
                    }
                ],
                "operations": [
                    {
                        "type": "removeEnding",
                        "target": "currentSlot",
                        "value": "다"
                    },
                    {
                        "target": "currentSlot",
                        "type": "removeFinalBatchim",
                        "value": "ㅂ"
                    },
                    {
                        "type": "append",
                        "target": "currentSlot",
                        "value": "워요"
                    }
                ],
                "id": "bieup-irregular",
                "priority": 20
            },
            {
                "priority": 100,
                "operations": [
                    {
                        "type": "removeEnding",
                        "target": "currentSlot",
                        "value": "다"
                    },
                    {
                        "suffix": "요",
                        "type": "applyAEO",
                        "target": "currentSlot"
                    }
                ],
                "conditions": [
                    {
                        "type": "categoryIs",
                        "target": "currentSlot",
                        "values": [
                            "Action",
                            "DescriptiveState"
                        ]
                    }
                ],
                "notes": "Default 아/어 contraction.",
                "id": "default"
            }
        ],
        "label": "Polite Present",
        "id": "politePresent",
        "kind": "conjugation",
        "notes": "Creates the polite 아/어요 surface form.",
        "korean": "아/어요"
    },
    {
        "label": "Polite Past",
        "rules": [
            {
                "priority": 10,
                "notes": "듣다 -> 들었어요.",
                "id": "digeut-irregular",
                "conditions": [
                    {
                        "type": "categoryIs",
                        "values": [
                            "Action",
                            "DescriptiveState"
                        ],
                        "target": "currentSlot"
                    },
                    {
                        "value": "digeut_irregular",
                        "type": "hasTag",
                        "target": "currentSlot"
                    },
                    {
                        "type": "finalBatchimIs",
                        "values": [
                            "ㄷ"
                        ],
                        "target": "currentSlot"
                    }
                ],
                "operations": [
                    {
                        "type": "removeEnding",
                        "target": "currentSlot",
                        "value": "다"
                    },
                    {
                        "to": "ㄹ",
                        "target": "currentSlot",
                        "from": "ㄷ",
                        "type": "replaceFinalBatchim"
                    },
                    {
                        "suffix": "",
                        "target": "currentSlot",
                        "type": "applyAEO"
                    },
                    {
                        "target": "currentSlot",
                        "type": "attachFinalConsonant",
                        "value": "ㅆ"
                    },
                    {
                        "target": "currentSlot",
                        "type": "append",
                        "value": "어요"
                    }
                ]
            },
            {
                "priority": 20,
                "notes": "춥다 -> 추웠어요.",
                "id": "bieup-irregular",
                "conditions": [
                    {
                        "target": "currentSlot",
                        "values": [
                            "Action",
                            "DescriptiveState"
                        ],
                        "type": "categoryIs"
                    },
                    {
                        "type": "hasTag",
                        "value": "bieup_irregular",
                        "target": "currentSlot"
                    },
                    {
                        "type": "finalBatchimIs",
                        "values": [
                            "ㅂ"
                        ],
                        "target": "currentSlot"
                    }
                ],
                "operations": [
                    {
                        "value": "다",
                        "type": "removeEnding",
                        "target": "currentSlot"
                    },
                    {
                        "value": "ㅂ",
                        "target": "currentSlot",
                        "type": "removeFinalBatchim"
                    },
                    {
                        "target": "currentSlot",
                        "value": "워",
                        "type": "append"
                    },
                    {
                        "target": "currentSlot",
                        "type": "attachFinalConsonant",
                        "value": "ㅆ"
                    },
                    {
                        "target": "currentSlot",
                        "value": "어요",
                        "type": "append"
                    }
                ]
            },
            {
                "notes": "Default 았/었어요.",
                "id": "default",
                "operations": [
                    {
                        "value": "다",
                        "type": "removeEnding",
                        "target": "currentSlot"
                    },
                    {
                        "suffix": "",
                        "target": "currentSlot",
                        "type": "applyAEO"
                    },
                    {
                        "target": "currentSlot",
                        "type": "attachFinalConsonant",
                        "value": "ㅆ"
                    },
                    {
                        "type": "append",
                        "value": "어요",
                        "target": "currentSlot"
                    }
                ],
                "conditions": [
                    {
                        "values": [
                            "Action",
                            "DescriptiveState"
                        ],
                        "target": "currentSlot",
                        "type": "categoryIs"
                    }
                ],
                "priority": 100
            }
        ],
        "kind": "conjugation",
        "id": "politePast",
        "notes": "Creates the polite past 았/었어요 surface form.",
        "canChangeHostWord": true,
        "korean": "았/었어요"
    }
];
