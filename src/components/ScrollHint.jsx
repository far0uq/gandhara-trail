import useMediaQuery from "../hooks/useMediaQuery";
import "./ScrollHint.css";

// a finger for touch screens and phones, a mouse's wheel for the rest
const TOUCH = "(pointer: coarse), (max-width: 767px)";

/**
 * "Scroll to move", in the middle of the road: a mouse whose wheel rolls, or
 * a finger drawing up the screen as a swipe forward does. Loops while `shown`.
 */
function ScrollHint({ shown }) {
  const touch = useMediaQuery(TOUCH);
  return (
    <div className={`scroll-hint${shown ? " is-shown" : ""}`} aria-hidden={!shown}>
      {touch ? (
        <svg className="scroll-hint-finger" viewBox="0 0 40 64" aria-hidden="true">
          <path className="scroll-hint-trail" d="M20 52V14" />
          <circle className="scroll-hint-tip" cx="20" cy="50" r="8" />
        </svg>
      ) : (
        <svg className="scroll-hint-mouse" viewBox="0 0 30 46" aria-hidden="true">
          <rect x="2" y="2" width="26" height="42" rx="13" />
          <path d="M15 2v13" className="scroll-hint-seam" />
          <path className="scroll-hint-wheel" d="M15 9v6" />
        </svg>
      )}
      <span className="scroll-hint-text">Scroll to move</span>
    </div>
  );
}

export default ScrollHint;
