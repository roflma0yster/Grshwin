// Scores shipped with the app (public/scores). A catalog piece whose database row has no
// musicxml_url still plays its real score when its title is listed here, so adding a score
// is a file plus one line, with no database change. A url stored on the piece always wins.
const BUNDLED: Record<string, string> = {
  "Minuet in G Major, BWV Anh. 114": "/scores/minuet-in-g-bwv-anh-114.musicxml",
  "Gymnopédie No. 1": "/scores/gymnopedie-no-1-satie.musicxml",
  "Für Elise, WoO 59": "/scores/fur-elise-easy-piano.musicxml",
  "Maple Leaf Rag": "/scores/maple-leaf-rag-joplin.musicxml",
};

export function scoreUrlFor(piece: { title: string; musicxml_url: string | null }): string | null {
  return piece.musicxml_url || BUNDLED[piece.title] || null;
}
