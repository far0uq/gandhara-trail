import SITES from "./sites.json";

/** What a site's card shows: its record, with its place on the route. */
export const siteCard = (route, index) => {
  const site = route.sites[index];
  return { ...SITES[site.id], id: site.id, name: site.name, icon: site.icon, number: index + 1 };
};
