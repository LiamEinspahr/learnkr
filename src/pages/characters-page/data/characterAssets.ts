type CharacterAssets = {
  writingDiagramSrc?: string;
  tonguePositionDiagramSrc?: string;
};

function characterAssets(folder: string) {
  const basePath = `/character-assets/${folder}`;

  return {
    writingDiagramSrc: `${basePath}/stroke_order.png`,
    tonguePositionDiagramSrc: `${basePath}/tongue_position.png`,
  };
}

export const characterAssetsBySymbol: Record<string, CharacterAssets> = {
  ㄱ: characterAssets("giyeok"),
  ㄴ: characterAssets("nieun"),
  ㄷ: characterAssets("digeut"),
  ㄹ: characterAssets("rieul"),
  ㅁ: characterAssets("mieum"),
  ㅂ: characterAssets("bieup"),
  ㅅ: characterAssets("siot"),
  ㅇ: characterAssets("ieung"),
  ㅈ: characterAssets("jieut"),
  ㅊ: characterAssets("chieut"),
  ㅋ: characterAssets("kieuk"),
  ㅌ: characterAssets("tieut"),
  ㅍ: characterAssets("pieup"),
  ㅎ: characterAssets("hieut"),

  ㄲ: characterAssets("ssanggiyeok"),
  ㄸ: characterAssets("ssangdigeut"),
  ㅃ: characterAssets("ssangbieup"),
  ㅆ: characterAssets("ssangsiot"),
  ㅉ: characterAssets("ssangjiet"),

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
