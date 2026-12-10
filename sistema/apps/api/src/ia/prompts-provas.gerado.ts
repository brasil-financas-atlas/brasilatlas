/*
 * ARQUIVO GERADO — NÃO EDITE À MÃO.
 * Lista branca dos prompts de sistema do protótipo de provas (apps/web/src/provas/py/).
 * Para regenerar após alterar o protótipo: python sistema/scripts/gerar-prompts-provas.py
 */

export interface PromptProvaPermitido {
  readonly origem: string;
  readonly maxTokens: number;
  readonly pensar: boolean;
}

export const PROMPTS_PROVAS: Readonly<Record<string, PromptProvaPermitido>> = {
  "2197da419364e375cde5e6476bcd83069663fe02275152c141924073921dd571": { origem: "grade_exam.py:TRANSCRIBE_PROMPT[key]", maxTokens: 4096, pensar: false },
  "0cbc60cdbd8cbacd0becee3b33bafd086d2a5355505fe924d91d3019848d2dc0": { origem: "grade_exam.py:TRANSCRIBE_PROMPT[student]", maxTokens: 4096, pensar: false },
  "0c480900897d8d88fac75ec307fbf5bfd224166369ae3dc477cc3795b55ef67e": { origem: "review_exam.py:MAP_PROMPT", maxTokens: 2000, pensar: false },
  "ffdb271f2ea8e70a5dc713ebbee8fe7581ba8abce9bb1864256786b161b7a76e": { origem: "review_exam.py:RUBRIC_SYSTEM", maxTokens: 12000, pensar: true },
  "f214aa9ae9c00e434d70aec8e0855fa8dfbbcebd8dd377e6b00be2995061170a": { origem: "review_exam.py:SPLIT_SYSTEM", maxTokens: 8000, pensar: false },
  "52bf7824979ae333d14476ee09fa2629d290e0cb1c728e40087b201dc8c544d1": { origem: "review_exam.py:REREAD_PROMPT", maxTokens: 300, pensar: false },
  "92fe2ee7ed616f876cd5cef9fd0c26ab7687a39d1635ab01686984cfb39f876b": { origem: "review_exam.py:EVIDENCE_PROMPT", maxTokens: 400, pensar: false },
  "0f9bc91118c634dd3d90d20837f21492f4ac8deefa9cf2d1c3617f9a6af7b758": { origem: "review_exam.py:VERIFY_PROMPT", maxTokens: 8000, pensar: true },
  "f68fafa7177207b2f5b4ce12a125d533489c34dd2838fc24c85c6a4b6530d8e3": { origem: "review_exam.py:review_item(ITEM_SYSTEM+FAST_RULE)", maxTokens: 1500, pensar: false },
  "6fcea9d642c2aba0911ed90741717f0f3e24656d96b1eb8f7a9a9f1b4340a7c6": { origem: "review_exam.py:review_item(ITEM_SYSTEM+CONFIRM_RULE)", maxTokens: 12000, pensar: true },
  "660341916e42dac18ceda5c40ea8c4cfe9306a76acc7f4f36a56a5e50d85704f": { origem: "review_exam.py:review_item(ITEM_SYSTEM+SCORE_RULE+FAST_RULE)", maxTokens: 1500, pensar: false },
  "68ca71a72feb85c372980ed852f7f1a6a637a4370cb90aeb45eddb5802787a3a": { origem: "review_exam.py:review_item(ITEM_SYSTEM+SCORE_RULE+CONFIRM_RULE)", maxTokens: 12000, pensar: true },
  "add962f02417f508b0c5c469889559016318408f125a1fd10747083979621166": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM)", maxTokens: 16000, pensar: true },
  "273bf41746ed3a28b1230f2e65b49951fc4d39514c9391e67b9d9279caa96146": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "f4ad9c7e06c94232aca0aca905deb57f9f901733cb41dd2b14c3bac9d9606d7d": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+FIRST_STEP_RULE_TEXT)", maxTokens: 16000, pensar: true },
  "88ad9f672dae0e65518b3e0586f9656ba439d5aa2dce6190be710edfd278a1e1": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+FIRST_STEP_RULE_TEXT+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "1e5421d2854d395358e018a6420fef05ff20ad04862ecaa06dd6303f15c02510": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+STATUS_RULES_TEXT)", maxTokens: 16000, pensar: true },
  "e05b8ccbb6f4ff024be4c4ad1e32620b536e94f9ba7ba3d6cd97582b65640757": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+STATUS_RULES_TEXT+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "77b37598ba4031f06315b08de7a580675836abf34804170d4a3a58f0527d9fe7": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+STATUS_RULES_TEXT+FIRST_STEP_RULE_TEXT)", maxTokens: 16000, pensar: true },
  "0c82911d54b4c92651eadb61c50927b292ba07dab98fe20e2b30ffec6c5bf33b": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+STATUS_RULES_TEXT+FIRST_STEP_RULE_TEXT+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "6a738ada67394680bd8bdd667b6ee8d5f763e07ab635af5daa9b2b9d96097a95": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE)", maxTokens: 16000, pensar: true },
  "abec93af3d1876040d684c9d4006a51fc0b4ef6e9d57a967b24bde3af653982c": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "0308440970d1d653eb0031756127eb3a19cdb0b7af4e237f62fe52755e8316cd": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+FIRST_STEP_RULE_TEXT)", maxTokens: 16000, pensar: true },
  "0f5339806438225ade4b9ceefeb8109f23443cee0f6e5018c642ac9f4024f30d": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+FIRST_STEP_RULE_TEXT+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "6e6e0c0e2e61d1e46c21900d45320d524966219fa4b51dc8a3008d2b4874cb12": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+STATUS_RULES_TEXT)", maxTokens: 16000, pensar: true },
  "2d06e067778bcb176947836df377753d7def26a7c8803b56056e481e74ae7998": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+STATUS_RULES_TEXT+IMAGE_RULE)", maxTokens: 16000, pensar: true },
  "7acf83c48d186e3cb12d5585839907f0ae64599e8af28019779b2c615dbb4b0a": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+STATUS_RULES_TEXT+FIRST_STEP_RULE_TEXT)", maxTokens: 16000, pensar: true },
  "28b306fca7b27e3e0af62b4c6318fbff86384eef17fd5b99ab5f6ad4c59850cd": { origem: "review_exam.py:hybrid_question(GRADE_SYSTEM+SCORE_RULE+STATUS_RULES_TEXT+FIRST_STEP_RULE_TEXT+IMAGE_RULE)", maxTokens: 16000, pensar: true },
};
