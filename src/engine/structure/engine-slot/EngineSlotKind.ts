/* A morpheme slot draws a word from the lexicon. A literal slot carries fixed text written on
the pattern itself, for the glue an English sentence needs and a Korean one does not: the "of"
in "two cups of coffee", a preposition, a plural ending. Keeping that text on the pattern is
what stops it from being entered as a fake morpheme in the shared lexicon. */
export type EngineSlotKind = "morpheme" | "literal";
