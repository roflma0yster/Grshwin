import { describe, expect, it } from "vitest";
import { parseNotes } from "@/lib/music";
import { detectTechniques } from "@/lib/technique-detect";

const TRIPLET_SCORE = `<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1">
<attributes><divisions>3</divisions><key><fifths>0</fifths><mode>major</mode></key><time><beats>2</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>
<direction><direction-type><dynamics><mf/></dynamics></direction-type><staff>1</staff></direction>
<direction><direction-type><pedal type="start"/></direction-type><staff>2</staff></direction>
<note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><notations><articulations><staccato/></articulations><slur type="start"/></notations><staff>1</staff></note>
<note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><notations><ornaments><trill-mark/></ornaments></notations><staff>1</staff></note>
<note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><staff>1</staff></note>
<backup><duration>6</duration></backup>
<note><pitch><step>C</step><octave>3</octave></pitch><duration>3</duration><type>quarter</type><staff>2</staff></note>
<note><pitch><step>G</step><octave>3</octave></pitch><duration>3</duration><type>quarter</type><staff>2</staff></note>
</measure></part></score-partwise>`;

describe("MusicXML technique evidence", () => {
  it("reads actual triplet ratios and only the written markings", () => {
    const parsed = parseNotes(TRIPLET_SCORE);
    expect(parsed.notes.filter((note) => note.tuplet)).toHaveLength(3);
    expect(parsed.notes.filter((note) => note.tuplet).every((note) => note.tupletActual === 3 && note.tupletNormal === 2)).toBe(true);
    expect(parsed.notes.filter((note) => !note.tuplet).map((note) => note.start)).toEqual([0, 1]);
    const skills = detectTechniques(parsed).detections.map((detection) => detection.skillId);
    expect(skills).toContain("cross-rhythms");
    expect(skills).toContain("staccato-touch");
    expect(skills).toContain("legato-touch");
    expect(skills).toContain("ornaments");
    expect(skills).toContain("dynamics-shaping");
    expect(skills).toContain("pedalling");
  });

  it("does not add markings absent from the MusicXML", () => {
    const parsed = parseNotes(TRIPLET_SCORE.replace(/<notations>.*?<\/notations>/g, "").replace(/<direction>.*?<\/direction>/g, ""));
    expect(parsed.markings).toEqual([]);
    const skills = detectTechniques(parsed).detections.map((detection) => detection.skillId);
    expect(skills).toContain("cross-rhythms");
    for (const markingSkill of ["staccato-touch", "legato-touch", "ornaments", "dynamics-shaping", "pedalling"]) expect(skills).not.toContain(markingSkill);
  });
});
