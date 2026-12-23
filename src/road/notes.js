/** What's written under a site in a route's list: how far it is from the one
 *  before, or that it's where the route starts. */
export function siteNote(sites, i, segments) {
  const before = sites[i - 1];
  if (!before) return "the start";
  const km = Math.round(segments[`${before.id}--${sites[i].id}`].distanceKm);
  return `${km || "<1"} km from Site ${i}`;
}
