import { useEffect, useMemo, useRef, useState } from "react";
import { EngineStructure } from "../../engine/structure/EngineStructure";
import type { EngineVariantOptions } from "../../engine/structure/engine-variant/EngineVariant";
import { auth } from "../../lib/firebase";
import { applyEngineConfigDefaults } from "../../services/engineConfigDefaults";
import {
    EngineConfigSaveError,
    fetchEngineConfig,
    measureEngineConfig,
    saveEngineConfig,
    type EngineConfigPayload,
    type EngineConfigStorageReport,
} from "../../services/engineService";
import type { ConfigListMap, PersistenceStatus } from "./engineEditorTypes";

/* The Engine page's config as React state: every editable list, loaded once from Firestore,
autosaved (debounced) after each change, and gathered back into the one payload persistence and
Import/Export both speak. The page reads and sets lists; it never talks to Firestore itself. */
export function useEngineConfig() {
    /* The shipped defaults until the saved config arrives, resolved the same way a saved one is. */
    const [initialConfig] = useState(() => applyEngineConfigDefaults(null));
    const [patterns, setPatterns] = useState(initialConfig.patterns);
    const [morphemes, setMorphemes] = useState(initialConfig.morphemes);
    const [alterationDefinitions, setAlterationDefinitions] = useState(initialConfig.alterationDefinitions);
    const [generationProfiles, setGenerationProfiles] = useState(initialConfig.generationProfiles);
    const [naturalnessTags, setNaturalnessTags] = useState(initialConfig.naturalnessTags);
    const [variantGroups, setVariantGroups] = useState<EngineVariantOptions>(initialConfig.variantGroups);
    const [variationControl, setVariationControl] = useState(initialConfig.variationControl);
    const [morphemeTemplates, setMorphemeTemplates] = useState(initialConfig.morphemeTemplates);
    const [patternTemplates, setPatternTemplates] = useState(initialConfig.patternTemplates);
    const [alterationTemplates, setAlterationTemplates] = useState(initialConfig.alterationTemplates);
    const [constructionTemplates, setConstructionTemplates] = useState(initialConfig.constructionTemplates);
    const [configLists, setConfigLists] = useState<ConfigListMap>(initialConfig.configLists);
    const [persistenceStatus, setPersistenceStatus] = useState<PersistenceStatus>("loading");
    const [persistenceError, setPersistenceError] = useState("");
    const [storageReport, setStorageReport] = useState<EngineConfigStorageReport | null>(null);
    const hasLoadedEngineConfig = useRef(false);

    useEffect(() => {
        let isCancelled = false;

        async function loadEngineConfig() {
            const user = auth.currentUser;

            if (!user) {
                setPersistenceStatus("error");
                setPersistenceError("No signed-in user found for Engine persistence.");
                return;
            }

            try {
                setPersistenceStatus("loading");
                const savedConfig = await fetchEngineConfig(user.uid);

                if (isCancelled) return;

                if (savedConfig !== null) {
                    const loaded = applyEngineConfigDefaults(savedConfig);

                    setPatterns(loaded.patterns);
                    setMorphemes(loaded.morphemes);
                    setAlterationDefinitions(loaded.alterationDefinitions);
                    setGenerationProfiles(loaded.generationProfiles);
                    setNaturalnessTags(loaded.naturalnessTags);
                    setVariantGroups(loaded.variantGroups);
                    setVariationControl(loaded.variationControl);
                    setMorphemeTemplates(loaded.morphemeTemplates);
                    setPatternTemplates(loaded.patternTemplates);
                    setAlterationTemplates(loaded.alterationTemplates);
                    setConstructionTemplates(loaded.constructionTemplates);
                    setConfigLists(loaded.configLists);
                }

                hasLoadedEngineConfig.current = true;
                setPersistenceError("");

                if (savedConfig === null) {
                    const firstRunPayload: EngineConfigPayload = {
                        patterns,
                        morphemes,
                        alterationDefinitions,
                        generationProfiles,
                        naturalnessTags,
                        variantGroups,
                        variationControl,
                        morphemeTemplates,
                        patternTemplates,
                        alterationTemplates,
                        constructionTemplates,
                        configLists,
                    };

                    /* Measured here too: nothing changes after a first-run save, so the autosave
                    that otherwise measures never runs on a brand-new account's first visit. */
                    setStorageReport(measureEngineConfig(user.uid, firstRunPayload));
                    setPersistenceStatus("saving");
                    await saveEngineConfig(user.uid, firstRunPayload);

                    if (isCancelled) return;
                }

                setPersistenceStatus("saved");
            } catch (error) {
                console.error("Failed to load Engine config:", error);
                setPersistenceStatus("error");
                setPersistenceError("Failed to load Engine config from Firebase.");
            }
        }

        loadEngineConfig().catch((error) => {
            console.error("Failed to load Engine config:", error);
            setPersistenceStatus("error");
            setPersistenceError("Failed to load Engine config from Firebase.");
        });

        return () => {
            isCancelled = true;
        };
    }, []);

    /* The editor's state gathered back into the one shape persistence and Import/Export both
    speak, so autosave and the transfer panel cannot drift apart on which lists count as config. */
    const enginePayload = useMemo<EngineConfigPayload>(() => ({
        patterns,
        morphemes,
        alterationDefinitions,
        generationProfiles,
        naturalnessTags,
        variantGroups,
        variationControl,
        morphemeTemplates,
        patternTemplates,
        alterationTemplates,
        constructionTemplates,
        configLists,
    }), [alterationDefinitions, alterationTemplates, configLists, constructionTemplates, morphemeTemplates, morphemes, naturalnessTags, patternTemplates, patterns, generationProfiles, variantGroups, variationControl]);

    useEffect(() => {
        if (!hasLoadedEngineConfig.current) return;

        const user = auth.currentUser;
        if (!user) return;

        setPersistenceStatus("saving");

        const saveTimeout = window.setTimeout(() => {
            /* Measured with each save rather than each render: it serializes the whole config. */
            setStorageReport(measureEngineConfig(user.uid, enginePayload));

            saveEngineConfig(user.uid, enginePayload)
                .then(() => {
                    setPersistenceStatus("saved");
                    setPersistenceError("");
                })
                .catch((error) => {
                    console.error("Failed to save Engine config:", error);
                    setPersistenceStatus("error");
                    setPersistenceError(error instanceof EngineConfigSaveError
                        ? error.message
                        : "Failed to save Engine config to Firebase.");
                });
        }, 600);

        return () => window.clearTimeout(saveTimeout);
    }, [enginePayload]);

    /* An import hands back a whole payload rather than a diff, so it lands through the same
    setters any editor uses and the debounced autosave persists it like any other edit. */
    function applyImportedConfig(next: EngineConfigPayload) {
        setPatterns(next.patterns);
        setMorphemes(next.morphemes);
        setAlterationDefinitions(next.alterationDefinitions);
        setGenerationProfiles(next.generationProfiles);
        setNaturalnessTags(next.naturalnessTags);
        setVariantGroups(next.variantGroups);
        setMorphemeTemplates(next.morphemeTemplates);
        setPatternTemplates(next.patternTemplates);
        setAlterationTemplates(next.alterationTemplates);
        setConstructionTemplates(next.constructionTemplates);
        setConfigLists(next.configLists);
    }

    const activeStructure = useMemo(() => new EngineStructure(
        "editableEngineStructure",
        morphemes,
        patterns,
        true,
        "Editable engine structure for local Engine page configuration.",
        generationProfiles,
        naturalnessTags,
        variationControl,
        morphemeTemplates,
        patternTemplates,
        alterationTemplates,
        constructionTemplates,
        variantGroups
    ), [alterationTemplates, constructionTemplates, morphemeTemplates, morphemes, naturalnessTags, patternTemplates, patterns, generationProfiles, variantGroups, variationControl]);

    return {
        patterns,
        setPatterns,
        morphemes,
        setMorphemes,
        alterationDefinitions,
        setAlterationDefinitions,
        generationProfiles,
        setGenerationProfiles,
        naturalnessTags,
        setNaturalnessTags,
        variantGroups,
        setVariantGroups,
        variationControl,
        setVariationControl,
        morphemeTemplates,
        setMorphemeTemplates,
        patternTemplates,
        setPatternTemplates,
        alterationTemplates,
        setAlterationTemplates,
        constructionTemplates,
        setConstructionTemplates,
        configLists,
        setConfigLists,
        persistenceStatus,
        persistenceError,
        storageReport,
        enginePayload,
        applyImportedConfig,
        activeStructure,
    };
}
