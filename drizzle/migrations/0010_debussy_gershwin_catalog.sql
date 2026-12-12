-- Adds three public-domain pieces with bundled MusicXML (served from /scores/ in public/).
-- musicxml_url is a same-origin path, so the player fetches it directly.
-- Re-runnable: a piece is only inserted if its title is not already in the catalog.
INSERT INTO public.pieces (title, composer, genre, difficulty, key_signature, license, source_url, musicxml_url, musicxml_status, default_tempo)
SELECT v.* FROM (VALUES
 ('Arabesque No. 1 in E Major, L. 66','Claude Debussy','Classical','Upper Intermediate','E major','Public Domain','https://imslp.org/wiki/2_Arabesques_(Debussy,_Claude)','/scores/arabesque-no-1-debussy.musicxml','loaded',78),
 ('Clair de lune','Claude Debussy','Classical','Advanced','D-flat major','Public Domain','https://imslp.org/wiki/Suite_bergamasque_(Debussy,_Claude)','/scores/clair-de-lune-debussy.musicxml','loaded',75),
 ('Rhapsody in Blue (opening excerpt)','George Gershwin','Jazz','Advanced','B-flat major','Public Domain','https://imslp.org/wiki/Rhapsody_in_Blue_(Gershwin,_George)','/scores/rhapsody-in-blue-excerpt.musicxml','loaded',72)
) AS v(title, composer, genre, difficulty, key_signature, license, source_url, musicxml_url, musicxml_status, default_tempo)
WHERE NOT EXISTS (SELECT 1 FROM public.pieces p WHERE p.title = v.title);

-- Keep the difficulty rating in step with the label (see 0006).
UPDATE public.pieces SET difficulty_rating = CASE difficulty
  WHEN 'Upper Intermediate' THEN 1700 WHEN 'Advanced' THEN 2100 ELSE difficulty_rating END
WHERE title IN ('Arabesque No. 1 in E Major, L. 66','Clair de lune','Rhapsody in Blue (opening excerpt)');
