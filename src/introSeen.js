// whether this browser has seen the intro before. A first visit gets it at
// its full, unhurried pace; every visit after, a quicker one. Read once, as
// the app starts, so marking it seen part way through the first intro
// doesn't speed up the rest of that same intro.
const SEEN_KEY = "gandhara-intro-seen";

export const readSeen = () => {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
};

export const markSeen = () => {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // storage blocked - the next visit simply gets the full intro again
  }
};

export const SEEN_BEFORE = readSeen();
