// A photo at least twice as wide as it is tall is a panorama: the panel's
// square crop shows only a slice of it, so it offers the whole view.
export const PANORAMA_FROM = 2;

export const isPanorama = (w, h) => h > 0 && w / h >= PANORAMA_FROM;
