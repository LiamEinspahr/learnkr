type CharacterAssets = {
  writingDiagramSrc?: string;
  tonguePositionDiagramSrc?: string;
  audioExamples?: {
    label: string;
    src: string;
  }[];
};

function characterAssets(folder: string, hasAudio = false) {
  const basePath = `/character-assets/${folder}`;

  return {
    writingDiagramSrc: `${basePath}/stroke_order.png`,
    tonguePositionDiagramSrc: `${basePath}/tongue_position.png`,
    ...(hasAudio
      ? {
          audioExamples: Array.from({ length: 3 }, (_, index) => ({
            label: `Example ${index + 1}`,
            src: `${basePath}/audio_${index + 1}.mp3`,
          })),
        }
      : {}),
  };
}

export const characterAssetsBySymbol: Record<string, CharacterAssets> = {
  ㄱ: characterAssets("giyeok", true),
  ㄴ: characterAssets("nieun", true),
  ㄷ: characterAssets("digeut", true),
  ㄹ: characterAssets("rieul", true),
  ㅁ: characterAssets("mieum", true),
  ㅂ: characterAssets("bieup", true),
  ㅅ: characterAssets("siot", true),
  ㅇ: characterAssets("ieung", true),
  ㅈ: characterAssets("jieut", true),
  ㅊ: characterAssets("chieut", true),
  ㅋ: characterAssets("kieuk", true),
  ㅌ: characterAssets("tieut", true),
  ㅍ: characterAssets("pieup", true),
  ㅎ: characterAssets("hieut", true),

  ㄲ: characterAssets("ssanggiyeok", true),
  ㄸ: characterAssets("ssangdigeut", true),
  ㅃ: characterAssets("ssangbieup", true),
  ㅆ: characterAssets("ssangsiot", true),
  ㅉ: characterAssets("ssangjiet", true),

  ㅏ: characterAssets("a"),
  ㅑ: characterAssets("ya"),
  ㅓ: characterAssets("eo"),
  ㅕ: characterAssets("yeo"),
  ㅗ: characterAssets("o"),
  ㅛ: characterAssets("yo"),
  ㅜ: characterAssets("u"),
  ㅠ: characterAssets("yu"),
  ㅡ: characterAssets("eu"),
  ㅣ: characterAssets("i"),
  ㅐ: characterAssets("ae"),
  ㅒ: characterAssets("yae"),
  ㅔ: characterAssets("e"),
  ㅖ: characterAssets("ye"),
  ㅘ: characterAssets("wa"),
  ㅙ: characterAssets("wae"),
  ㅚ: characterAssets("oe"),
  ㅝ: characterAssets("weo"),
  ㅞ: characterAssets("we"),
  ㅟ: characterAssets("wi"),
  ㅢ: characterAssets("eui"),
};
